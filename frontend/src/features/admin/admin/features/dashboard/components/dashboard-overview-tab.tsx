import React from "react";
import { DashboardStatCard } from "./dashboard-stat-card";
import { QuickActionCard } from "./quick-action-card";
import { RecentActivityCard } from "./recent-activity-card";
import { SectionHeader } from "./section-header";
import { StaffOverviewCard } from "./staff-overview-card";
import { quickActions } from "../data/dashboard-data";
import type {
  AdminDashboardSummary,
  DashboardStatsData,
  PatientRegistrationItem,
  BloodDriveItem,
} from "../services/dashboardApi";
import type { RecentActivityItem } from "./recent-activity-card";
import {
  Activity,
  ClipboardList,
  UserCheck,
  Ticket,
  Stethoscope,
  Droplets,
  HeartPulse,
} from "lucide-react";

interface DashboardOverviewTabProps {
  summary?: AdminDashboardSummary | null;
  dashboardStats?: DashboardStatsData | null;
  recentPatients?: PatientRegistrationItem[] | null;
  bloodDrives?: BloodDriveItem[] | null;
  isLoading?: boolean;
  healthDrives?: number;
}

export function DashboardOverviewTab({
  summary,
  dashboardStats,
  recentPatients,
  bloodDrives,
  isLoading = false,
  healthDrives,
}: DashboardOverviewTabProps) {
  // 1. Resolve department stats list
  const apiDeptStats = dashboardStats?.departmentStats || dashboardStats?.stats;
  const departments = React.useMemo(() => {
    if (apiDeptStats && apiDeptStats.length > 0) {
      const totalStaff = apiDeptStats.reduce(
        (sum, d) => sum + (Number(d.value) || 0),
        0
      );
      return apiDeptStats.map((dept) => {
        const val = Number(dept.value) || 0;
        const pct = totalStaff > 0 ? Math.round((val / totalStaff) * 100) : 0;
        return {
          title: dept.title,
          value: val,
          color: dept.color || "#3B82F6",
          percentage: pct,
        };
      });
    }
    return [];
  }, [apiDeptStats]);

  // 2. Resolve summary KPI stats
  const unavailable = isLoading ? "Loading..." : "Unavailable";
  const totalUsers = summary?.totalUsers ?? dashboardStats?.totalUsers ?? unavailable;
  const presentUsers = summary?.presentUsers ?? unavailable;
  const usersWithPass = summary?.usersWithPass ?? unavailable;
  const totalStaffCount = summary?.medicalStaff ?? unavailable;
  const totalBloodDrives = bloodDrives?.length ?? unavailable;

  // 3. Resolve recent activities (prefer live patient registrations)
  const activities: RecentActivityItem[] = React.useMemo(() => {
    if (recentPatients && recentPatients.length > 0) {
      const patientItems: RecentActivityItem[] = recentPatients
        .slice(0, 5)
        .map((p) => {
          let formattedTime = "Date unavailable";
          if (p.date && Number.isFinite(Date.parse(p.date))) {
            formattedTime = new Intl.DateTimeFormat("en-US", {
              month: "short",
              day: "numeric",
            }).format(new Date(p.date));
          } else if (p.createdAt && Number.isFinite(Date.parse(p.createdAt))) {
            formattedTime = new Intl.DateTimeFormat("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "numeric",
            }).format(new Date(p.createdAt));
          }

          const details = [
            `Reg #${p.regnNo}`,
            p.disease,
            p.age != null ? `${p.age} yrs` : null,
          ]
            .filter(Boolean)
            .join(" • ");

          return {
            id: `patient-${p.id}`,
            title: p.patientName,
            description: details,
            timestamp: formattedTime,
            type: "patient",
            badge: p.gender
              ? p.gender.charAt(0).toUpperCase() + p.gender.slice(1).toLowerCase()
              : "OPD",
          };
        });

      return patientItems;
    }
    return [];
  }, [recentPatients]);

  return (
    <div className="space-y-5 @3xl/content:space-y-6">
      <section className="space-y-3">
        <SectionHeader title="Summary Statistics" />
        <div className="grid grid-cols-2 gap-3 @xl/content:grid-cols-3 @3xl/content:gap-4 @6xl/content:grid-cols-6">
          <DashboardStatCard
            label="Total Registrations"
            value={totalUsers}
            icon={ClipboardList}
            color="#2563EB"
            description="All enrolled users"
          />
          <DashboardStatCard
            label="Present on Duty"
            value={presentUsers}
            icon={UserCheck}
            color="#059669"
            description="Verified today"
          />
          <DashboardStatCard
            label="Passes Issued"
            value={usersWithPass}
            icon={Ticket}
            color="#7C3AED"
            description="Active gate passes"
          />
          <DashboardStatCard
            label="Medical Staff"
            value={totalStaffCount}
            icon={Stethoscope}
            color="#0EA5E9"
            description="Approved and pending"
          />
          <DashboardStatCard
            label="Blood Drives"
            value={totalBloodDrives}
            icon={Droplets}
            color="#EF4444"
            description="Scheduled and held"
          />
          <DashboardStatCard
            label="Health Camps"
            value={healthDrives ?? unavailable}
            icon={HeartPulse}
            color="#10B981"
            description="All recorded camps"
          />
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeader
          title="Registrations by Department"
          action={departments.length > 0 && (
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Share of assigned registrations across {departments.length} {departments.length === 1 ? "department" : "departments"}
            </span>
          )}
        />
        {departments.length ? (
          <div className="grid grid-cols-2 gap-3 @2xl/content:grid-cols-3 @3xl/content:gap-4 @4xl/content:grid-cols-4 @6xl/content:grid-cols-6">
            {departments.map(dept => <StaffOverviewCard key={dept.title} {...dept} />)}
          </div>
        ) : (
          <p className="rounded-xl border bg-card p-3 text-sm text-slate-600 dark:text-slate-300">
            {isLoading ? "Loading departments..." : apiDeptStats ? "No department assignments." : "Department data unavailable."}
          </p>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader title="Quick Actions" />
        <div className="grid gap-3 @xl/content:grid-cols-2 @3xl/content:gap-4 @5xl/content:grid-cols-4">
          {quickActions.map((action) => (
            <QuickActionCard key={action.id} {...action} />
          ))}
        </div>
      </section>

      <section aria-label="Recent Activity">
        {activities.length ? (
          <div className="space-y-3">
            <SectionHeader title="Recent Activity" />
            <div className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
              {activities.map((activity) => (
                <RecentActivityCard key={activity.id} activity={activity} />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border bg-card px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Activity aria-hidden className="size-6 text-brand-primary" /> Recent Activity
            </h2>
            <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
              {isLoading ? "Loading visits..." : recentPatients ? "No recent patient visits." : "Patient activity unavailable."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
