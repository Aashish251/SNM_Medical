import type { Table } from "@tanstack/react-table";
import { Printer, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@admin/components/ui/button";
import {
  escapeReportHtml,
  exportHtmlToExcel,
  printHtmlDocument,
} from "@admin/features/reports-common/reportExportUtils";
import type { DutyChartEntry } from "../services/dutyChartApi";
import { dutyChartPrintDocument } from "../dutyChartPrint";

interface DutyChartExportActionsProps {
  table: Table<DutyChartEntry>;
}

export function DutyChartExportActions({
  table,
}: DutyChartExportActionsProps) {
  const getSelectedOrFilteredItems = () => {
    const selected = table.getFilteredSelectedRowModel().rows;
    const rows = selected.length ? selected : table.getFilteredRowModel().rows;
    return rows.map((row) => row.original);
  };

  const handlePrint = () => {
    const items = getSelectedOrFilteredItems();
    if (!items.length) {
      toast.error("No duties available to print");
      return;
    }

    printHtmlDocument(dutyChartPrintDocument(items));
  };

  const handleExportExcel = () => {
    const items = getSelectedOrFilteredItems();
    if (!items.length) {
      toast.error("No duties available to export");
      return;
    }

    const tableRows = items
      .map(
        (item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${escapeReportHtml(item.name || "")}</td>
        <td>${escapeReportHtml(item.department || "")}</td>
        <td>${escapeReportHtml(item.sewaLocation)}</td>
        <td>${escapeReportHtml(item.date || "")}</td>
        <td>${escapeReportHtml(item.shift || "")}</td>
        <td>${escapeReportHtml(item.contact || "")}</td>
        <td>${escapeReportHtml(item.status || "assigned")}</td>
      </tr>`
      )
      .join("");

    const content = `
      <table>
        <thead>
          <tr>
            <th>Sr. No.</th>
            <th>Staff Name</th>
            <th>Department</th>
            <th>Seva Location</th>
            <th>Date</th>
            <th>Shift</th>
            <th>Contact Number</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>
    `;

    const dateStr = new Date().toISOString().slice(0, 10);
    toast.promise(exportHtmlToExcel(`Duty_Chart_${dateStr}.xlsx`, "DUTY CHART LIST", content), {
      loading: "Preparing duty chart…",
      success: "Duty chart exported to Excel successfully",
      error: "Could not export the duty chart. Please try again.",
    });
  };

  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handlePrint}
        className="h-8 gap-1.5 text-xs font-medium"
        title="Print duty chart list"
      >
        <Printer className="h-3.5 w-3.5" />
        <span>Print</span>
      </Button>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleExportExcel}
        className="h-8 gap-1.5 text-xs font-medium"
        title="Export duty chart list to Excel"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Export to Excel</span>
      </Button>
    </div>
  );
}
