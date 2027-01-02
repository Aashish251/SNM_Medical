const { readData, updateData, getNextArrayId } = require("./localDataStore");
const { promisePool } = require("../config/database");
const { getPublishedSamagamTitle } = require("./websiteContent");
const { listItems } = require("./masterDataService");
const { BadRequestError, ConflictError } = require("../utils/errorHandler");

function ensureRequired(value, label) {
  if (!value && value !== 0) {
    throw new Error(`${label} is required`);
  }
}

function normalizeChartPayload(payload = {}) {
  const chart = {
    department: payload.department,
    date: payload.date,
  };

  ensureRequired(chart.department, "Department");
  ensureRequired(chart.date, "Date");

  if (Number.isNaN(new Date(chart.date).getTime())) {
    throw new Error("Date must be a valid date");
  }

  return chart;
}

async function newChartDetails(payload) {
  const details = normalizeChartPayload(payload);
  const title = await getPublishedSamagamTitle();
  if (!title) throw new ConflictError("Publish a current Samagam in Website Content before adding a duty chart.");
  return { ...details, title };
}

async function normalizeEntryPayload(payload = {}) {
  const id = payload.sewaLocationId;
  if (!["number", "string"].includes(typeof id) || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    throw new BadRequestError("Select a Seva Location.");
  }
  const entry = {
    regId: payload.regId != null && !Number.isNaN(Number(payload.regId)) ? Number(payload.regId) : null,
    name: payload.name,
    contact: payload.contact,
    shift: payload.shift,
    sewaLocationId: Number(id),
    status: payload.status || "assigned",
  };

  ensureRequired(entry.name, "Name");
  ensureRequired(entry.contact, "Contact number");
  ensureRequired(entry.shift, "Duty shift");

  const locations = await listItems("sewalocation");
  const location = locations.find((item) => Number(item.id) === entry.sewaLocationId);
  if (!location?.value?.trim()) {
    throw new BadRequestError("This Seva Location is no longer available. Select another location.");
  }

  const staff = await validateStaffApproval(entry.regId, entry.contact, entry.name);
  // Keep the name used for this duty even if the master record is later retired.
  return { ...entry, ...staff, sewaLocation: location.value.trim() };
}

function sameStaff(a, b) {
  if (a.regId != null && b.regId != null) return Number(a.regId) === Number(b.regId);
  const phone = (entry) => String(entry.contact || "").replace(/\D/g, "").slice(-10);
  return phone(a).length === 10 && phone(a) === phone(b);
}

function checkLocationConflict(charts, date, duty, original) {
  if (!duty.sewaLocationId || duty.status === "cancelled") return;

  const day = String(date).slice(0, 10);
  const shift = (value) => String(value).trim().toLowerCase().replace(/\s+/g, " ");
  for (const chart of charts) {
    if (String(chart.date).slice(0, 10) !== day) continue;
    const conflict = chart.entries.find((entry) =>
      entry !== original && entry.status !== "cancelled" &&
      entry.sewaLocationId && Number(entry.sewaLocationId) !== Number(duty.sewaLocationId) &&
      shift(entry.shift) === shift(duty.shift) && sameStaff(entry, duty)
    );
    if (conflict) {
      throw new ConflictError(`${duty.name} already has a duty at ${conflict.sewaLocation} for this date and shift.`);
    }
  }
}

