import { useSamagamReportTitle } from "../reports-common/useSamagamReportTitle";
import { ReportLayout, ReportToolbar } from "../reports-common/ReportLayout";
import { downloadSpreadsheet } from "../reports-common/spreadsheet";
import { escapeReportHtml, printHtmlDocument } from "../reports-common/reportExportUtils";
import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Trash2,
  Calendar,
} from "lucide-react";
import {
  useGetReportMetadataQuery,
} from "../../services/reportsApi";
import { useGetMasterRecordsQuery } from "../master/services/masterDataApi";
import { TableSearchableSelect } from "../reports-common/TableSearchableSelect";

const FALLBACK_LOCATIONS = [
  "Dispensary-1",
  "Dispensary-2",
  "Dispensary-3",
  "Langar-1",
  "Langar-2",
  "Langar-3",
];

interface DailyRow {
  id: string;
  department: string;
  values: number[];
  locationValues?: Record<string, number>;
}

const LS_KEY_DAILY = "report_daily";

interface StoredDaily {
  createdAt: number;
  data: {
    reportDate: string;
    rows: DailyRow[];
    savedLocations?: string[];
  };
}

const getStoredDaily = (): StoredDaily | null => {
  try {
    const raw = sessionStorage.getItem(LS_KEY_DAILY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.createdAt || !parsed?.data) {
      sessionStorage.removeItem(LS_KEY_DAILY);
      return null;
    }
    // Auto-delete if older than 24 hours
    if (Date.now() - parsed.createdAt >= 24 * 60 * 60 * 1000) {
      sessionStorage.removeItem(LS_KEY_DAILY);
      return null;
    }
    // Migrate legacy rows that only have `values` indexed array using savedLocations
    if (Array.isArray(parsed.data.rows)) {
      const locList =
        Array.isArray(parsed.data.savedLocations) && parsed.data.savedLocations.length > 0
          ? parsed.data.savedLocations
          : FALLBACK_LOCATIONS;
      parsed.data.rows = parsed.data.rows.map((row: DailyRow) => {
        const locValues: Record<string, number> = { ...(row.locationValues || {}) };
        if (Array.isArray(row.values)) {
          locList.forEach((loc: string, idx: number) => {
            if (locValues[loc] === undefined && row.values[idx] !== undefined) {
              locValues[loc] = Number(row.values[idx]) || 0;
            }
          });
        }
        return {
          ...row,
          locationValues: locValues,
          values: locList.map((loc: string) => locValues[loc] ?? 0),
        };
      });
    }
    return parsed;
  } catch {
    sessionStorage.removeItem(LS_KEY_DAILY);
    return null;
  }
};

