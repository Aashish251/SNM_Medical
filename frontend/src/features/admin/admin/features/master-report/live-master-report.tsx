import { useReportDefault } from "../reports-common/useReportDefault";
import { useSamagamReportTitle } from "../reports-common/useSamagamReportTitle";
import { ReportLayout, ReportToolbar } from "../reports-common/ReportLayout";
import { escapeReportHtml } from "../reports-common/reportExportUtils";
import { downloadSpreadsheet } from "../reports-common/spreadsheet";
import { useState, useMemo, useEffect } from "react";
import {
  Plus,
  Calendar,
  MapPin,
} from "lucide-react";
import {
  useGetReportMetadataQuery,
} from "../../services/reportsApi";
import { useGetMasterRecordsQuery } from "../master/services/masterDataApi";
import { TableSearchableSelect } from "../reports-common/TableSearchableSelect";
import { Button } from "@admin/components/ui/button";

function fmtDisplay(k: string) {
  if (!k) return "";
  const parts = k.split("-");
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${+d}/${+m}/${y}`;
  }
  return k;
}

const LS_KEY_MASTER = "report_master";

interface StoredMaster {
  createdAt: number;
  data: {
    data: Record<string, Record<string, { opd: number; ipd: number }>>;
    activeDates: string[];
    dateRows: Record<string, string[]>;
    activeDepts: string[];
    deptCardDates: Record<string, string[]>;
  };
}

const getStoredMaster = (): StoredMaster | null => {
  try {
    const raw = sessionStorage.getItem(LS_KEY_MASTER);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.createdAt || !parsed?.data) {
      sessionStorage.removeItem(LS_KEY_MASTER);
      return null;
    }
    // Auto-delete if older than 24 hours
    if (Date.now() - parsed.createdAt >= 24 * 60 * 60 * 1000) {
      sessionStorage.removeItem(LS_KEY_MASTER);
      return null;
    }
    return parsed;
  } catch {
    sessionStorage.removeItem(LS_KEY_MASTER);
    return null;
  }
};

const EMPTY_DATES: string[] = [];
const removePrintSheet = () => document.getElementById("master-print-sheet")?.remove();

export function LiveMasterReport() {
  const { title, reportReady, notice } = useSamagamReportTitle();
  const { data: masterLocations } = useGetMasterRecordsQuery({
    module: "sewalocation",
    search: "",
  });
  const { data: metaResponse } = useGetReportMetadataQuery();

  // Dynamic Locations loaded directly from the database table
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
  const storedMaster = useMemo(() => getStoredMaster(), []);

  // Single source of truth for (dateKey, location) -> { opd, ipd }
  const [data, setData] = useState<
    Record<string, Record<string, { opd: number; ipd: number }>>
  >(() => storedMaster?.data?.data || {});

  // Active dates
  const suggestedDates = useMemo(() => metaResponse?.data?.availableDates?.slice(0, 3).map((entry) => entry.date), [metaResponse]);
  const [chosenDates, setChosenDates] = useReportDefault(storedMaster?.data?.activeDates, suggestedDates);
  const activeDates = chosenDates ?? EMPTY_DATES;

  // dateRows[dateKey] = [ dept1, dept2, ... ]
  const [dateRows, setDateRows] = useState<Record<string, string[]>>(
    () => storedMaster?.data?.dateRows || {}
  );

  // Active locations shown in location-wise section
  const [activeDepts, setActiveDepts] = useState<string[]>(
    () => storedMaster?.data?.activeDepts || []
  );

  // deptCardDates[dept] = [ date1, date2, ... ]
  const [deptCardDates, setDeptCardDates] = useState<Record<string, string[]>>(
    () => storedMaster?.data?.deptCardDates || {}
  );

  // Auto-save to localStorage on every change (inputs only, not totals)
  useEffect(() => {
    try {
      const existingRaw = sessionStorage.getItem(LS_KEY_MASTER);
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
        LS_KEY_MASTER,
        JSON.stringify({
          createdAt,
          data: { data, activeDates: chosenDates, dateRows, activeDepts, deptCardDates },
        })
      );
    } catch (e) {
      console.error("Failed to save master report to localStorage", e);
    }
  }, [data, chosenDates, dateRows, activeDepts, deptCardDates]);

  // Auto-delete saved data after 24 hours (checked once a minute)
  useEffect(() => {
    const checkExpiry = () => {
      const raw = sessionStorage.getItem(LS_KEY_MASTER);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.createdAt && Date.now() - parsed.createdAt >= 24 * 60 * 60 * 1000) {
            sessionStorage.removeItem(LS_KEY_MASTER);
          }
        } catch {
          sessionStorage.removeItem(LS_KEY_MASTER);
        }
      }
    };
    const timer = setInterval(checkExpiry, 60000);
    return () => clearInterval(timer);
  }, []);

  // Sync with dynamic database locations once loaded
  useEffect(() => {
    if (sewaLocations.length > 0) {
      setActiveDepts((prev) => (prev.length === 0 ? sewaLocations : prev));
      setDateRows((prev) => {
        const next = { ...prev };
        activeDates.forEach((dk) => {
          if (!next[dk] || next[dk].length === 0) {
            next[dk] = [...sewaLocations];
          }
        });
        return next;
      });
    }
  }, [sewaLocations, activeDates]);

  useEffect(() => {
    if (!activeDates.length) return;
    setDeptCardDates(prev => {
      const missing = activeDepts.filter(location => !prev[location]?.length);
      if (!missing.length) return prev;
      const next = { ...prev };
      for (const location of missing) next[location] = [...activeDates];
      return next;
    });
  }, [activeDepts, activeDates]);

  const [newDateInput, setNewDateInput] = useState("");
  const [newDeptInput, setNewDeptInput] = useState("");

  const getVal = (dateKey: string, dept: string, field: "opd" | "ipd") => {
    const count = Number(data[dateKey]?.[dept]?.[field] ?? 0);
    return Number.isFinite(count) ? count : 0;
  };

  const setCellVal = (
    dateKey: string,
    dept: string,
    field: "opd" | "ipd",
    val: number
  ) => {
    setData((prev) => {
      const prevDate = prev[dateKey] || {};
      const prevDept = prevDate[dept] || { opd: 0, ipd: 0 };
      return {
        ...prev,
        [dateKey]: {
          ...prevDate,
          [dept]: {
            ...prevDept,
            [field]: isNaN(val) ? 0 : val,
          },
        },
      };
    });
  };

  // ── Date-wise actions ──
  const addDate = () => {
    if (!newDateInput) {
      alert("Please select a date first.");
      return;
    }
    if (activeDates.includes(newDateInput)) {
      alert("This date is already added.");
      return;
    }
    const nextDates = [...activeDates, newDateInput].sort();
    setChosenDates(nextDates);
    setDateRows((prev) => ({
      ...prev,
      [newDateInput]: prev[newDateInput] || [...sewaLocations],
    }));
    setDeptCardDates((prev) => {
      const updated: Record<string, string[]> = {};
      Object.keys(prev).forEach((dept) => {
        if (!prev[dept].includes(newDateInput)) {
          updated[dept] = [...prev[dept], newDateInput].sort();
        } else {
          updated[dept] = prev[dept];
        }
      });
      return updated;
    });
    setNewDateInput("");
  };

  const removeDate = (dateKey: string) => {
    setChosenDates(activeDates.filter((d) => d !== dateKey));
    setDeptCardDates((prev) => {
      const updated: Record<string, string[]> = {};
      Object.keys(prev).forEach((dept) => {
        updated[dept] = prev[dept].filter((d) => d !== dateKey);
      });
      return updated;
    });
  };

  const changeDate = (idx: number, newVal: string) => {
    if (!newVal || newVal === activeDates[idx]) return;
    const old = activeDates[idx];
    if (activeDates.includes(newVal) && old !== newVal) {
      alert("Date already in report.");
      return;
    }
    const nextDates = [...activeDates];
    nextDates[idx] = newVal;
    setChosenDates(nextDates.sort());
    setDateRows((prev) => {
      const next = { ...prev };
      next[newVal] = next[old] || [...sewaLocations];
      delete next[old];
      return next;
    });
    setData((prev) => {
      const next = { ...prev };
      if (next[old]) {
        next[newVal] = next[old];
        delete next[old];
      }
      return next;
    });
    setDeptCardDates((prev) => {
      const updated: Record<string, string[]> = {};
      Object.keys(prev).forEach((dept) => {
        updated[dept] = prev[dept].map((d) => (d === old ? newVal : d)).sort();
      });
      return updated;
    });
  };

  const addLocationRowToDate = (dateKey: string) => {
    const current = dateRows[dateKey] || [];
    const next = sewaLocations.find((d) => !current.includes(d));
    if (!next) {
      alert("All locations have already been added for this date.");
      return;
    }
    setDateRows((prev) => ({
      ...prev,
      [dateKey]: [...(prev[dateKey] || []), next],
    }));
  };

  const removeLocationRowFromDate = (dateKey: string, rowIdx: number) => {
    if ((dateRows[dateKey] || []).length <= 1) {
      alert("At least one row is required.");
      return;
    }
    setDateRows((prev) => {
      const updated = [...(prev[dateKey] || [])];
      updated.splice(rowIdx, 1);
      return { ...prev, [dateKey]: updated };
    });
  };

  const changeDateRowLocation = (
    dateKey: string,
    rowIdx: number,
    newDept: string
  ) => {
    if (!newDept) return;
    const current = dateRows[dateKey] || [];
    if (current.some((loc, i) => i !== rowIdx && loc === newDept)) {
      alert(`Location "${newDept}" is already added for this date.`);
      return;
    }
    setDateRows((prev) => {
      const updated = [...(prev[dateKey] || [])];
      updated[rowIdx] = newDept;
      return { ...prev, [dateKey]: updated };
    });
  };

  // ── Location-wise actions ──
  const addDeptCard = () => {
    if (!newDeptInput) {
      alert("Please select a location first.");
      return;
    }
    if (activeDepts.includes(newDeptInput)) {
      alert("This location is already shown.");
      return;
    }
    setActiveDepts((prev) => [...prev, newDeptInput]);
    setDeptCardDates((prev) => ({
      ...prev,
      [newDeptInput]: [...activeDates],
    }));
    setNewDeptInput("");
  };

  const removeDeptCard = (dept: string) => {
    if (activeDepts.length <= 1) {
      alert("At least one location is required.");
      return;
    }
    setActiveDepts((prev) => prev.filter((d) => d !== dept));
  };

  const changeDeptCardLocation = (ci: number, newDept: string) => {
    if (!newDept) return;
    const oldDept = activeDepts[ci];
    if (activeDepts.some((d, i) => i !== ci && d === newDept)) {
      alert(`Location "${newDept}" is already shown.`);
      return;
    }
    setActiveDepts((prev) => {
      const next = [...prev];
      next[ci] = newDept;
      return next;
    });
    setDeptCardDates((prev) => {
      const next = { ...prev };
      next[newDept] = next[oldDept] || [...activeDates];
      delete next[oldDept];
      return next;
    });
  };

  const addDateRowToDeptCard = (dept: string) => {
    const current = deptCardDates[dept] || [];
    const next = activeDates.find((d) => !current.includes(d));
    if (!next) {
      alert("All dates have already been added for this location.");
      return;
    }
    setDeptCardDates((prev) => ({
      ...prev,
      [dept]: [...(prev[dept] || []), next].sort(),
    }));
  };

  const removeDateRowFromDeptCard = (dept: string, di: number) => {
    if ((deptCardDates[dept] || []).length <= 1) {
      alert("At least one date row is required.");
      return;
    }
    setDeptCardDates((prev) => {
      const updated = [...(prev[dept] || [])];
      updated.splice(di, 1);
      return { ...prev, [dept]: updated };
    });
  };

  const changeDeptCardDateVal = (
    dept: string,
    di: number,
    newDate: string
  ) => {
    if (!newDate) return;
    const current = deptCardDates[dept] || [];
    if (current.some((d, i) => i !== di && d === newDate)) {
      alert(`Date "${newDate}" is already added for this location.`);
      return;
    }
    setDeptCardDates((prev) => {
      const updated = [...(prev[dept] || [])];
      updated[di] = newDate;
      return { ...prev, [dept]: updated };
    });
  };

  // ── Excel Export matching MasterReport.html ──
  function reportTables() {
    function summaryTable(heading: string, column: string, rows: { label: string; opd: number; ipd: number }[]) {
      let totalOpd = 0;
      let totalIpd = 0;
      const body = rows.map(({ label, opd, ipd }) => {
        totalOpd += opd;
        totalIpd += ipd;
        return `<tr><td>${escapeReportHtml(label)}</td><td>${opd}</td><td>${ipd}</td><td>${opd + ipd}</td></tr>`;
      }).join("");
      return `<table><colgroup><col style="width:40%"><col><col><col></colgroup><thead><tr><th colspan="4">${escapeReportHtml(heading)}</th></tr>
        <tr><th>${column}</th><th>OPD</th><th>IPD</th><th>Total</th></tr></thead>
        <tbody>${body}<tr class="total"><th>Total</th><td>${totalOpd}</td><td>${totalIpd}</td><td>${totalOpd + totalIpd}</td></tr></tbody></table>`;
    }

    const byDate = activeDates.map(date => summaryTable(fmtDisplay(date), "Location",
      (dateRows[date] ?? []).map(location => ({ label: location, opd: getVal(date, location, "opd"), ipd: getVal(date, location, "ipd") }))));
    const byLocation = activeDepts.map(location => summaryTable(location, "Date",
      (deptCardDates[location]?.length ? deptCardDates[location] : activeDates).map(date => ({
        label: fmtDisplay(date), opd: getVal(date, location, "opd"), ipd: getVal(date, location, "ipd"),
      }))));
    return [{ heading: "Date-wise Summary", tables: byDate }, { heading: "Location-wise Summary", tables: byLocation }].map(({ heading, tables }) =>
      `<section><h2>${heading}</h2><div class="tables">${tables.join("") || "<p>No rows selected.</p>"}</div></section>`
    ).join("");
  }

  const exportToExcel = () => downloadSpreadsheet("Master_Report", reportTables(), title);
  useEffect(() => {
    let previousTitle: string | undefined;
    function finish() {
      removePrintSheet();
      if (previousTitle !== undefined) {
        document.title = previousTitle;
        previousTitle = undefined;
      }
    }
    function prepare() {
      previousTitle ??= document.title;
      document.title = "Master Report";
      removePrintSheet();
      const sheet = document.createElement("article");
      sheet.id = "master-print-sheet";
      if (title) {
        const heading = document.createElement("h1");
        heading.textContent = title;
        sheet.appendChild(heading);
      }
      // reportTables escapes labels and emits only numeric counts.
      const tables = new DOMParser().parseFromString(reportTables(), "text/html").body;
      sheet.append(...Array.from(tables.children));
      document.body.appendChild(sheet);
    }
    window.addEventListener("beforeprint", prepare);
    window.addEventListener("afterprint", finish);
    return () => {
      window.removeEventListener("beforeprint", prepare);
      window.removeEventListener("afterprint", finish);
      finish();
    };
  });

  return (
    <ReportLayout>
      <style>{`
            /* Leave no page margin for browser headers and footers. Inset the report itself. */
            @page { size: A4 landscape; margin: 0 }
            @media screen { #master-print-sheet { display: none } }
            @media print {
              body:has(> #master-print-sheet) > :not(#master-print-sheet) { display: none !important }
              body { display: block !important; margin: 0 !important; padding: 0 !important }
              #master-print-sheet {
                display: block !important; box-sizing: border-box; padding: 10mm;
                -webkit-box-decoration-break: clone; box-decoration-break: clone;
                font: 10pt Arial, sans-serif; color: #182534; print-color-adjust: exact
              }
              #master-print-sheet h1 { margin: 0 0 4mm; text-align: center; font-size: 16pt; font-weight: bold; overflow-wrap: anywhere }
              #master-print-sheet h2 { margin: 3mm 0 2mm; font-size: 11pt; font-weight: bold; break-after: avoid }
              #master-print-sheet .tables { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); align-items: start; gap: 3mm }
              #master-print-sheet section:last-child .tables { grid-template-columns: repeat(4,minmax(0,1fr)) }
              #master-print-sheet table { width: 100%; border-collapse: collapse; table-layout: fixed; break-inside: avoid }
              #master-print-sheet :is(th,td) { border: 0.25mm solid #9da9b4; padding: 0.65mm 1mm; line-height: 1.18; text-align: right; overflow-wrap: anywhere }
              #master-print-sheet tr { break-inside: avoid }
              #master-print-sheet :is(th,td):first-child { text-align: left }
              #master-print-sheet thead tr:first-child th { text-align: center; background: #dce6ef }
              #master-print-sheet .total { font-weight: bold; background: #eef2f5 }
            }
          `}</style>

      {/* Main Full-Width Wrapper */}
      <div className="w-full space-y-4">
        <ReportToolbar
          reportName="Master"
          title={title}
          notice={notice}
          description="Consolidated OPD and IPD footfall across dispensary centres and dates."
          ready={reportReady}
          onPrint={() => window.print()}
          onExport={exportToExcel}
        />

        {/* ── Date-wise Control Bar ── */}
        <div className="master-date-bar flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/50 p-3 sm:p-3.5 shadow-sm">
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-muted-foreground whitespace-nowrap flex items-center gap-1">
              <Calendar className="size-3.5 text-primary" />
              Select Date:
            </label>
            <input
              type="date"
              className="rounded-md border border-border bg-background px-2.5 py-1 text-xs text-foreground shadow-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer font-medium"
              value={newDateInput}
              onChange={(e) => setNewDateInput(e.target.value)}
            />
            <Button
              type="button"
              size="sm"
              className="h-7 gap-1 text-xs"
              onClick={addDate}
            >
              <Plus className="size-3" />
              Add Date
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t sm:border-t-0 sm:border-l border-border pt-2 sm:pt-0 sm:pl-3 flex-1">
            <span className="text-xs font-semibold text-muted-foreground">
              Active dates:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {activeDates.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary shadow-sm"
                >
                  {fmtDisplay(d)}
                  <button
                    type="button"
                    className="ml-1 text-rose-500 hover:text-rose-700 rounded-full size-3.5 flex items-center justify-center text-[10px] transition-colors"
                    onClick={() => removeDate(d)}
                    title="Remove date"
                  >
                    &#x2715;
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* ── Date-wise Summary ── */}
        <div className="space-y-2">
          <div className="master-section-title text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Calendar className="size-4 text-primary" />
            Date-wise Summary
          </div>

          <div className="master-grid-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] gap-3.5">
            {activeDates.map((dateKey, di) => {
              const rows = dateRows[dateKey] || [];
              let grandOpd = 0;
              let grandIpd = 0;

              return (
                <div
                  key={dateKey}
                  className="master-table-card min-w-0 rounded-xl border border-slate-300/80 bg-white shadow-2xs overflow-hidden transition-all hover:shadow-sm"
                >
                  {/* Beige Date Header */}
                  <div className="date-header bg-[#e8d8b8] border-b border-[#dacab0] px-3 py-1.5 flex items-center justify-center">
                    <input
                      type="date"
                      className="rounded border border-[#c4b396] bg-white/80 px-2 py-0.5 text-xs font-bold text-[#443825] shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-700"
                      value={dateKey}
                      onChange={(e) => changeDate(di, e.target.value)}
                    />
                  </div>

                  <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <th className="px-2 py-1.5 text-left">Location</th>
                        <th className="px-2 py-1.5 text-center">OPD</th>
                        <th className="px-2 py-1.5 text-center">IPD</th>
                        <th className="px-2 py-1.5 text-center">Total</th>
                        <th className="master-action-col w-5 px-1" />
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {rows.map((dept, ri) => {
                        const opd = getVal(dateKey, dept, "opd");
                        const ipd = getVal(dateKey, dept, "ipd");
                        const total = opd + ipd;
                        grandOpd += opd;
                        grandIpd += ipd;

                        return (
                          <tr
                            key={ri}
                            className="hover:bg-slate-50 transition-colors"
                          >
                            <td className="p-1">
                              <TableSearchableSelect
                                value={dept}
                                options={sewaLocations}
                                onChange={(val) =>
                                  changeDateRowLocation(dateKey, ri, val)
                                }
                                placeholder="Select Location"
                                searchPlaceholder="Search location..."
                              />
                            </td>

                            <td className="p-1 text-center">
                              <input
                                type="number"
                                min="0"
                                className="master-num-input w-full max-w-[55px] rounded border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white bg-transparent px-1 py-0.5 text-center text-xs tabular-nums text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                value={opd}
                                onChange={(e) =>
                                  setCellVal(
                                    dateKey,
                                    dept,
                                    "opd",
                                    parseInt(e.target.value, 10) || 0
                                  )
                                }
                              />
                            </td>

                            <td className="p-1 text-center">
                              <input
                                type="number"
                                min="0"
                                className="master-num-input w-full max-w-[55px] rounded border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white bg-transparent px-1 py-0.5 text-center text-xs tabular-nums text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                value={ipd}
                                onChange={(e) =>
                                  setCellVal(
                                    dateKey,
                                    dept,
                                    "ipd",
                                    parseInt(e.target.value, 10) || 0
                                  )
                                }
                              />
                            </td>

                            <td
                              className={`p-1 text-center font-bold tabular-nums ${
                                total === 0 ? "text-rose-600" : "text-blue-900"
                              }`}
                            >
                              {total}
                            </td>

                            <td className="master-action-col p-1 text-center">
                              <button
                                type="button"
                                className="text-rose-500 hover:text-rose-700 p-0.5 rounded transition-colors text-xs font-bold"
                                onClick={() =>
                                  removeLocationRowFromDate(dateKey, ri)
                                }
                                title="Remove row"
                              >
                                &#x2715;
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>

                    <tfoot>
                      <tr className="total-row bg-[#eef4fb] text-[#1a3a5c] font-bold border-t border-slate-200">
                        <td className="px-2 py-1 text-left">Total</td>
                        <td
                          className={`px-2 py-1 text-center tabular-nums ${
                            grandOpd === 0 ? "text-rose-600" : ""
                          }`}
                        >
                          {grandOpd}
                        </td>
                        <td
                          className={`px-2 py-1 text-center tabular-nums ${
                            grandIpd === 0 ? "text-rose-600" : ""
                          }`}
                        >
                          {grandIpd}
                        </td>
                        <td className="px-2 py-1 text-center tabular-nums font-extrabold text-[#1a3a5c]">
                          {grandOpd + grandIpd}
                        </td>
                        <td className="master-action-col" />
                      </tr>
                    </tfoot>
                  </table>
                  </div>

                  {(() => {
                    const isAllLocationsAdded =
                      sewaLocations.length > 0 &&
                      (dateRows[dateKey] || []).length >= sewaLocations.length;
                    return (
                      <button
                        type="button"
                        disabled={isAllLocationsAdded}
                        className="w-full py-1.5 bg-slate-50/70 hover:bg-blue-50/60 disabled:opacity-40 disabled:cursor-not-allowed border-t border-dashed border-slate-200 text-blue-700 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        onClick={() => addLocationRowToDate(dateKey)}
                        title={
                          isAllLocationsAdded
                            ? "All locations already added for this date"
                            : "Add new location row"
                        }
                      >
                        <Plus className="size-3" /> Add Location Row
                      </button>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Location-wise Control Bar ── */}
        <div className="master-dept-ctrl-bar flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/50 p-3 sm:p-3.5 shadow-sm">
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-muted-foreground whitespace-nowrap flex items-center gap-1">
              <MapPin className="size-3.5 text-primary" />
              Select Location:
            </label>
            <select
              className="max-w-full rounded-lg border border-[#8aabcc] bg-white px-2.5 py-1 text-xs text-slate-800 shadow-2xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer font-medium"
              value={newDeptInput}
              onChange={(e) => setNewDeptInput(e.target.value)}
            >
              <option value="">-- Select --</option>
              {sewaLocations.filter((d) => !activeDepts.includes(d)).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-lg bg-[#1a6aab] hover:bg-[#155090] text-white px-3 py-1 text-xs font-semibold shadow-2xs transition-all active:scale-95"
              onClick={addDeptCard}
            >
              <Plus className="size-3" />
              Add Location
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t sm:border-t-0 sm:border-l border-border pt-2 sm:pt-0 sm:pl-3 flex-1">
            <span className="text-xs font-semibold text-muted-foreground">
              Active Location:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {activeDepts.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary shadow-sm"
                >
                  {d}
                  <button
                    type="button"
                    className="ml-1 text-rose-500 hover:text-rose-700 rounded-full size-3.5 flex items-center justify-center text-[10px] transition-colors"
                    onClick={() => removeDeptCard(d)}
                    title="Remove location"
                  >
                    &#x2715;
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* ── Location-wise Summary ── */}
        <div className="space-y-2">
          <div className="master-section-title text-sm font-semibold text-foreground flex items-center gap-1.5">
            <MapPin className="size-4 text-primary" />
            Location-wise Summary
          </div>

          <div className="master-grid-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] gap-3.5">
            {activeDepts.map((dept, ci) => {
              const dates = deptCardDates[dept] || activeDates;
              let grandOpd = 0;
              let grandIpd = 0;

              return (
                <div
                  key={dept}
                  className="master-table-card min-w-0 rounded-xl border border-slate-300/80 bg-white shadow-2xs overflow-hidden transition-all hover:shadow-sm"
                >
                  {/* Blue Location Header */}
                  <div className="dept-header bg-[#b0cce0] border-b border-[#9ec0d8] px-3 py-1.5 flex items-center justify-center">
                    <TableSearchableSelect
                      value={dept}
                      options={sewaLocations}
                      onChange={(val) => changeDeptCardLocation(ci, val)}
                      placeholder="Select Location"
                      searchPlaceholder="Search location..."
                      className="bg-white/85 border-[#8aabcc] text-[#1a3a5c] font-bold"
                    />
                  </div>

                  <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                        <th className="px-2 py-1.5 text-left">Date</th>
                        <th className="px-2 py-1.5 text-center">OPD</th>
                        <th className="px-2 py-1.5 text-center">IPD</th>
                        <th className="px-2 py-1.5 text-center">Total</th>
                        <th className="master-action-col w-5 px-1" />
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {dates.map((dateKey, di) => {
                        const opd = getVal(dateKey, dept, "opd");
                        const ipd = getVal(dateKey, dept, "ipd");
                        const total = opd + ipd;
                        grandOpd += opd;
                        grandIpd += ipd;

                        return (
                          <tr
                            key={di}
                            className="hover:bg-slate-50 transition-colors"
                          >
                            <td className="p-1">
                              <input
                                type="date"
                                className="master-date-cell rounded border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white bg-transparent px-1 py-0.5 text-xs text-slate-800 cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                                value={dateKey}
                                onChange={(e) =>
                                  changeDeptCardDateVal(
                                    dept,
                                    di,
                                    e.target.value
                                  )
                                }
                              />
                            </td>

                            <td className="p-1 text-center">
                              <input
                                type="number"
                                min="0"
                                className="master-num-input w-full max-w-[55px] rounded border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white bg-transparent px-1 py-0.5 text-center text-xs tabular-nums text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                value={opd}
                                onChange={(e) =>
                                  setCellVal(
                                    dateKey,
                                    dept,
                                    "opd",
                                    parseInt(e.target.value, 10) || 0
                                  )
                                }
                              />
                            </td>

                            <td className="p-1 text-center">
                              <input
                                type="number"
                                min="0"
                                className="master-num-input w-full max-w-[55px] rounded border border-transparent hover:border-slate-300 focus:border-blue-500 focus:bg-white bg-transparent px-1 py-0.5 text-center text-xs tabular-nums text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                value={ipd}
                                onChange={(e) =>
                                  setCellVal(
                                    dateKey,
                                    dept,
                                    "ipd",
                                    parseInt(e.target.value, 10) || 0
                                  )
                                }
                              />
                            </td>

                            <td
                              className={`p-1 text-center font-bold tabular-nums ${
                                total === 0 ? "text-rose-600" : "text-blue-900"
                              }`}
                            >
                              {total}
                            </td>

                            <td className="master-action-col p-1 text-center">
                              <button
                                type="button"
                                className="text-rose-500 hover:text-rose-700 p-0.5 rounded transition-colors text-xs font-bold"
                                onClick={() =>
                                  removeDateRowFromDeptCard(dept, di)
                                }
                                title="Remove row"
                              >
                                &#x2715;
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>

                    <tfoot>
                      <tr className="total-row bg-[#eef4fb] text-[#1a3a5c] font-bold border-t border-slate-200">
                        <td className="px-2 py-1 text-left">Total</td>
                        <td
                          className={`px-2 py-1 text-center tabular-nums ${
                            grandOpd === 0 ? "text-rose-600" : ""
                          }`}
                        >
                          {grandOpd}
                        </td>
                        <td
                          className={`px-2 py-1 text-center tabular-nums ${
                            grandIpd === 0 ? "text-rose-600" : ""
                          }`}
                        >
                          {grandIpd}
                        </td>
                        <td className="px-2 py-1 text-center tabular-nums font-extrabold text-[#1a3a5c]">
                          {grandOpd + grandIpd}
                        </td>
                        <td className="master-action-col" />
                      </tr>
                    </tfoot>
                  </table>
                  </div>

                  {(() => {
                    const isAllDatesAdded =
                      activeDates.length > 0 &&
                      (deptCardDates[dept] || []).length >= activeDates.length;
                    return (
                      <button
                        type="button"
                        disabled={isAllDatesAdded}
                        className="w-full py-1.5 bg-slate-50/70 hover:bg-blue-50/60 disabled:opacity-40 disabled:cursor-not-allowed border-t border-dashed border-slate-200 text-blue-700 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        onClick={() => addDateRowToDeptCard(dept)}
                        title={
                          isAllDatesAdded
                            ? "All dates already added for this location"
                            : "Add new date row"
                        }
                      >
                        <Plus className="size-3" /> Add Date Row
                      </button>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </ReportLayout>
  );
}