// Helper to flatten chart + entry into a single record for frontend
function summarizeEntry(entry, chart) {
  return {
    id: `${chart.id}_${entry.id}`,
    chartId: chart.id,
    entryId: entry.id,
    regId: entry.regId != null && !Number.isNaN(Number(entry.regId)) ? Number(entry.regId) : null,
    title: chart.title,
    department: chart.department,
    date: chart.date,
    year: chart.year,
    name: entry.name,
    contact: entry.contact,
    sewaLocationId: entry.sewaLocationId ?? null,
    sewaLocation: entry.sewaLocation || "Unassigned",
    shift: entry.shift,
    status: entry.status || "assigned",
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}

function summarizeChart(chart) {
  return {
    id: chart.id,
    title: chart.title,
    department: chart.department,
    date: chart.date,
    year: chart.year,
    totalEntries: chart.entries.length,
    createdAt: chart.createdAt,
    updatedAt: chart.updatedAt,
  };
}

async function getApprovedUsersMap(entries) {
  const ids = [...new Set(entries.map(entry => Number(entry.regId)).filter(id => Number.isSafeInteger(id) && id > 0))];
  if (!entries.length) return { approvedRegIds: new Set(), approvedContacts: new Set() };
  const allHaveIds = entries.every(entry => Number.isSafeInteger(Number(entry.regId)) && Number(entry.regId) > 0);
  const filter = allHaveIds ? ` AND reg_id IN (${ids.map(() => "?").join(",")})` : "";
  const [approvedRows] = await promisePool.execute(
    `SELECT reg_id, mobile_no FROM registration_tbl WHERE is_deleted = 0 AND (is_approved = 1 OR is_approved = '1')${filter}`, allHaveIds ? ids : []
  );
  const approvedRegIds = new Set(
    approvedRows.map((r) => Number(r.reg_id)).filter((id) => !Number.isNaN(id))
  );
  const approvedContacts = new Set(
    approvedRows.map((r) => String(r.mobile_no || "").replace(/\D/g, "").slice(-10)).filter(Boolean)
  );
  return { approvedRegIds, approvedContacts };
}

async function filterApprovedEntries(entries = []) {
  if (!entries || entries.length === 0) return [];
  const { approvedRegIds, approvedContacts } = await getApprovedUsersMap(entries);

  return entries.filter((entry) => {
    if (entry.regId != null && !Number.isNaN(Number(entry.regId))) {
      return approvedRegIds.has(Number(entry.regId));
    }
    const contact = String(entry.contact || "").replace(/\D/g, "").slice(-10);
    return Boolean(contact && approvedContacts.has(contact));
  });
}

async function validateStaffApproval(regId, contact, name) {
  let query = `SELECT reg_id, full_name, mobile_no, is_approved, is_deleted FROM registration_tbl WHERE is_deleted = 0`;
  const params = [];

  if (regId != null && !Number.isNaN(Number(regId))) {
    query += ` AND reg_id = ?`;
    params.push(Number(regId));
  } else {
    const cleanContact = String(contact || "").replace(/\D/g, "").slice(-10);
    if (cleanContact) {
      query += ` AND RIGHT(REPLACE(mobile_no, ' ', ''), 10) = ?`;
      params.push(cleanContact);
    } else {
      throw new Error(`Registration ID or contact number is required to verify approval for "${name}".`);
    }
  }

  query += ` LIMIT 2`;

  const [rows] = await promisePool.execute(query, params);
  if (rows?.length > 1) throw new Error("A registration ID is required for an ambiguous staff contact.");
  if (rows && rows.length > 0) {
    const u = rows[0];
    const isApproved = u.is_approved === 1 || u.is_approved === "1";
    if (!isApproved) {
      throw new Error(`Staff member "${name || u.full_name}" is not approved yet. Only approved users can be assigned duties.`);
    }
    return { regId: u.reg_id, name: u.full_name, contact: String(u.mobile_no || "").replace(/\D/g, "").slice(-10) };
  } else {
    throw new Error(`Staff member "${name}" is not registered or approved. Only approved users can be assigned duties.`);
  }
}

exports.listCharts = async ({ department, year } = {}) => {
  const data = await readData();

  let charts = data.dutyCharts
    .filter((chart) => !department || chart.department === department)
    .filter((chart) => !year || String(chart.year) === String(year))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const { approvedRegIds, approvedContacts } = await getApprovedUsersMap(charts.flatMap(chart => chart.entries));

  charts = charts.map((chart) => {
    const filteredEntries = chart.entries.filter((entry) => {
      if (entry.regId != null && !Number.isNaN(Number(entry.regId))) {
        return approvedRegIds.has(Number(entry.regId));
      }
      const contact = String(entry.contact || "").replace(/\D/g, "").slice(-10);
      return Boolean(contact && approvedContacts.has(contact));
    });
    return { ...chart, entries: filteredEntries };
  });

  return charts.map(summarizeChart);
};

// New: List all entries flattened with chart context
exports.listEntries = async ({ department, year } = {}) => {
  const data = await readData();
  let charts = data.dutyCharts;

  if (department) {
    const deptKey = String(department).toLowerCase();
    charts = charts.filter((chart) => String(chart.department).toLowerCase() === deptKey);
  }
  if (year) {
    charts = charts.filter((chart) => String(chart.year) === String(year));
  }

  const allEntries = charts.flatMap((chart) =>
    chart.entries.map((entry) => summarizeEntry(entry, chart))
  );

  return await filterApprovedEntries(allEntries);
};

exports.getChartById = async (chartId) => {
  const data = await readData();
  const chart = data.dutyCharts.find((chart) => chart.id === Number(chartId)) || null;
  if (!chart) return null;

  const entries = await filterApprovedEntries(chart.entries);
  return {
    ...chart,
    entries,
  };
};

exports.getChartByDepartmentYear = async (department, year) => {
  ensureRequired(department, "Department");
  ensureRequired(year, "Year");

  if (!/^\d{4}$/.test(String(year))) {
    throw new Error("Year must be a valid 4-digit year");
  }

  const data = await readData();
  const departmentKey = String(department).toLowerCase();
  const charts = data.dutyCharts
    .filter((chart) => String(chart.department).toLowerCase() === departmentKey)
    .filter((chart) => String(chart.year) === String(year))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  if (!charts.length) {
    return null;
  }

  const allEntries = charts.flatMap((chart) =>
    chart.entries.map((entry) => summarizeEntry(entry, chart))
  );
  const entries = await filterApprovedEntries(allEntries);

  const latestChart = charts[charts.length - 1];

  return {
    id: `${department}_${year}`,
    title: latestChart.title,
    department,
    year: Number(year),
    date: latestChart.date,
    totalEntries: entries.length,
    charts: charts.map(summarizeChart),
    entries,
    createdAt: charts[0].createdAt,
    updatedAt: latestChart.updatedAt,
  };
};

// New: Create a chart without entries
exports.createChart = async (payload) => {
  const chartInput = await newChartDetails(payload);
  const timestamp = new Date().toISOString();
  let createdChart;

  await updateData(async (data) => {
    const chartYear = new Date(chartInput.date).getFullYear();
    const chart = {
      id: getNextArrayId(data.dutyCharts),
      title: chartInput.title,
      department: chartInput.department,
      date: chartInput.date,
      year: chartYear,
      entries: [],
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    data.dutyCharts.push(chart);
    createdChart = { ...chart };
  });

  return createdChart;
};

// New: Update a chart's details
exports.updateChart = async (chartId, payload) => {
  const updates = normalizeChartPayload(payload);
  let updatedChart = null;

  await updateData(async (data) => {
    const chart = data.dutyCharts.find((item) => item.id === Number(chartId));
    if (!chart) {
      throw new Error("Duty chart not found");
    }

    if (chart.date !== updates.date) {
      for (const entry of chart.entries) {
        checkLocationConflict(data.dutyCharts, updates.date, entry, entry);
      }
    }
    chart.department = updates.department;
    chart.date = updates.date;
    chart.year = new Date(updates.date).getFullYear();
    chart.updatedAt = new Date().toISOString();
    updatedChart = { ...chart };
  });

  return updatedChart;
};

// New: Delete a chart and all its entries
exports.deleteChart = async (chartId) => {
  let deleted = false;

  await updateData(async (data) => {
    const originalLength = data.dutyCharts.length;
    data.dutyCharts = data.dutyCharts.filter((item) => item.id !== Number(chartId));

    if (data.dutyCharts.length === originalLength) {
      throw new Error("Duty chart not found");
    }

    deleted = true;
  });

  return deleted;
};

exports.createEntry = async (payload) => {
  const chartInput = await newChartDetails(payload);
  const entryInput = await normalizeEntryPayload(payload);
  const timestamp = new Date().toISOString();
  let responsePayload;

  await updateData(async (data) => {
    checkLocationConflict(data.dutyCharts, chartInput.date, entryInput);
    const chartYear = new Date(chartInput.date).getFullYear();
    let chart = data.dutyCharts.find(
      (item) =>
        item.title === chartInput.title &&
        item.department === chartInput.department &&
        item.date === chartInput.date
    );

    if (!chart) {
      chart = {
        id: getNextArrayId(data.dutyCharts),
        title: chartInput.title,
        department: chartInput.department,
        date: chartInput.date,
        year: chartYear,
        entries: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      data.dutyCharts.push(chart);
    }

    const entry = {
      id: getNextArrayId(chart.entries),
      ...entryInput,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    chart.entries.push(entry);
    chart.updatedAt = timestamp;

    responsePayload = {
      chart: { ...chart, entries: [...chart.entries] },
      entry,
    };
  });

  return responsePayload;
};

exports.updateEntry = async (chartId, entryId, payload) => {
  const updates = await normalizeEntryPayload(payload);
  let updatedEntry = null;

  await updateData(async (data) => {
    const chart = data.dutyCharts.find((item) => item.id === Number(chartId));
    if (!chart) {
      throw new Error("Duty chart not found");
    }

    const entry = chart.entries.find((item) => item.id === Number(entryId));
    if (!entry) {
      throw new Error("Duty chart entry not found");
    }

    checkLocationConflict(data.dutyCharts, chart.date, updates, entry);
    Object.assign(entry, updates);
    entry.updatedAt = new Date().toISOString();
    chart.updatedAt = entry.updatedAt;
    updatedEntry = { ...entry };
  });

  return updatedEntry;
};

exports.deleteEntry = async (chartId, entryId) => {
  let deleted = false;

  await updateData(async (data) => {
    const chart = data.dutyCharts.find((item) => item.id === Number(chartId));
    if (!chart) {
      throw new Error("Duty chart not found");
    }

    const originalLength = chart.entries.length;
    chart.entries = chart.entries.filter((item) => item.id !== Number(entryId));

    if (chart.entries.length === originalLength) {
      throw new Error("Duty chart entry not found");
    }

    chart.updatedAt = new Date().toISOString();
    deleted = true;
  });

  return deleted;
};

exports.exportChart = async (chartId) => {
  const chart = await exports.getChartById(chartId);

  if (!chart) {
    throw new Error("Duty chart not found");
  }

  const header = ["Sr No", "Name", "Contact No", "Seva Location", "Duty Shift"];
  const rows = chart.entries.map((entry, index) => [
    index + 1,
    entry.name,
    entry.contact,
    entry.sewaLocation || "Unassigned",
    entry.shift,
  ]);

  const escapeValue = (value) => {
    const text = String(value ?? "");
    const safe = typeof value === "string" && /^(?:\s*[=+@-]|[\t\r\n])/.test(text) ? "'" + text : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = [header, ...rows].map((row) => row.map(escapeValue).join(",")).join("\n");

  return {
    filename: `${chart.department}_${chart.year}_duty_chart.csv`.replace(/\s+/g, "_"),
    content: csv,
    chart,
  };
};

/**
 * Fetch department options directly from sp_department_master stored procedure.
 */
exports.getDutyDepartments = async (search = "") => {
  const [rows] = await promisePool.execute("CALL sp_department_master(?, ?, ?, ?, ?)", [
    "GET",
    null,
    null,
    null,
    search ? search.trim() : null,
  ]);

  const depts = rows[0] || [];
  return depts.map((d) => ({
    id: d.id,
    label: d.department_name,
    value: d.department_name,
  }));
};

/**
 * Fetch staff names from registration_tbl for duty assignment (approved only).
 */
exports.getDutyStaff = async (search = "", department = "") => {
  let query = `SELECT reg_id, full_name, mobile_no, department_id, is_approved FROM registration_tbl WHERE is_deleted = 0 AND (is_approved = 1 OR is_approved = '1')`;
  const params = [];

  if (search && search.trim()) {
    query += ` AND full_name LIKE ?`;
    params.push(`%${search.trim()}%`);
  }

  if (/^\d+$/.test(String(department).trim())) {
    query += " AND department_id = ?";
    params.push(Number(department));
  }
  query += ` ORDER BY full_name ASC`;

  const [rows] = await promisePool.execute(query, params);

  // Fetch departments to map department_id -> department_name
  let deptMap = new Map();
  try {
    const [deptRows] = await promisePool.execute("CALL sp_department_master(?, ?, ?, ?, ?)", [
      "GET",
      null,
      null,
      null,
      null,
    ]);
    const depts = deptRows[0] || [];
    depts.forEach((d) => {
      deptMap.set(Number(d.id), d.department_name);
    });
  } catch (_) {
    // fallback if SP fails
  }

  let staff = rows.map((r) => {
    const deptId = r.department_id != null ? Number(r.department_id) : null;
    const deptName = deptId ? deptMap.get(deptId) || "" : "";
    return {
      id: r.reg_id,
      regId: r.reg_id,
      label: r.full_name,
      value: r.full_name,
      contact: r.mobile_no || "",
      departmentId: deptId,
      department: deptName,
      isApproved: true,
    };
  });

  if (department && department.trim()) {
    const targetDept = department.trim().toLowerCase();
    staff = staff.filter(
      (s) =>
        String(s.departmentId) === targetDept ||
        (s.department && s.department.toLowerCase() === targetDept)
    );
  }

  return staff;
};
