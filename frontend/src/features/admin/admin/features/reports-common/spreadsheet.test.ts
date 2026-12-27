import { expect, it } from "vitest";
import { csvCell } from "./reportExportUtils";
import { createSpreadsheet } from "./spreadsheet";

it("preserves report headings, merged cells, text and numeric totals", () => {
  const data = createSpreadsheet("<h3>A &amp; B</h3><table><tr><th colspan=2>Visits</th></tr><tr><td>001</td><td>12</td></tr></table>");
  const xml = new DOMParser().parseFromString(data, "application/xml");
  expect(xml.querySelector("parsererror")).toBeNull();
  expect(xml.getElementsByTagName("Row")).toHaveLength(3);
  const cells = Array.from(xml.getElementsByTagName("Data"));
  expect(cells.map((node) => node.textContent)).toEqual(["A & B", "Visits", "001", "12"]);
  expect(cells.map((node) => node.getAttribute("ss:Type"))).toEqual(["String", "String", "String", "Number"]);
  expect(xml.getElementsByTagName("Cell")[1].getAttribute("ss:MergeAcross")).toBe("1");
});

it("quotes CSV text safely while preserving typed numbers", () => {
  expect(csvCell("+1202")).toBe(`"'+1202"`);
  expect(csvCell(-2)).toBe(`"-2"`);
  expect(csvCell('a,"b"')).toBe(`"a,""b"""`);
});
