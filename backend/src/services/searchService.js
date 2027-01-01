const { promisePool } = require('../config/database');
const logger = require('../utils/logger');

// mysql2 can return BIGINT counts as strings. Never infer totals from a page.
function readCount(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error('Invalid Master Search statistics returned by the stored procedure');
  }
  return value;
}

// The pre-migration procedure returns only rows and a mysql2 result header.
// Keep search and export working during rollout and after a database rollback.
// The upgraded procedure never takes this path.
async function legacySearchCounts(connection, filters) {
  const [searchKey, ...idsAndFlags] = filters;
  const columns = ['department_id', 'qualification_id', 'sewa_location_id',
    'city_id', 'state_id', 'is_present', 'pass_entry'];
  const conditions = [];
  const values = [];
  if (searchKey !== '') {
    conditions.push('(CAST(reg_id AS CHAR) LIKE ? OR full_name LIKE ? OR mobile_no LIKE ? OR email LIKE ?)');
    values.push(...Array(4).fill('%' + searchKey + '%'));
  }
  columns.forEach((column, index) => {
    if (idsAndFlags[index] != null) {
      conditions.push(column + ' = ?');
      values.push(idsAndFlags[index]);
    }
  });
  const [[counts]] = await connection.query(
    `SELECT COUNT(*) AS TOTAL_RECORDS,
            COUNT(CASE WHEN is_approved = 1 AND is_deleted = 0 THEN 1 END) AS ACTIVE_USERS,
            COUNT(CASE WHEN is_approved = 0 AND is_deleted = 0 THEN 1 END) AS PENDING_USERS,
            COUNT(CASE WHEN is_deleted = 1 THEN 1 END) AS DELETED_USERS
       FROM registration_tbl${conditions.length ? ' WHERE ' + conditions.join(' AND ') : ''}`,
    values
  );
  return counts;
}

exports.masterSearch = async ({
  searchKey = null,
  departmentId = null,
  qualificationId = null,
  sewaLocationId = null,
  cityId = null,
  stateId = null,
  isPresent = null,
  passEntry = null,
  page = 1,
  limit = 10,
  sortBy = 'fullName',
  sortOrder = 'ASC'
}) => {
  let connection;
  let transaction = false;
  const normalizedPage = Math.max(Number.parseInt(page, 10) || 1, 1);
  const normalizedLimit = Math.max(Number.parseInt(limit, 10) || 10, 1);

  try {
    connection = await promisePool.getConnection();

    // The aggregate and the page must see the same snapshot during approvals.
    // SET TRANSACTION applies only to the next transaction on this connection.
    await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    await connection.beginTransaction();
    transaction = true;
    const filters = [searchKey ?? '', departmentId, qualificationId, sewaLocationId,
      cityId, stateId, isPresent, passEntry];
    const [resultSets] = await connection.query(
      'CALL sp_master_search(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [...filters, normalizedPage, normalizedLimit]
    );

    const [results, summary] = resultSets;
    const legacy = resultSets.length === 2 && !Array.isArray(summary) && summary?.affectedRows != null;
    const counts = legacy ? await legacySearchCounts(connection, filters) : summary?.[0];
    const statistics = {
      totalUsers: readCount(counts?.TOTAL_RECORDS),
      activeUsers: readCount(counts?.ACTIVE_USERS),
      pendingUsers: readCount(counts?.PENDING_USERS),
      deletedUsers: readCount(counts?.DELETED_USERS),
    };
    const totalRecords = statistics.totalUsers;
    await connection.commit();
    transaction = false;

    // Convert column names to camelCase
    const formattedResults = results.map((row) => {
      const formatted = {};
      Object.keys(row).forEach((key) => {
        const camelKey = key
          .toLowerCase()
          .replace(/_([a-z])/g, (g) => g[1].toUpperCase());
        formatted[camelKey] = row[key];
      });

      // Normalize "YES"/"NO" fields to 1/0 for UI binding
      formatted.isPresent = formatted.isPresent === 'YES' ? 1 : 0;
      formatted.passEntry = formatted.passEntry === 'YES' ? 1 : 0;

      return formatted;
    });

    //  Build pagination object
    const totalPages = Math.ceil(totalRecords / normalizedLimit);
    const currentCount = formattedResults.length;

    const pagination = {
      current: normalizedPage,
      total: totalPages,
      pageSize: normalizedLimit,
      count: currentCount,
      totalRecords
    };

    // Keep the existing page sort independent of the filtered counts.
    formattedResults.sort((a, b) => {
      const rawA = a?.[sortBy];
      const rawB = b?.[sortBy];
      const numA = Number(rawA);
      const numB = Number(rawB);
      if (!isNaN(numA) && !isNaN(numB) && rawA !== '' && rawB !== '' && rawA !== null && rawB !== null) {
        return sortOrder === 'ASC' ? numA - numB : numB - numA;
      }
      const fieldA = (rawA ?? '').toString().toLowerCase();
      const fieldB = (rawB ?? '').toString().toLowerCase();
      if (!fieldA && !fieldB) return 0;
      if (!fieldA) return 1;
      if (!fieldB) return -1;
      return sortOrder === 'ASC'
        ? fieldA.localeCompare(fieldB)
        : fieldB.localeCompare(fieldA);
    });

    return {
      data: formattedResults,
      pagination,
      statistics
    };
  } catch (error) {
    if (transaction) {
      try { await connection.rollback(); } catch { connection.destroy(); connection = null; }
    }
    logger.error('Master Search Service Error', { error: error.message, stack: error.stack });
    throw error;
  } finally {
    if (connection) connection.release();
  }
};

