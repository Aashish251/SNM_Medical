import { useState, type ReactNode } from "react";
import { FileSpreadsheet, Printer } from "lucide-react";
import { useMatch } from "react-router-dom";
import { ROUTE_ADMIN_BASE } from "@app/router/routePaths";
import { Header } from "@admin/components/layout/header";
import { Main } from "@admin/components/layout/main";
import { ProfileDropdown } from "@admin/components/profile-dropdown";
import { Search } from "@admin/components/search";
import { ThemeSwitch } from "@admin/components/theme-switch";
import { Button } from "@admin/components/ui/button";
import { cn } from "@admin/lib/utils";

type ToolbarProps = {
  reportName: string;
  title: string;
  notice: string;
  description: string;
  ready: boolean;
  onPrint: () => void;
  onExport: () => Promise<void>;
  printLabel?: string;
  exportLabel?: string;
  children?: ReactNode;
};

export function ReportToolbar({
  reportName, title, notice, description, ready, onPrint, onExport,
  printLabel = "Print Report", exportLabel = "Export to Excel", children,
}: ToolbarProps) {
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  async function handleExport() {
    setExporting(true);
    setExportFailed(false);
    try {
      await onExport();
    } catch {
      setExportFailed(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div role="group" aria-label={reportName + " report controls"}
      className={cn("grid items-center gap-3 rounded-lg border border-border bg-muted/50 p-3 sm:p-4 print:block print:border-0 print:bg-transparent print:p-0",
        children ? "sm:grid-cols-[auto_1fr] lg:grid-cols-[auto_minmax(0,1fr)_auto]" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]")}>
      <div className="col-span-full min-w-0 text-center lg:col-span-1 lg:col-start-2 lg:row-start-1">
        {title ? <h1 className="text-balance text-2xl font-bold tracking-tight [overflow-wrap:anywhere]">{title}</h1>
          : <p role="status" className="text-sm text-muted-foreground print:hidden">{notice}</p>}
        <p className="text-muted-foreground print:hidden">{description}</p>
      </div>
      {children && <div className="lg:col-start-1 lg:row-start-1 print:hidden">{children}</div>}
      <div className={cn("flex min-w-0 flex-wrap items-center justify-center gap-2 lg:col-start-3 lg:row-start-1 lg:justify-end print:hidden", children && "sm:justify-self-end")}>
        <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" disabled={!ready} onClick={onPrint}>
          <Printer className="size-3.5" />{printLabel}
        </Button>
        <Button type="button" size="sm" className="h-8 gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-700" disabled={!ready || exporting} onClick={() => void handleExport()}>
          <FileSpreadsheet className="size-3.5" />{exporting ? "Preparing Excel…" : exportLabel}
        </Button>
        {exportFailed && <p role="alert" className="text-sm text-destructive">Could not export the Excel file. Please try again.</p>}
      </div>
    </div>
  );
}

export function ReportLayout({ children }: { children: ReactNode }) {
  const admin = useMatch(ROUTE_ADMIN_BASE + "/*");
  const content = <>
    <style>{`@media print {
      [data-slot="sidebar"], header, footer, nav[aria-label="Breadcrumb"] { display: none !important; }
    }`}</style>
    {children}
  </>;
  if (!admin) return <section className="mx-auto flex max-w-7xl flex-col gap-4 px-4 pb-6 pt-24 sm:gap-6 print:pt-0">{content}</section>;
  return <>
    <Header fixed><Search className="me-auto" /><ThemeSwitch /><ProfileDropdown /></Header>
    <Main className="flex flex-1 flex-col gap-4 sm:gap-6">{content}</Main>
  </>;
}
