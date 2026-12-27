import { useReportDefault } from "../reports-common/useReportDefault";
import { useSamagamReportTitle } from "../reports-common/useSamagamReportTitle";
import { ReportLayout, ReportToolbar } from "../reports-common/ReportLayout";
import { downloadSpreadsheet } from "../reports-common/spreadsheet";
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
import { escapeReportHtml } from "../reports-common/reportExportUtils";

interface RegRow {
  id: string;
  department: string; // holds the Sewa Location name
  v1: number;
  v2: number;
  v3: number;
}

function formatDate(dateStr: string) {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  } catch {
    return dateStr;
  }
}

const LS_KEY_REG = "report_registration";

interface StoredReg {
  createdAt: number;
  data: {
    d1: string;
    d2: string;
    d3: string;
    rows: RegRow[];
  };
}

const getStoredReg = (): StoredReg | null => {
  try {
    const raw = sessionStorage.getItem(LS_KEY_REG);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.createdAt || !parsed?.data) {
      sessionStorage.removeItem(LS_KEY_REG);
      return null;
    }
    // Auto-delete if older than 24 hours
    if (Date.now() - parsed.createdAt >= 24 * 60 * 60 * 1000) {
      sessionStorage.removeItem(LS_KEY_REG);
      return null;
    }
    return parsed;
  } catch {
    sessionStorage.removeItem(LS_KEY_REG);
    return null;
  }
};

