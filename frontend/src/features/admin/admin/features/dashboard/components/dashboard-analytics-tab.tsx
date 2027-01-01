import React from "react";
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

function AnalyticsStatCard({
  label,
  value,
  change,
  icon: Icon,
  color = "#2563EB",
}: {
  label: string;
  value: string | number;
  change: string;
  icon?: React.ElementType;
  color?: string;
}) {
  return (
    <Card className="min-w-0 gap-2 rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all duration-200 hover:shadow-md dark:border-slate-800 dark:bg-card">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </CardTitle>
        {Icon && (
          <div
            className="flex size-8 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)`,
              color,
            }}
          >
            <Icon className="size-4" />
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div className="break-words text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">
          {typeof value === "number" ? value.toLocaleString() : value}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{change}</p>
      </CardContent>
    </Card>
  );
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
    <div className="space-y-6">
      {/* Dynamic Key Analytics Metrics */}
      <section className="space-y-4">
        <SectionHeader
          title="Executive Performance Metrics"
          description="High-level operational indicators across medical departments and outreach programs."
        />
        <div className="grid gap-4 @lg/content:grid-cols-2 @5xl/content:grid-cols-4">
          <AnalyticsStatCard
            label="Registered Medical Staff"
            value={summary?.medicalStaff ?? unavailable}
            change="Includes pending approvals"
            icon={Users}
            color="#2563EB"
          />
          <AnalyticsStatCard
            label="Leading Department"
            value={topDepartment?.title ?? (departmentStats ? "None" : unavailable)}
            change={topDepartment ? `${topDepartment.value} assigned Sewadars` : ""}
            icon={Award}
            color="#8B5CF6"
          />
          <AnalyticsStatCard
            label="Recorded Blood Drives"
            value={bloodDrives?.length ?? unavailable}
            change="Scheduled blood drives"
            icon={Droplets}
            color="#EF4444"
          />
          <AnalyticsStatCard
            label="Patient Visits"
            value={recentPatients?.length ?? unavailable}
            change="Recorded patient registrations"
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
