import { escapeReportHtml } from "../reports-common/reportExportUtils";
import type { DutyChartEntry } from "./services/dutyChartApi";

function chartTable(entries: DutyChartEntry[]) {
  const { title, department, date } = entries[0];
  const day = date.replace(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/, "$3/$2/$1");
  const rows = entries.map((entry, index) => `<tr>
    <td>${index + 1}</td><td>${escapeReportHtml(entry.name)}</td>
    <td>${escapeReportHtml(entry.contact)}</td><td>${escapeReportHtml(entry.sewaLocation)}</td>
    <td>${escapeReportHtml(entry.shift)}</td>
    <td class="status">${escapeReportHtml(entry.status || "assigned")}</td>
  </tr>`).join("");
  return `<table>
    <colgroup><col style="width:7%"><col style="width:21%"><col style="width:17%"><col style="width:19%"><col style="width:24%"><col style="width:12%"></colgroup>
    <thead>
      <tr><th colspan="6" class="event">${escapeReportHtml(title)}</th></tr>
      <tr><th colspan="6" class="chart">${escapeReportHtml(department)} DUTY CHART ON ${escapeReportHtml(day)}</th></tr>
      <tr><th>Sr No.</th><th>Staff Name</th><th>Contact Number</th><th>Seva Location</th><th>Shift</th><th>Status</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

export function dutyChartPrintDocument(entries: DutyChartEntry[]) {
  const charts = new Map<number, DutyChartEntry[]>();
  for (const entry of entries) {
    const group = charts.get(entry.chartId);
    if (group) group.push(entry);
    else charts.set(entry.chartId, [entry]);
  }
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Duty Chart</title>
    <style>
      @page { margin: 12mm }
      body { margin: 0; color: #000; font: 11pt "Times New Roman", serif }
      table { width: 100%; border-collapse: collapse; table-layout: fixed }
      table + table { break-before: page }
      th, td { border: 1px solid #555; padding: 2px 5px; text-align: center; overflow-wrap: anywhere }
      thead { display: table-header-group }
      tr { break-inside: avoid }
      .event, .chart { text-transform: uppercase; font-size: 13pt }
      .event { font-family: Arial, sans-serif }
      td:nth-child(2), td:nth-child(4), td:nth-child(5) { text-align: left }
      .status { text-transform: capitalize }
    </style></head><body>${Array.from(charts.values(), chartTable).join("")}</body></html>`;
}
