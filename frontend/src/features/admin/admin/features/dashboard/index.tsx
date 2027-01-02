import { ChartColumn, FileText, LayoutDashboard } from "lucide-react";
import { AdminBreadcrumbs } from "@admin/layouts/AdminBreadcrumbs";
import { Header } from "@admin/components/layout/header";
import { Main } from "@admin/components/layout/main";
import { ProfileDropdown } from "@admin/components/profile-dropdown";
import { Search } from "@admin/components/search";
import { ThemeSwitch } from "@admin/components/theme-switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@admin/components/ui/tabs";
import { useAppSelector } from "@app/store/hooks";
import {
  useGetAdminSummaryQuery,
  useGetDashboardStatsQuery,
  useGetRecentPatientsQuery,
  useGetBloodDrivesListQuery,
  useGetHealthDriveCountQuery,
  type BloodDriveItem,
} from "./services/dashboardApi";
import { DashboardOverviewTab } from "./components/dashboard-overview-tab";
import { DashboardAnalyticsTab } from "./components/dashboard-analytics-tab";
import { DashboardReportsTab } from "./components/dashboard-reports-tab";

export function Dashboard() {
  const { userType } = useAppSelector((state) => state.auth);
  const isAdmin = userType === "admin";

  const {
    data: summaryRes,
    isLoading: isSummaryLoading,
  } = useGetAdminSummaryQuery(undefined, { skip: !isAdmin });

  const {
    data: statsRes,
    isLoading: isStatsLoading,
  } = useGetDashboardStatsQuery();

  const {
    data: patientsRes,
    isLoading: isPatientsLoading,
  } = useGetRecentPatientsQuery();

  const {
    data: bloodDrivesRes,
    isLoading: isDrivesLoading,
  } = useGetBloodDrivesListQuery();

  const { data: healthDrives, isLoading: isHealthLoading } = useGetHealthDriveCountQuery();
  const summaryData = summaryRes?.data ?? null;
  const statsData = statsRes?.data ?? null;
  const recentPatientsData = patientsRes?.data?.items ?? null;
  
  const rawBloodDrives = bloodDrivesRes?.data;
  const bloodDrivesData: BloodDriveItem[] | null = Array.isArray(rawBloodDrives)
    ? rawBloodDrives
    : (rawBloodDrives as { items?: BloodDriveItem[] } | undefined)?.items ?? null;

  const isLoading = (isAdmin && isSummaryLoading) || isStatsLoading || isPatientsLoading || isDrivesLoading || isHealthLoading;

  return (
    <>
      <Header fixed>
        <Search className="me-auto" />
        <ThemeSwitch />
        <ProfileDropdown />
      </Header>

      <Main hideBreadcrumbs className="flex flex-1 flex-col py-3">
        {/* Dashboard Navigation Tabs */}
        <Tabs defaultValue="overview" className="gap-4 font-sewa">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <AdminBreadcrumbs />
            <TabsList className="h-10 w-full bg-slate-100 p-1 @2xl/content:w-fit dark:bg-slate-900">
              {[
                { value: "overview", label: "Overview", icon: LayoutDashboard },
                { value: "analytics", label: "Analytics", icon: ChartColumn },
                { value: "reports", label: "Reports", icon: FileText },
              ].map(({ value, label, icon: Icon }) => (
                <TabsTrigger key={value} value={value}
                  className="rounded-lg px-2 text-xs font-semibold @md/content:text-sm @lg/content:px-4 data-[state=active]:shadow-xs">
                  <Icon aria-hidden className="hidden size-4.5 @md/content:block" />{label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="overview" className="space-y-6 focus-visible:outline-hidden">
            <DashboardOverviewTab
              healthDrives={healthDrives}
              summary={summaryData}
              dashboardStats={statsData}
              recentPatients={recentPatientsData}
              bloodDrives={bloodDrivesData}
              isLoading={isLoading}
            />
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6 focus-visible:outline-hidden">
            <DashboardAnalyticsTab
              summary={summaryData}
              dashboardStats={statsData}
              recentPatients={recentPatientsData}
              bloodDrives={bloodDrivesData}
              isLoading={isLoading}
            />
          </TabsContent>

          <TabsContent value="reports" className="space-y-6 focus-visible:outline-hidden">
            <DashboardReportsTab />
          </TabsContent>
        </Tabs>
      </Main>
    </>
  );
}
