const { promisePool } = require('../config/database');
const logger = require('../utils/logger');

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
  const normalizedPage = Math.max(Number.parseInt(page, 10) || 1, 1);
  const normalizedLimit = Math.max(Number.parseInt(limit, 10) || 10, 1);

  try {
    connection = await promisePool.getConnection();

    //  Call SP with 10 parameters (as per your definition)
    const [resultSets] = await connection.query(
      'CALL sp_master_search(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        searchKey,
        departmentId,
        qualificationId,
        sewaLocationId,
        cityId,
        stateId,
        isPresent,
        passEntry,
        normalizedPage,
        normalizedLimit
      ]
    );

    /**
     *  MySQL returns 2 result sets from your SP:
     *  - resultSets[0] → actual paginated data
     *  - resultSets[1] → total count (from SELECT FOUND_ROWS())
     */
    const results = resultSets[0] || [];
    const totalCountRow = resultSets[1]?.[0] || {};
    let totalRecords = Number(
      totalCountRow.TOTAL_RECORDS ??
      totalCountRow.totalRecords ??
      totalCountRow.total_records ??
      totalCountRow.count
    );

    // Determine total records
    if (!totalRecords && totalRecords !== 0) {
      // Fast path: if on page 1 and fewer results than page limit, total is exact results length
      if (normalizedPage === 1 && results.length < normalizedLimit) {
        totalRecords = results.length;
      } else {
        // Lean COUNT query directly on registration_tbl without any redundant table joins
        const countParams = [];
        let countQuery = `SELECT COUNT(1) as total FROM registration_tbl r WHERE 1=1`;
        
        if (searchKey) {
          countQuery += ` AND (CAST(r.reg_id AS CHAR) LIKE ? OR r.full_name LIKE ? OR r.mobile_no LIKE ? OR r.email LIKE ?)`;
          const likeKey = `%${searchKey}%`;
          countParams.push(likeKey, likeKey, likeKey, likeKey);
        }
        if (departmentId !== null && departmentId !== undefined) {
          countQuery += ` AND r.department_id = ?`;
          countParams.push(departmentId);
        }
        if (qualificationId !== null && qualificationId !== undefined) {
          countQuery += ` AND r.qualification_id = ?`;
          countParams.push(qualificationId);
        }
        if (sewaLocationId !== null && sewaLocationId !== undefined) {
          countQuery += ` AND r.sewa_location_id = ?`;
          countParams.push(sewaLocationId);
        }
        if (cityId !== null && cityId !== undefined) {
          countQuery += ` AND r.city_id = ?`;
          countParams.push(cityId);
        }
        if (stateId !== null && stateId !== undefined) {
          countQuery += ` AND r.state_id = ?`;
          countParams.push(stateId);
        }
        if (isPresent !== null && isPresent !== undefined) {
          countQuery += ` AND r.is_present = ?`;
          countParams.push(isPresent);
        }
        if (passEntry !== null && passEntry !== undefined) {
          countQuery += ` AND r.pass_entry = ?`;
          countParams.push(passEntry);
        }

        const [[countResult]] = await connection.query(countQuery, countParams);
        totalRecords = Number(countResult?.total) || results.length;
      }
    }

    totalRecords = Number(totalRecords) || results.length;

    //  Convert column names to camelCase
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

    //  Optional: apply frontend sorting (if MySQL doesn’t do it)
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
      pagination
    };
  } catch (error) {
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