export function LiveRegistrationReport() {
  const { title, ready, notice } = useSamagamReportTitle();
  const { data: masterLocations } = useGetMasterRecordsQuery({
    module: "sewalocation",
    search: "",
  });
  const { data: metaResponse } = useGetReportMetadataQuery();
  const availableDates = metaResponse?.data?.availableDates || [];

  // Dynamic Sewa Locations loaded directly from the database table
  const sewaLocations = useMemo(() => {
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
    return list;
  }, [masterLocations, metaResponse]);

  // Restore persisted inputs from localStorage on load
  const storedReg = useMemo(() => getStoredReg(), []);

  const [chosenD1, setD1] = useReportDefault(storedReg?.data?.d1, availableDates[0]?.date);
  const [chosenD2, setD2] = useReportDefault(storedReg?.data?.d2, availableDates[1]?.date);
  const [chosenD3, setD3] = useReportDefault(storedReg?.data?.d3, availableDates[2]?.date);
  const d1 = chosenD1 ?? "";
  const d2 = chosenD2 ?? "";
  const d3 = chosenD3 ?? "";

  const [rows, setRows] = useState<RegRow[]>(
    () => (storedReg?.data?.rows && storedReg.data.rows.length > 0)
      ? storedReg.data.rows
      : [{ id: "row-1", department: "", v1: 0, v2: 0, v3: 0 }]
  );

  // Auto-save to localStorage on every change (inputs only, not totals)
  useEffect(() => {
    try {
      const existingRaw = sessionStorage.getItem(LS_KEY_REG);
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
        LS_KEY_REG,
        JSON.stringify({
          createdAt,
          data: { d1: chosenD1, d2: chosenD2, d3: chosenD3, rows },
        })
      );
    } catch (e) {
      console.error("Failed to save registration report to localStorage", e);
    }
  }, [chosenD1, chosenD2, chosenD3, rows]);

  // Auto-delete saved data after 24 hours (checked once a minute)
  useEffect(() => {
    const checkExpiry = () => {
      const raw = sessionStorage.getItem(LS_KEY_REG);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.createdAt && Date.now() - parsed.createdAt >= 24 * 60 * 60 * 1000) {
            sessionStorage.removeItem(LS_KEY_REG);
          }
        } catch {
          sessionStorage.removeItem(LS_KEY_REG);
        }
      }
    };
    const timer = setInterval(checkExpiry, 60000);
    return () => clearInterval(timer);
  }, []);

  // Sync initial row with loaded sewaLocations if empty
  useEffect(() => {
    if (sewaLocations.length > 0) {
      setRows((prev) => {
        if (prev.length === 1 && !prev[0].department) {
          return [{ ...prev[0], department: sewaLocations[0] }];
        }
        return prev;
      });
    }
  }, [sewaLocations]);

  // Add row
  const addRow = () => {
    const newRow: RegRow = {
      id: `row-${Date.now()}-${Math.random()}`,
      department: sewaLocations[0] || "",
      v1: 0,
      v2: 0,
      v3: 0,
    };
    setRows((prev) => [...prev, newRow]);
  };

  // Delete row
  const deleteRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Update department / location
  const updateDepartment = (id: string, department: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, department } : r))
    );
  };

  // Update cell value
  const updateVal = (
    id: string,
    field: "v1" | "v2" | "v3",
    rawVal: string
  ) => {
    const num = Math.max(0, parseInt(rawVal, 10) || 0);
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: num } : r))
    );
  };

  // Totals
  const { t1, t2, t3, grandTotal } = useMemo(() => {
    let sum1 = 0;
    let sum2 = 0;
    let sum3 = 0;
    rows.forEach((r) => {
      sum1 += r.v1 || 0;
      sum2 += r.v2 || 0;
      sum3 += r.v3 || 0;
    });
    return {
      t1: sum1,
      t2: sum2,
      t3: sum3,
      grandTotal: sum1 + sum2 + sum3,
    };
  }, [rows]);

  // Generate clean HTML for print & Excel
  const generateCleanReportHTML = () => {
    const date1Formatted = formatDate(d1);
    const date2Formatted = formatDate(d2);
    const date3Formatted = formatDate(d3);

    let html = `
      <table border="1" style="border-collapse:collapse; width:100%; font-family:Arial, sans-serif; text-align:center; margin-top:15px;">
        <tr style="background:#f2f2f2; font-weight:bold;">
          <th style="padding:8px; border:1px solid #000; text-align:left;">Sewa Location</th>
          <th style="padding:8px; border:1px solid #000;">${escapeReportHtml(date1Formatted)}</th>
          <th style="padding:8px; border:1px solid #000;">${escapeReportHtml(date2Formatted)}</th>
          <th style="padding:8px; border:1px solid #000;">${escapeReportHtml(date3Formatted)}</th>
        </tr>
    `;

    rows.forEach((r) => {
      html += `
        <tr>
          <td style="padding:8px; border:1px solid #000; text-align:left;">${escapeReportHtml(r.department)}</td>
          <td style="padding:8px; border:1px solid #000;">${escapeReportHtml(r.v1)}</td>
          <td style="padding:8px; border:1px solid #000;">${escapeReportHtml(r.v2)}</td>
          <td style="padding:8px; border:1px solid #000;">${escapeReportHtml(r.v3)}</td>
        </tr>
      `;
    });

    html += `
        <tr style="font-weight:bold; background:#fafafa;">
          <td style="padding:8px; border:1px solid #000;"><b>Total</b></td>
          <td style="padding:8px; border:1px solid #000;"><b>${t1}</b></td>
          <td style="padding:8px; border:1px solid #000;"><b>${t2}</b></td>
          <td style="padding:8px; border:1px solid #000;"><b>${t3}</b></td>
        </tr>
        <tr>
          <td colspan="4" style="padding:8px; border:1px solid #000; font-weight:bold; text-align:left;">Grand Total: ${grandTotal}</td>
        </tr>
      </table>
    `;

    return html;
  };

  // Print function matching RegistrationReport.html
  const printReport = () => {
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${escapeReportHtml(title)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h2 { text-align: center; font-weight: bold; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #000; padding: 8px; text-align: center; }
          th { background: #f2f2f2; font-weight: bold; }
        </style>
      </head>
      <body>
        ${title ? "<h2>" + escapeReportHtml(title) + "</h2>" : ""}
        ${generateCleanReportHTML()}
      </body>
      </html>
    `;

    const win = window.open("", "_blank");
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => win.print(), 500);
    }
  };

  // Export Excel matching RegistrationReport.html
  const exportExcel = () => {
    downloadSpreadsheet("Dispensary_Report", generateCleanReportHTML(), title);
  };

  return (
    <ReportLayout>
      <style>{`
        @media print {
          .reg-print-hide {
            display: none !important;
          }
          body {
            padding: 0 !important;
            margin: 0 !important;
            background: #fff !important;
          }
          .reg-card {
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
          }
          .reg-table th, .reg-table td {
            border: 1px solid #000 !important;
            padding: 6px !important;
            font-size: 11px !important;
          }
          .reg-table input,
          .reg-table select,
          .table-searchable-trigger {
            border: none !important;
            background: transparent !important;
            box-shadow: none !important;
            text-align: left !important;
            -webkit-appearance: none !important;
            appearance: none !important;
          }
          .table-searchable-trigger svg {
            display: none !important;
          }
        }
      `}</style>

      <ReportToolbar
        reportName="Registration"
        title={title}
        notice={notice}
        description="Registration counts by Sewa location and date."
        ready={ready}
        onPrint={printReport}
        onExport={exportExcel}
        printLabel="Print"
        exportLabel="Export Excel"
      />

        {/* Full-Width Responsive Table */}
        <div className="w-full overflow-x-auto rounded-lg border border-border shadow-sm">
          <table className="reg-table w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-muted text-foreground border-b border-border">
                <th className="border border-slate-300 px-3 py-2.5 text-left font-bold w-[28%] min-w-[170px]">
                  Sewa Location
                </th>
                <th className="border border-slate-300 px-2 py-2 text-center font-bold w-[20%] min-w-[130px]">
                  <div className="flex items-center justify-center gap-1">
                    <Calendar className="size-3.5 text-blue-600 shrink-0" />
                    <input
                      type="date"
                      className="w-full max-w-[130px] rounded border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-800 shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 font-semibold text-center"
                      value={d1}
                      onChange={(e) => setD1(e.target.value)}
                    />
                  </div>
                </th>
                <th className="border border-slate-300 px-2 py-2 text-center font-bold w-[20%] min-w-[130px]">
                  <div className="flex items-center justify-center gap-1">
                    <Calendar className="size-3.5 text-blue-600 shrink-0" />
                    <input
                      type="date"
                      className="w-full max-w-[130px] rounded border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-800 shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 font-semibold text-center"
                      value={d2}
                      onChange={(e) => setD2(e.target.value)}
                    />
                  </div>
                </th>
                <th className="border border-slate-300 px-2 py-2 text-center font-bold w-[20%] min-w-[130px]">
                  <div className="flex items-center justify-center gap-1">
                    <Calendar className="size-3.5 text-blue-600 shrink-0" />
                    <input
                      type="date"
                      className="w-full max-w-[130px] rounded border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-800 shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 font-semibold text-center"
                      value={d3}
                      onChange={(e) => setD3(e.target.value)}
                    />
                  </div>
                </th>
                <th className="reg-print-hide border border-slate-300 px-3 py-2.5 text-center font-bold w-[12%] min-w-[90px]">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-blue-50/30 transition-colors"
                >
                  <td className="border border-slate-300 p-2">
                    <TableSearchableSelect
                      value={row.department}
                      options={sewaLocations}
                      onChange={(val) => updateDepartment(row.id, val)}
                      placeholder="Select Sewa Location"
                      searchPlaceholder="Search sewa location..."
                    />
                  </td>

                  <td className="border border-slate-300 p-1.5">
                    <input
                      type="number"
                      min="0"
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-center text-xs tabular-nums text-slate-800 shadow-2xs transition-all focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={row.v1 === 0 ? "" : row.v1}
                      placeholder="0"
                      onChange={(e) =>
                        updateVal(row.id, "v1", e.target.value)
                      }
                    />
                  </td>

                  <td className="border border-slate-300 p-1.5">
                    <input
                      type="number"
                      min="0"
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-center text-xs tabular-nums text-slate-800 shadow-2xs transition-all focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={row.v2 === 0 ? "" : row.v2}
                      placeholder="0"
                      onChange={(e) =>
                        updateVal(row.id, "v2", e.target.value)
                      }
                    />
                  </td>

                  <td className="border border-slate-300 p-1.5">
                    <input
                      type="number"
                      min="0"
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-center text-xs tabular-nums text-slate-800 shadow-2xs transition-all focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={row.v3 === 0 ? "" : row.v3}
                      placeholder="0"
                      onChange={(e) =>
                        updateVal(row.id, "v3", e.target.value)
                      }
                    />
                  </td>

                  <td className="reg-print-hide border border-slate-300 p-2 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        className="inline-flex items-center justify-center rounded-md bg-primary/10 hover:bg-primary/20 text-primary p-1.5 transition-all active:scale-95 cursor-pointer"
                        onClick={addRow}
                        title="Add new row"
                      >
                        <Plus className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        className="inline-flex items-center justify-center rounded-md bg-destructive/10 hover:bg-destructive/20 text-destructive p-1.5 transition-all active:scale-95 cursor-pointer"
                        onClick={() => deleteRow(row.id)}
                        title="Delete this row"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>

            <tfoot>
              {/* Totals Row */}
              <tr className="bg-slate-100 text-slate-900 font-bold border-t-2 border-slate-400">
                <td className="border border-slate-300 px-3 py-2 text-left font-bold">
                  Total
                </td>
                <td className="border border-slate-300 px-2 py-2 text-center tabular-nums font-extrabold">
                  {t1.toLocaleString()}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-center tabular-nums font-extrabold">
                  {t2.toLocaleString()}
                </td>
                <td className="border border-slate-300 px-2 py-2 text-center tabular-nums font-extrabold">
                  {t3.toLocaleString()}
                </td>
                <td className="reg-print-hide border border-slate-300" />
              </tr>

              {/* Grand Total Row */}
              <tr className="bg-blue-50/80 border-t border-blue-200">
                <td
                  colSpan={5}
                  className="border border-slate-300 text-left font-bold px-4 py-2.5 text-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider text-slate-600 font-bold">
                      Grand Total
                    </span>
                    <span className="text-base sm:text-lg font-extrabold text-blue-700 tabular-nums">
                      {grandTotal.toLocaleString()}
                    </span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
    </ReportLayout>
  );
}
