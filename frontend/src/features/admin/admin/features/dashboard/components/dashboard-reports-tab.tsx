import { Link } from "react-router-dom";
import { FileText, ArrowUpRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@admin/components/ui/card";
import {
  ROUTE_ADMIN_DAILY_REPORT,
  ROUTE_ADMIN_MASTER_REPORT,
  ROUTE_ADMIN_REGISTRATION_REPORT,
} from "@admin/constants/routePaths";
import { SectionHeader } from "./section-header";

const reports = [
  { name: "Registration Report", href: ROUTE_ADMIN_REGISTRATION_REPORT },
  { name: "Daily Report", href: ROUTE_ADMIN_DAILY_REPORT },
  { name: "Master Report", href: ROUTE_ADMIN_MASTER_REPORT },
];

export function DashboardReportsTab() {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Consolidated Reports"
        description="Open a report to review or export it."
      />
      <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-card">
        <CardHeader>
          <CardTitle className="text-base font-bold sm:text-lg">Available Reports</CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Registration, daily and master reporting tools.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {reports.map((report) => (
              <Link
                key={report.href}
                to={report.href}
                className="group flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200/80 p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50/70 hover:shadow-sm dark:border-slate-800 dark:hover:bg-slate-900/60"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-transform duration-200 group-hover:scale-105 dark:bg-blue-950/50 dark:text-blue-300">
                    <FileText className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                      {report.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <ArrowUpRight className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
