import { expect, it } from "vitest";
import { dutyChartPrintDocument } from "./dutyChartPrint";
import type { DutyChartEntry } from "./services/dutyChartApi";

it("prints the event and dated department above six columns, numbering each chart separately", () => {
  const entry: DutyChartEntry = {
    id: "1_1", chartId: 1, entryId: 1, title: "60th Samagam", department: "Nurses",
    sewaLocationId: 2, sewaLocation: "Clinic <A>",
    date: "2027-01-23", year: 2027, name: "A <B>", contact: "0123456789", shift: "Morning",
    status: "assigned", createdAt: "", updatedAt: "",
  };
  const html = dutyChartPrintDocument([entry, { ...entry, chartId: 2, department: "Doctors",
    date: "2027-01-24T00:00:00Z" }, { ...entry, entryId: 2, name: "C & D", sewaLocationId: null, sewaLocation: "Unassigned" }]);
  const doc = new DOMParser().parseFromString(html, "text/html");
  const [first, second] = Array.from(doc.querySelectorAll("table"));
  expect(Array.from(first.tHead!.rows, row => Array.from(row.cells, cell => cell.textContent))).toEqual([
    ["60th Samagam"], ["Nurses DUTY CHART ON 23/01/2027"], ["Sr No.", "Staff Name", "Contact Number", "Seva Location", "Shift", "Status"],
  ]);
  expect(Array.from(first.tBodies[0].rows, row => Array.from(row.cells, cell => cell.textContent))).toEqual([
    ["1", "A <B>", "0123456789", "Clinic <A>", "Morning", "assigned"], ["2", "C & D", "0123456789", "Unassigned", "Morning", "assigned"],
  ]);
  expect(second.tHead!.rows[1].textContent).toBe("Doctors DUTY CHART ON 24/01/2027");
  expect(second.tBodies[0].rows[0].cells[0].textContent).toBe("1");
});
