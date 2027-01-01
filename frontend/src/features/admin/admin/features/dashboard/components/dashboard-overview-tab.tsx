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
  ClipboardList,
  UserCheck,
  Ticket,
  Stethoscope,
  Droplets,
  HeartPulse,
} from "lucide-react";
import { imageMap } from "@shared/config/imageMap";
import { DEFAULT_PROFILE_IMAGE } from "@assets/index";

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
          image: imageMap[dept.title] || DEFAULT_PROFILE_IMAGE,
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
    <div className="space-y-6">
      {/* Summary KPI Statistics */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <SectionHeader
            title="Summary Statistics"
            description="Live overview of registrations, attendance, passes, and healthcare campaigns."
          />
        </div>

        <div className="grid grid-cols-1 gap-4 @lg/content:grid-cols-2 @3xl/content:grid-cols-3 @6xl/content:grid-cols-6">
          <DashboardStatCard
            label="Total Registrations"
            value={totalUsers}
            icon={ClipboardList}
            color="#2563EB"
            badge="Enrolled"
          />
          <DashboardStatCard
            label="Present on Duty"
            value={presentUsers}
            icon={UserCheck}
            color="#059669"
            change="Verified presence today"
          />
          <DashboardStatCard
            label="Pass Entry Issued"
            value={usersWithPass}
            icon={Ticket}
            color="#7C3AED"
            badge="Gate Ready"
            change="Active passes authorized"
          />
          <DashboardStatCard
            label="Registered Medical Staff"
            value={totalStaffCount}
            icon={Stethoscope}
            color="#0EA5E9"
            change="Includes pending approvals"
          />
          <DashboardStatCard
            label="Blood Donation Camps"
            value={totalBloodDrives}
            icon={Droplets}
            color="#EF4444"
            badge="Camps"
            change="Scheduled & completed"
          />
          <DashboardStatCard
            label="Health Camps"
            value={healthDrives ?? unavailable}
            icon={HeartPulse}
            color="#10B981"
            badge="Outreach"
            change="Recorded health camps"
          />
        </div>
      </section>

      {/* Department Staff Information */}
      <section className="space-y-4">
        <SectionHeader
          title="Registrations by Department"
          description={apiDeptStats
            ? `Registrations assigned to ${departments.length} departments across all roles.`
            : "Registrations with a department assignment across all roles."}
        />
        <div className="grid grid-cols-2 gap-3 @xl/content:grid-cols-3 @4xl/content:grid-cols-4 @6xl/content:grid-cols-6">
          {departments.map((dept) => (
            <StaffOverviewCard
              key={dept.title}
              title={dept.title}
              value={dept.value}
              color={dept.color}
              image={dept.image}
              percentage={dept.percentage}
            />
          ))}
        </div>
      </section>

      {/* Recent Activities & Quick Actions */}
      <div className="grid gap-6 @5xl/content:grid-cols-2">
        <section className="space-y-4">
          <SectionHeader
            title="Recent Activity"
            description="Live feed of recent patient consultations and key administrative events."
          />
          <div className="space-y-2.5">
            {!activities.length && <p>{recentPatients ? "No recent patient visits." : "Patient activity unavailable."}</p>}
            {activities.map((activity) => (
              <RecentActivityCard key={activity.id} activity={activity} />
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="Quick Actions"
            description="Direct shortcuts to common medical operations and registry records."
          />
          <div className="grid gap-3 @lg/content:grid-cols-2">
            {quickActions.map((action) => (
              <QuickActionCard key={action.id} {...action} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