export function LiveDailyReport() {
  const { title, reportReady, notice } = useSamagamReportTitle();
  const { data: masterDepts } = useGetMasterRecordsQuery({
    module: "department",
    search: "",
  });
  const { data: masterLocations, isLoading: isLoadingLocations } = useGetMasterRecordsQuery({
    module: "sewalocation",
    search: "",
  });
  const { data: metaResponse } = useGetReportMetadataQuery();

  // Restore persisted inputs from localStorage on load immediately
  const storedDaily = useMemo(() => getStoredDaily(), []);

  // Dynamic Departments loaded directly from database table
  const allDepartments = useMemo(() => {
    const list: string[] = [];
    if (masterDepts?.data?.items) {
      masterDepts.data.items.forEach((d) => {
        const val = String(d.value || "").trim();
        if (val && !list.includes(val)) {
          list.push(val);
        }
      });
    }
    if (metaResponse?.data?.departments) {
      metaResponse.data.departments.forEach((d) => {
        const val = String(d.name || "").trim();
        if (val && !list.includes(val)) {
          list.push(val);
        }
      });
    }
    return list;
  }, [masterDepts, metaResponse]);

  // Dynamic Locations loaded directly from database table
  // If masterLocations is still loading on refresh, use savedLocations from localStorage to avoid truncating!
  const locationColumns = useMemo(() => {
    const list: string[] = [];
    if (masterLocations?.data?.items) {
      masterLocations.data.items.forEach((item) => {
        const val = String(item.value || "").trim();
        if (val && !list.includes(val)) {
          list.push(val);
        }
      });
    }
    if (metaResponse?.data?.locations) {
      metaResponse.data.locations.forEach((loc) => {
        const val = String(loc.name || "").trim();
        if (val && !list.includes(val)) {
          list.push(val);
        }
      });
    }
    if (list.length > 0) return list;
    if (storedDaily?.data?.savedLocations && storedDaily.data.savedLocations.length > 0) {
      return storedDaily.data.savedLocations;
    }
    return FALLBACK_LOCATIONS;
  }, [masterLocations, metaResponse, storedDaily]);

  const [reportDate, setReportDate] = useState(
    () => storedDaily?.data?.reportDate || ""
  );
  const [rows, setRows] = useState<DailyRow[]>(() => {
    if (storedDaily?.data?.rows && storedDaily.data.rows.length > 0) {
      return storedDaily.data.rows;
    }
    return [{ id: "row-1", department: "", values: [] }];
  });

  // Auto-save to localStorage on every change (inputs only, not totals)
  useEffect(() => {
    try {
      const existingRaw = sessionStorage.getItem(LS_KEY_DAILY);
      let createdAt = Date.now();
      if (existingRaw) {
        try {
          const parsed = JSON.parse(existingRaw);
          if (parsed?.createdAt && Date.now() - parsed.createdAt < 24 * 60 * 60 * 1000) {
            createdAt = parsed.createdAt;
          }
        } catch {}
      }
      sessionStorage.setItem(
        LS_KEY_DAILY,
        JSON.stringify({
          createdAt,
          data: {
            reportDate,
            rows,
            savedLocations: locationColumns,
          },
        })
      );
    } catch (e) {
      console.error("Failed to save daily report to localStorage", e);
    }
  }, [reportDate, rows, locationColumns]);

  // Auto-delete saved data after 24 hours (checked once a minute)
  useEffect(() => {
    const checkExpiry = () => {
      const raw = sessionStorage.getItem(LS_KEY_DAILY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.createdAt && Date.now() - parsed.createdAt >= 24 * 60 * 60 * 1000) {
            sessionStorage.removeItem(LS_KEY_DAILY);
          }
        } catch {
          sessionStorage.removeItem(LS_KEY_DAILY);
        }
      }
    };
    const timer = setInterval(checkExpiry, 60000);
    return () => clearInterval(timer);
  }, []);

  // Ensure rows have values and locationValues initialized to match locationColumns
  useEffect(() => {
    if (isLoadingLocations) return;
    setRows((prev) =>
      prev.map((r) => {
        const newLocValues: Record<string, number> = { ...(r.locationValues || {}) };
        locationColumns.forEach((loc) => {
          if (newLocValues[loc] === undefined) {
            newLocValues[loc] = 0;
          }
        });
        const newVals = locationColumns.map((loc) => newLocValues[loc] ?? 0);
        return { ...r, values: newVals, locationValues: newLocValues };
      })
    );
  }, [locationColumns, isLoadingLocations]);

  const displayDate = /^\d{4}-\d{2}-\d{2}$/.test(reportDate) ? reportDate.split("-").reverse().join("/") : "";

  // Add new row
  const addRow = (index?: number) => {
    const newRow: DailyRow = {
      id: `row-${Date.now()}-${Math.random()}`,
      department: "",
      values: new Array(locationColumns.length).fill(0),
      locationValues: {},
    };
    if (typeof index === "number") {
      const updated = [...rows];
      updated.splice(index + 1, 0, newRow);
      setRows(updated);
    } else {
      setRows((prev) => [...prev, newRow]);
    }
  };

  // Remove row
  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Update department
  const handleDepartmentChange = (id: string, department: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          return {
            ...r,
            department,
            values: department ? r.values : new Array(locationColumns.length).fill(0),
          };
        }
        return r;
      })
    );
  };

  // Update number value (stores by location name and synchronizes array)
  const handleValueChange = (
    id: string,
    locName: string,
    rawVal: string
  ) => {
    const num = Math.max(0, parseInt(rawVal, 10) || 0);
    setRows((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          const newLocValues = { ...(r.locationValues || {}) };
          if (locName) {
            newLocValues[locName] = num;
          }
          const newVals = locationColumns.map((loc) => newLocValues[loc] ?? 0);
          return { ...r, values: newVals, locationValues: newLocValues };
        }
        return r;
      })
    );
  };

  // Column totals - read counts only by location identity
  const totals = useMemo(() => {
    const numCols = locationColumns.length || 1;
    const t = new Array(numCols).fill(0);
    rows.forEach((r) => {
      if (r.department) {
        locationColumns.forEach((loc, idx) => {
          const val = r.locationValues?.[loc] ?? 0;
          t[idx] += Number(val) || 0;
        });
      }
    });
    return t;
  }, [rows, locationColumns]);

  const grandTotal = useMemo(() => {
    return totals.reduce((sum, v) => sum + v, 0);
  }, [totals]);

  function reportTable(format: "print" | "excel") {
    const departments = rows.filter((row) => row.department);
    const body = departments.map((row) => `<tr><td>${escapeReportHtml(row.department)}</td>
      ${locationColumns.map((loc) => `<td>${escapeReportHtml(row.locationValues?.[loc] ?? 0)}</td>`).join("")}</tr>`).join("");
    const blankRow = `<tr>${"<td></td>".repeat(locationColumns.length + 1)}</tr>`;
    return `<table><thead>
      ${format === "excel" && displayDate ? `<tr><th colspan="${locationColumns.length + 1}">Date: ${displayDate}</th></tr>` : ""}
      <tr><th>Department</th>${locationColumns.map((loc) => `<th>${escapeReportHtml(loc)}</th>`).join("")}</tr>
      </thead><tbody>${body || (format === "print" ? blankRow : "")}</tbody>
      <tfoot><tr><td>TOTAL</td>${totals.map((total) => `<td>${total}</td>`).join("")}</tr>
      ${format === "excel" ? `<tr class="total"><th colspan="${locationColumns.length}">Grand Total</th><td>${grandTotal}</td></tr>` : ""}
      </tfoot></table>`;
  }

  const preparePrint = () => {
    printHtmlDocument(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Daily Report Chart</title>
      <style>
        @page { size: landscape; margin: 12mm }
        body { margin: 0; color: #000; font: 11pt Arial, sans-serif }
        h1, h2, p { margin: 0 0 4pt; text-align: center; break-after: avoid }
        h1, h2 { font-size: 18pt; text-transform: uppercase; overflow-wrap: anywhere }
        table { width: 100%; border-collapse: collapse; margin-top: 10pt; table-layout: fixed }
        th, td { border: 1pt solid black; padding: 6pt 3pt; text-align: center; overflow-wrap: anywhere }
        tbody td { height: 18pt }
        tr { break-inside: avoid }
        thead { display: table-header-group }
        tfoot { display: table-row-group; font-weight: bold }
      </style></head><body>
      ${title ? `<h1>${escapeReportHtml(title)}</h1>` : ""}
      <h2>DAILY REPORT CHART</h2>${displayDate ? `<p>Date: ${displayDate}</p>` : ""}
      ${reportTable("print")}</body></html>`);
  };

  const exportToExcel = () => downloadSpreadsheet("Daily_Report", reportTable("excel"), title);

  return (
    <ReportLayout>
      <style>{`
        @media print {
          @page {
            size: landscape;
            margin: 8mm;
          }
          .daily-action-col,
          .print-hide {
            display: none !important;
          }
          body {
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .daily-card {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
          }
          .daily-table {
            width: 100% !important;
            border-collapse: collapse !important;
          }
          .daily-table th, .daily-table td {
            text-align: center !important;
            vertical-align: middle !important;
            border: 1px solid #000 !important;
            padding: 6px !important;
            font-size: 11px !important;
          }
          .daily-table thead th {
            background: #d9d9d9 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .daily-table input,
          .daily-table select,
          .table-searchable-trigger {
            border: none !important;
            background: transparent !important;
            text-align: center !important;
            box-shadow: none !important;
            -webkit-appearance: none !important;
            appearance: none !important;
            font-size: 11px !important;
          }
          .table-searchable-trigger svg {
            display: none !important;
          }
        }
      `}</style>

      <ReportToolbar
        reportName="Daily"
        title={title}
        notice={notice}
        description="Department-wise daily footfall across dispensary locations."
        ready={reportReady}
        onPrint={preparePrint}
        onExport={exportToExcel}
      >
        <div className="flex flex-col gap-1 sm:w-[170px]">
          <label htmlFor="daily-report-date" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Calendar className="size-3.5 text-primary" />
            Report Date
          </label>
          <input
            id="daily-report-date"
            type="date"
            className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground shadow-sm transition-all focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
            value={reportDate}
            onChange={(e) => setReportDate(e.target.value)}
          />
        </div>
      </ReportToolbar>

        {displayDate && <p className="text-center font-semibold">Date: {displayDate}</p>}

        {/* Full-Width Responsive Table */}
        <div className="w-full overflow-x-auto rounded-lg border border-border shadow-sm">
          <table className="daily-table w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-muted text-foreground">
                <th className="border border-slate-400/80 px-3 py-2.5 text-center font-bold min-w-[160px]">
                  Department
                </th>
                {locationColumns.map((loc) => (
                  <th
                    key={loc}
                    className="border border-slate-400/80 px-2 py-2.5 text-center font-bold min-w-[85px]"
                  >
                    {loc}
                  </th>
                ))}
                <th className="daily-action-col border border-slate-400/80 px-3 py-2.5 text-center font-bold w-[18%] min-w-[170px]">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {rows.map((row, idx) => {
                const isDeptSelected = Boolean(row.department);
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-blue-50/30 transition-colors"
                  >
                    <td className="border border-slate-300 p-2">
                      <TableSearchableSelect
                        value={row.department}
                        options={allDepartments}
                        onChange={(val) => handleDepartmentChange(row.id, val)}
                        placeholder="Select Department"
                        searchPlaceholder="Search department..."
                      />
                    </td>

                    {locationColumns.map((loc, valIdx) => {
                      const curVal = row.locationValues?.[loc] ?? 0;
                      const displayVal = curVal === 0 ? "" : curVal;

                      return (
                        <td key={valIdx} className="border border-slate-300 p-1">
                          <input
                            type="number"
                            min="0"
                            disabled={!isDeptSelected}
                            className="w-full rounded-md border border-slate-300 bg-white px-1.5 py-1.5 text-center text-xs tabular-nums text-slate-800 shadow-2xs transition-all focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                            value={displayVal}
                            placeholder={isDeptSelected ? "0" : "—"}
                            onChange={(e) =>
                              handleValueChange(row.id, loc, e.target.value)
                            }
                          />
                        </td>
                      );
                    })}

                    <td className="daily-action-col border border-slate-300 p-2 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          className="inline-flex items-center justify-center rounded-md bg-primary/10 hover:bg-primary/20 text-primary p-1.5 transition-all active:scale-95 cursor-pointer"
                          onClick={() => addRow(idx)}
                          title="Add new row below"
                        >
                          <Plus className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center justify-center rounded-md bg-destructive/10 hover:bg-destructive/20 text-destructive p-1.5 transition-all active:scale-95 cursor-pointer"
                          onClick={() => removeRow(row.id)}
                          title="Remove this row"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            <tfoot>
              <tr className="bg-slate-100 text-slate-900 font-bold border-t-2 border-slate-400">
                <td className="border border-slate-300 px-3 py-2 text-center font-bold">
                  TOTAL
                </td>
                {totals.map((t, i) => (
                  <td
                    key={i}
                    className="border border-slate-300 px-1 py-2 text-center tabular-nums text-slate-900 font-extrabold"
                  >
                    {t.toLocaleString()}
                  </td>
                ))}
                <td className="daily-action-col border border-slate-300 p-2 text-center">
                  {rows.length === 0 && (
                    <button
                      type="button"
                      className="inline-flex items-center justify-center rounded-md bg-primary/10 hover:bg-primary/20 text-primary p-1.5 transition-all active:scale-95 cursor-pointer"
                      onClick={() => addRow()}
                      title="Add new row"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  )}
                </td>
              </tr>
              {rows.length > 0 && (
                <tr className="bg-slate-200/90 text-slate-900 font-bold border-t border-slate-300">
                  <td
                    colSpan={locationColumns.length + 2}
                    className="border border-slate-300 px-4 py-2 text-left text-xs sm:text-sm font-extrabold"
                  >
                    Grand Total:{" "}
                    <span className="text-blue-700">
                      {grandTotal.toLocaleString()}
                    </span>
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>
    </ReportLayout>
  );
}
