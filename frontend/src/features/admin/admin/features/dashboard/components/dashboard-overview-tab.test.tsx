import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it } from "vitest";
import { DashboardOverviewTab } from "./dashboard-overview-tab";
import { DashboardReportsTab } from "./dashboard-reports-tab";
import { quickActions } from "../data/dashboard-data";

afterEach(cleanup);

it("keeps all shortcuts available when there are no recent visits", () => {
  render(<MemoryRouter><DashboardOverviewTab recentPatients={[]} /></MemoryRouter>);
  const activity = screen.getByRole("region", { name: "Recent Activity" });
  expect(within(activity).getByRole("status").textContent).toBe("No recent patient visits.");
  for (const action of quickActions) {
    expect(screen.getByText(action.title).closest("a")?.getAttribute("href")).toBe(action.href);
  }
});

it("distinguishes loading and unavailable data from a populated activity list", () => {
  const { rerender } = render(<MemoryRouter><DashboardOverviewTab isLoading /></MemoryRouter>);
  expect(screen.getByRole("status").textContent).toBe("Loading visits...");
  rerender(<MemoryRouter><DashboardOverviewTab /></MemoryRouter>);
  expect(screen.getByRole("status").textContent).toBe("Patient activity unavailable.");
  const visits = Array.from({ length: 6 }, (_, id) => ({
    id, patientName: "Example " + id, regnNo: String(id),
  }));
  rerender(<MemoryRouter><DashboardOverviewTab recentPatients={visits} /></MemoryRouter>);
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getAllByText(/^Example /)).toHaveLength(5);
  expect(screen.getByText("Reg #0")).toBeTruthy();
});

it("distinguishes very small department shares from zero registrations", () => {
  const stats = [
    { title: "Doctors", value: 999, color: "#123456" },
    { title: "Nursing", value: 1, color: "#456789" },
    { title: "Lab", value: 0, color: "#345678" },
  ];
  render(<MemoryRouter><DashboardOverviewTab dashboardStats={{ totalUsers: 1000, recentRegistrations: 0, stats }} /></MemoryRouter>);
  expect(screen.getByText("<1%")).toBeTruthy();
  expect(screen.getByText("0%")).toBeTruthy();
});

it("keeps all three report destinations available", () => {
  render(<MemoryRouter><DashboardReportsTab /></MemoryRouter>);
  expect(screen.getAllByRole("link").map(link => link.getAttribute("href"))).toEqual([
    "/admin/registration-report", "/admin/daily-report", "/admin/master-report",
  ]);
});
