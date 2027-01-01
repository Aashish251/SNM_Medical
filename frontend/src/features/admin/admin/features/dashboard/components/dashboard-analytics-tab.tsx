import { DashboardStatCard } from "./dashboard-stat-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@admin/components/ui/card";
import { SectionHeader } from "./section-header";
import { CampActivityChart } from "./camp-activity-chart";
import { DepartmentCharts } from "./department-charts";
import { RegistrationTrendChart } from "./registration-trend-chart";
import type {
  AdminDashboardSummary,
  DashboardStatsData,
  DepartmentStatItem,
  PatientRegistrationItem,
  BloodDriveItem,
} from "../services/dashboardApi";
import { Activity, Users, Award, Droplets } from "lucide-react";

interface DashboardAnalyticsTabProps {
  summary?: AdminDashboardSummary | null;
  dashboardStats?: DashboardStatsData | null;
  recentPatients?: PatientRegistrationItem[] | null;
  bloodDrives?: BloodDriveItem[] | null;
  isLoading?: boolean;
}

export function DashboardAnalyticsTab({
  summary,
  dashboardStats,
  recentPatients,
  bloodDrives,
  isLoading,
}: DashboardAnalyticsTabProps) {
  const departmentStats = dashboardStats?.departmentStats || dashboardStats?.stats;

  const unavailable = isLoading ? "Loading..." : "Unavailable";
  const topDepartment = departmentStats?.reduce<DepartmentStatItem | undefined>(
    (largest, item) => !largest || Number(item.value) > Number(largest.value) ? item : largest, undefined
  );

  return (
    <div className="space-y-5 @3xl/content:space-y-6">
      {/* Dynamic Key Analytics Metrics */}
      <section className="space-y-4">
        <SectionHeader
          title="Executive Performance Metrics"
          description="High-level operational indicators across medical departments and outreach programs."
        />
        <div className="grid gap-3 @md/content:grid-cols-2 @3xl/content:gap-4 @5xl/content:grid-cols-4">
          <DashboardStatCard
            label="Registered Medical Staff"
            value={summary?.medicalStaff ?? unavailable}
            description="Includes pending approvals"
            icon={Users}
            color="#2563EB"
          />
          <DashboardStatCard
            label="Leading Department"
            value={topDepartment?.title ?? (departmentStats ? "None" : unavailable)}
            description={topDepartment ? `${topDepartment.value} assigned Sewadars` : ""}
            icon={Award}
            color="#8B5CF6"
          />
          <DashboardStatCard
            label="Recorded Blood Drives"
            value={bloodDrives?.length ?? unavailable}
            description="Scheduled blood drives"
            icon={Droplets}
            color="#EF4444"
          />
          <DashboardStatCard
            label="Patient Visits"
            value={recentPatients?.length ?? unavailable}
            description="Recorded patient registrations"
            icon={Activity}
            color="#10B981"
          />
        </div>
      </section>

      {/* Department Visual Breakdown */}
      <section className="space-y-4">
        <SectionHeader
          title="Department Analytics"
          description="Registrations with a department assignment across all roles."
        />
        <DepartmentCharts departmentStats={departmentStats} />
      </section>

      {/* Registration Trends */}
      <section className="space-y-4">
        <SectionHeader
          title="Registration Trends"
          description="Monthly patient visits over the last twelve months."
        />
        <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold sm:text-lg">
              Monthly Registrations
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Patient registrations recorded over the past 12-month cycle
            </CardDescription>
          </CardHeader>
          <CardContent className="ps-2">
            {recentPatients ? <RegistrationTrendChart dates={recentPatients.map((p) => p.date)} /> : unavailable}
          </CardContent>
        </Card>
      </section>

      {/* Camp Activity */}
      <section className="space-y-4">
        <SectionHeader
          title="Camp & Outreach Activity"
          description="Scheduled blood drives over the last seven days."
        />
        <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-card">
          <CardHeader>
            <CardTitle className="text-base font-bold sm:text-lg">
              Weekly Camp Activity
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Number of blood drives by scheduled date
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6">
            {bloodDrives ? <CampActivityChart dates={bloodDrives.map((d) => d.driveDate)} /> : unavailable}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
