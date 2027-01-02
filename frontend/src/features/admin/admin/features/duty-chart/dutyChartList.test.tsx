import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { EntityListPage } from "@admin/components/entity-list";
import * as reports from "../reports-common/reportExportUtils";
import { createDutyChartConfig } from "./config";
import type { DutyChartEntry } from "./services/dutyChartApi";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const duty: DutyChartEntry = {
  id: "1_1", chartId: 1, entryId: 1, title: "Event", department: "Clinic",
  date: "2027-01-01", year: 2027, shift: "Morning", status: "assigned",
  name: "Staff A", contact: "0123456789", createdAt: "", updatedAt: "",
  sewaLocationId: 2, sewaLocation: "North & West",
};

function renderList(location: string) {
  const config = createDutyChartConfig([
    duty,
    { ...duty, id: "1_2", entryId: 2, name: "Staff B", sewaLocationId: 3, sewaLocation: "South" },
    { ...duty, id: "1_3", entryId: 3, name: "Staff C", sewaLocationId: null, sewaLocation: "Unassigned" },
  ], { onCreate: vi.fn(), onUpdate: vi.fn(), onDelete: vi.fn() });
  render(
    <MemoryRouter initialEntries={["/ms-admin/duty-chart?location=" + location]}>
      <EntityListPage config={{ ...config, renderDialogs: () => null }} />
    </MemoryRouter>
  );
}

it("restores multiple location filters and uses only matching duties in Excel and print", () => {
  const excel = vi.spyOn(reports, "exportHtmlToExcel").mockResolvedValue(undefined);
  const print = vi.spyOn(reports, "printHtmlDocument").mockReturnValue(true);
  renderList("2,unassigned");
  expect(screen.getByRole("cell", { name: "North & West" })).toBeTruthy();
  expect(screen.getByRole("cell", { name: "Unassigned" })).toBeTruthy();
  expect(screen.queryByRole("cell", { name: "South" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Export to Excel" }));
  fireEvent.click(screen.getByRole("button", { name: "Print" }));
  for (const html of [excel.mock.calls[0][2], print.mock.calls[0][0]]) {
    expect(html).toContain("<th>Seva Location</th>");
    expect(html).toContain("North &amp; West");
    expect(html).toContain("Unassigned");
    expect(html).not.toContain("South");
  }
});

it("does not export the full chart if the location filter has no matches", () => {
  const excel = vi.spyOn(reports, "exportHtmlToExcel").mockResolvedValue(undefined);
  renderList("99");
  fireEvent.click(screen.getByRole("button", { name: "Export to Excel" }));
  expect(excel).not.toHaveBeenCalled();
});