exports.approveUser = async (regId) => {
  try {
    //  Call your stored procedure
    const [resultSets] = await promisePool.execute(
      `CALL sp_update_IsApproved(?, ?)`,
      [regId, 1] // 1 means approved (true)
    );

    const affected =
      resultSets?.affectedRows ||
      resultSets?.[0]?.affected_rows ||
      0;

    return {
      success: affected > 0,
      message:
        affected > 0
          ? `User with ID ${regId} approved successfully`
          : `No record updated. Please check regId: ${regId}`,
      affectedRows: affected
    };
  } catch (error) {
    logger.error('approveUser Service Error', { regId, error: error.message });
    throw error;
  }
};


// This allowlist also keeps SQL column names independent of request keys.
const patchFields = ['is_present', 'pass_entry', 'department_id', 'qualification_id', 'sewa_location_id', 'is_deleted', 'is_admin', 'remark', 'samagam_held_in', 'onduty'];
const optionalText = new Set(['remark', 'samagam_held_in', 'onduty']);
const invalidPatch = message => Object.assign(new Error(message), { status: 400 });

exports.updateSelectedUsers = async users => {
  if (!Array.isArray(users) || !users.length) throw invalidPatch('At least one user is required.');
  const patches = users.map(user => {
    const id = Number(user?.reg_id);
    if (!Number.isSafeInteger(id) || id < 1) throw invalidPatch('Invalid registration ID.');
    const fields = patchFields.filter(field => user[field] != null && !(optionalText.has(field) && user[field] === ''));
    if (!fields.length) throw invalidPatch('Each user must have at least one update.');
    return { id, fields, values: fields.map(field => user[field]) };
  }).sort((a, b) => a.id - b.id);
  const ids = patches.map(patch => patch.id);
  if (new Set(ids).size !== ids.length) throw invalidPatch('Duplicate registration ID.');
  let connection = await promisePool.getConnection();
  let transaction = false;
  try {
    await connection.beginTransaction();
    transaction = true;
    const placeholders = ids.map(() => '?').join(', ');
    const [rows] = await connection.execute(`SELECT reg_id FROM registration_tbl WHERE reg_id IN (${placeholders}) ORDER BY reg_id FOR UPDATE`, ids);
    if (rows.length !== ids.length) throw Object.assign(new Error('One or more users were not found.'), { status: 404 });
    for (const { id, fields, values } of patches) {
      const assignments = fields.map(field => field + ' = ?').join(', ');
      await connection.execute(`UPDATE registration_tbl SET ${assignments} WHERE reg_id = ?`, [...values, id]);
    }
    await connection.commit();
    return true;
  } catch (error) {
    if (transaction) {
      try { await connection.rollback(); } catch { connection.destroy(); connection = null; }
    }
    throw error;
  } finally {
    connection?.release();
  }
};
