import { CalendarDays, ClipboardList, Files } from "lucide-react";
import {
  ROUTE_ADMIN_DAILY_REPORT,
  ROUTE_ADMIN_MASTER_REPORT,
  ROUTE_ADMIN_REGISTRATION_REPORT,
} from "@admin/constants/routePaths";
import { QuickActionCard } from "./quick-action-card";
import { SectionHeader } from "./section-header";

const reports = [
  { name: "Registration Report", icon: ClipboardList, href: ROUTE_ADMIN_REGISTRATION_REPORT },
  { name: "Daily Report", icon: CalendarDays, href: ROUTE_ADMIN_DAILY_REPORT },
  { name: "Master Report", icon: Files, href: ROUTE_ADMIN_MASTER_REPORT },
];

export function DashboardReportsTab() {
  return (
    <section className="space-y-3">
      <SectionHeader
        title="Consolidated Reports"
        description="Open a report to review or export it."
      />
      <div className="grid gap-3 @3xl/content:grid-cols-3 @3xl/content:gap-4">
        {reports.map((report) => (
          <QuickActionCard key={report.href} title={report.name} href={report.href} icon={report.icon} />
        ))}
      </div>
    </section>
  );
}
