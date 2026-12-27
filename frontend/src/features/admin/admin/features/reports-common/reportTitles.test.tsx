import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { LiveDailyReport } from "../daily-report/live-daily-report";
import { LiveMasterReport } from "../master-report/live-master-report";
import { LiveRegistrationReport } from "../registration-report/live-registration-report";
import { createSpreadsheet, downloadSpreadsheet } from "./spreadsheet";
import { printHtmlDocument } from "./reportExportUtils";
vi.mock("./reportExportUtils", async (original) => ({
  ...await original<typeof import("./reportExportUtils")>(), printHtmlDocument: vi.fn(),
}));

const { publication } = vi.hoisted(() => ({ publication: vi.fn() }));
vi.mock("@entities/website-content/api", () => ({ usePublishedWebsiteQuery: publication }));
vi.mock("../../services/reportsApi", () => ({ useGetReportMetadataQuery: () => ({}) }));
vi.mock("../master/services/masterDataApi", () => ({ useGetMasterRecordsQuery: () => ({}) }));
vi.mock("./spreadsheet", async (original) => ({
  ...await original<typeof import("./spreadsheet")>(), downloadSpreadsheet: vi.fn(),
}));

afterEach(() => { cleanup(); sessionStorage.clear(); vi.clearAllMocks(); });
const cases = [
  ["daily", LiveDailyReport], ["master", LiveMasterReport], ["registration", LiveRegistrationReport],
] as const;

it.each(cases)("%s displays and exports just the published title, even with a legacy draft", (type, Report) => {
  const title = "Samagam <East> & West";
  sessionStorage.setItem("report_" + type, JSON.stringify({ createdAt: Date.now(),
    data: { title: "Old event", samagamName: "Old event", reportTitle: "Old event" } }));
  publication.mockReturnValue({ data: { content: { activeSamagamId: "s", samagams: [{ id: "s", title }] } } });
  render(<MemoryRouter initialEntries={["/ms-admin/" + type + "-report"]}><Report /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(title);
  expect(screen.queryByDisplayValue("Old event")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /export.*excel/i }));
  const [, html, heading] = vi.mocked(downloadSpreadsheet).mock.calls[0];
  const xml = new DOMParser().parseFromString(createSpreadsheet(html, heading), "application/xml");
  const cells = Array.from(xml.getElementsByTagName("Data"), (cell) => cell.textContent);
  expect(cells[0]).toBe(title);
  expect(cells.filter((c) => c === title)).toHaveLength(1);
  expect(cells).not.toContain("Old event");
});

it.each(cases)("places the %s report heading with its print and export controls", (type, Report) => {
  const title = "Annual Samagam";
  publication.mockReturnValue({ data: { content: { activeSamagamId: "s", samagams: [{ id: "s", title }] } } });
  render(<MemoryRouter initialEntries={["/ms-admin/" + type + "-report"]}><Report /></MemoryRouter>);
  const toolbar = within(screen.getByRole("group", { name: new RegExp("^" + type + " report controls$", "i") }));
  expect(toolbar.getByRole("heading", { level: 1, name: title })).toBe(screen.getByRole("heading", { level: 1 }));
  if (type === "daily") expect(toolbar.getByLabelText("Report Date")).toBeTruthy();
  expect(toolbar.getByRole("button", { name: /^print/i })).toBeTruthy();
  expect(toolbar.getByRole("button", { name: /export.*excel/i })).toBeTruthy();
});

it("preserves report access when the CMS has no current Samagam", () => {
  publication.mockReturnValue({ data: { content: null } });
  render(<MemoryRouter initialEntries={["/ms-admin/registration-report"]}><LiveRegistrationReport /></MemoryRouter>);
  expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  expect(screen.getByText("No current Samagam title is published.")).toBeTruthy();
  expect(screen.getByRole("button", { name: /export excel/i }).hasAttribute("disabled")).toBe(false);
});

it("prints master summaries with the visible values and recovers missing location dates", () => {
  const location = "Clinic <East>";
  const dates = ["2026-11-15", "2026-10-25"];
  publication.mockReturnValue({ data: { content: { activeSamagamId: "s", samagams: [{ id: "s", title: "Published event" }] } } });
  sessionStorage.setItem("report_master", JSON.stringify({ createdAt: Date.now(), data: {
    data: { [dates[0]]: { [location]: { opd: 7, ipd: 2 } } }, activeDates: dates,
    dateRows: Object.fromEntries(dates.map(date => [date, [location]])), activeDepts: [location],
    deptCardDates: { [location]: [] },
  } }));
  render(<MemoryRouter><LiveMasterReport /></MemoryRouter>);
  expect(document.querySelectorAll(".master-date-cell")).toHaveLength(2);
  const print = vi.spyOn(window, "print").mockImplementation(() => window.dispatchEvent(new Event("beforeprint")));
  fireEvent.click(screen.getByRole("button", { name: /print report/i }));
  expect(print).toHaveBeenCalledOnce();
  print.mockRestore();
  const doc = document.querySelector("#master-print-sheet")!;
  expect(doc.querySelector("h1")?.textContent).toBe("Published event");
  expect(doc.querySelector("button,input,select")).toBeNull();
  const tables = doc.querySelectorAll("table");
  expect(tables).toHaveLength(3);
  const rows = (table: HTMLTableElement) => Array.from(table.tBodies[0].rows, row => Array.from(row.cells, cell => cell.textContent));
  expect(rows(tables[0])[0]).toEqual([location, "7", "2", "9"]);
  expect(rows(tables[2])).toEqual([["15/11/2026", "7", "2", "9"], ["25/10/2026", "0", "0", "0"], ["Total", "7", "2", "9"]]);
  fireEvent(window, new Event("afterprint"));
  expect(document.querySelector("#master-print-sheet")).toBeNull();
});

it.each([false, true])("prints the daily chart with or without entered counts (populated=%s)", (populated) => {
  const title = "60th Samagam & Sewa";
  publication.mockReturnValue({ data: { content: { activeSamagamId: "s", samagams: [{ id: "s", title }] } } });
  if (populated) sessionStorage.setItem("report_daily", JSON.stringify({ createdAt: Date.now(), data: {
    reportDate: "2027-01-23", savedLocations: ["Langar-2", "Clinic <East>"],
    rows: [{ id: "a", department: "OPD & Care", values: [3, 9] }, { id: "b", department: "IPD", values: [2, 0] }],
  } }));
  render(<MemoryRouter><LiveDailyReport /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: /print report/i }));
  const [html] = vi.mocked(printHtmlDocument).mock.lastCall!;
  const doc = new DOMParser().parseFromString(html, "text/html");
  expect(doc.querySelector("h1")?.textContent).toBe(title);
  expect(doc.querySelector("h2")?.textContent).toBe("DAILY REPORT CHART");
  expect(doc.querySelector("input,button")).toBeNull();
  const matrix = Array.from(doc.querySelectorAll("tr"), (row) => Array.from(row.cells, (cell) => cell.textContent));
  if (populated) {
    expect(doc.body.textContent).toContain("23/01/2027");
    expect(matrix).toEqual([["Department", "Langar-2", "Clinic <East>"], ["OPD & Care", "3", "9"],
      ["IPD", "2", "0"], ["TOTAL", "5", "9"]]);
  } else {
    expect(matrix[1]).toEqual(Array(7).fill(""));
    expect(matrix[2]).toEqual(["TOTAL", ...Array(6).fill("0")]);
  }
});
