import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import { baseApi } from "@shared/api/baseApi";
import type { MasterSearchPayload } from "@shared/services/masterSearchApi";
import { MasterSearch } from "./index";

vi.hoisted(() => vi.stubEnv("VITE_API_BASE_URL", "http://localhost:5000"));
afterAll(() => vi.unstubAllEnvs());
vi.mock("@admin/components/layout/header", () => ({ Header: () => null }));
vi.mock("@admin/components/layout/main", () => ({
  Main: ({ children }: React.PropsWithChildren) => <main>{children}</main>,
}));
vi.mock("@admin/components/profile-dropdown", () => ({ ProfileDropdown: () => null }));
vi.mock("@admin/components/theme-switch", () => ({ ThemeSwitch: () => null }));
vi.mock("@admin/components/search", () => ({ Search: () => null }));
vi.mock("./components/master-search-dialogs", () => ({ MasterSearchDialogs: () => null }));
vi.mock("./components/master-search-role-card", () => ({ MasterSearchRoleCard: () => null }));
vi.mock("@shared/services/commonApi", () => ({
  useGetRegistrationDropdownDataQuery: () => ({}),
  useLazyGetCitiesByStateQuery: vi.fn().mockReturnValue([vi.fn()]),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function showSearch() {
  const requests: MasterSearchPayload[] = [];
  let approved = false;
  vi.stubGlobal("fetch", async (request: Request) => {
    if (request.url.endsWith("/api/search/approve/12")) {
      approved = true;
      return Response.json({ success: true, affectedRows: 1 });
    }
    const body = await request.json() as MasterSearchPayload;
    requests.push(body);
    const { page, searchKey, limit } = body;
    const [totalUsers, activeUsers, pendingUsers, deletedUsers] =
      searchKey === "missing" ? [0, 0, 0, 0] :
      searchKey === "team" ? [3, 1, 1, 1] :
      approved ? [12, 3, 8, 1] : [12, 2, 9, 1];
    const data = totalUsers === 0 ? [] : [{
      regId: page === 1 ? 12 : 2, fullName: "Member page " + page,
      isApproved: page === 2 || approved ? 1 : 0, isDeleted: searchKey === "team" ? 1 : 0,
    }];
    return Response.json({
      success: true, message: "", data, total: totalUsers,
      pagination: { current: page, count: data.length, totalRecords: totalUsers,
        total: Math.ceil(totalUsers / limit), pageSize: limit },
      statistics: { totalUsers, activeUsers, pendingUsers, deletedUsers },
    });
  });
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (defaults) => defaults().concat(baseApi.middleware),
  });
  render(<Provider store={store}><MemoryRouter><MasterSearch /></MemoryRouter></Provider>);
  return requests;
}

function cards() {
  return ["Total Users", "Active Users", "Pending Users", "Deleted Users"].map(
    label => screen.getByText(label).previousElementSibling?.textContent
  );
}

function search(term = "") {
  fireEvent.change(screen.getByPlaceholderText(/Search by name/), { target: { value: term } });
  fireEvent.click(screen.getByText("Search"));
}

it("keeps filtered counts across pages and sorting, then refetches after approval", async () => {
  const requests = showSearch();
  search();
  await screen.findByText("Member page 1");
  expect(cards()).toEqual(["12", "2", "9", "1"]);
  fireEvent.click(screen.getByText("Go to next page"));
  await screen.findByText("Member page 2");
  expect(cards()).toEqual(["12", "2", "9", "1"]);
  fireEvent.click(screen.getByText("Full Name"));
  await screen.findByText("Member page 1");
  expect(requests.at(-1)).toMatchObject({ page: 1, sortBy: "fullName", sortOrder: "ASC" });
  expect(cards()).toEqual(["12", "2", "9", "1"]);
  fireEvent.click(screen.getByText("Approve"));
  await waitFor(() => expect(cards()).toEqual(["12", "3", "8", "1"]));
  fireEvent.click(screen.getByText("Go to next page"));
  await screen.findByText("Member page 2");
  expect(cards()).toEqual(["12", "3", "8", "1"]);
  expect(requests.every(({ limit }) => limit === 10)).toBe(true);
});

it("clears statistics on reset and displays exact zeros for an empty search", async () => {
  const requests = showSearch();
  expect(requests).toHaveLength(0);
  search("team");
  await waitFor(() => expect(cards()).toEqual(["3", "1", "1", "1"]));
  expect(screen.getByText("Deleted")).toBeTruthy();
  fireEvent.click(screen.getByText("Card View"));
  expect(screen.getByText("Deleted")).toBeTruthy();
  expect(cards()).toEqual(["3", "1", "1", "1"]);
  fireEvent.click(screen.getByText("Table View"));
  fireEvent.click(screen.getByText("Reset"));
  expect(cards()).toEqual(["0", "0", "0", "0"]);
  expect(screen.queryByText("Member page 1")).toBeNull();
  search();
  await waitFor(() => expect(cards()).toEqual(["12", "2", "9", "1"]));
  search("missing");
  await screen.findByText(/No results found matching/);
  expect(cards()).toEqual(["0", "0", "0", "0"]);
  expect(requests.map(({ searchKey }) => searchKey)).toEqual(["team", "", "missing"]);
});
