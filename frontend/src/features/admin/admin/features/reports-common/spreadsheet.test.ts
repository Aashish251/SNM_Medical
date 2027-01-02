import { expect, it } from "vitest";
import ExcelJS from "exceljs";
import { csvCell } from "./reportExportUtils";
import { createSpreadsheet } from "./spreadsheet";

it("round-trips XLSX headings, merged cells, text and numeric totals", async () => {
  const data = await createSpreadsheet(`<h3>A &amp; B</h3><table><tr><th colspan="2">Visits</th></tr>
    <tr><td>001</td><td>12</td></tr><tr><td>=A1</td><td>9876543210</td></tr></table>`);
  const workbook = await new ExcelJS.Workbook().xlsx.load(data);
  const sheet = workbook.getWorksheet("Report")!;
  expect(sheet.getCell("A1").value).toBe("A & B");
  expect(sheet.getCell("B2").master.address).toBe("A2");
  expect(sheet.getCell("A2").value).toBe("Visits");
  expect(sheet.getCell("A3").value).toBe("001");
  expect(sheet.getCell("B3").value).toBe(12);
  expect(sheet.getCell("A4").value).toBe("=A1");
  expect(sheet.getCell("B4").value).toBe("9876543210");
});

it("quotes CSV text safely while preserving typed numbers", () => {
  expect(csvCell("+1202")).toBe(`"'+1202"`);
  expect(csvCell(-2)).toBe(`"-2"`);
  expect(csvCell('a,"b"')).toBe(`"a,""b"""`);
});
