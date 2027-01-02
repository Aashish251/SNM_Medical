const workbookMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// Read the same escaped tables used for print, keeping dates, phone numbers and
// identifiers as text. Only short, unpadded counts should become numeric cells.
export async function createSpreadsheet(content: string, title?: string) {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Report", {
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  const template = document.createElement("template");
  template.innerHTML = content;
  const elements = Array.from(template.content.querySelectorAll<HTMLElement>("h1,h2,h3,tr"));
  const width = elements.reduce((max, element) => {
    if (element.tagName !== "TR") return max;
    const cells = Array.from((element as HTMLTableRowElement).cells);
    return Math.max(max, cells.reduce((sum, cell) => sum + cell.colSpan, 0));
  }, 1);

  function addHeading(label: string) {
    const row = sheet.addRow([label]);
    if (width > 1) sheet.mergeCells(row.number, 1, row.number, width);
    row.height = 30;
    const cell = row.getCell(1);
    cell.font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF204B70" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  }

  if (title) addHeading(title);
  for (const element of elements) {
    if (element.tagName !== "TR") {
      addHeading(element.textContent.trim());
      continue;
    }
    const row = sheet.addRow([]);
    const cells = Array.from((element as HTMLTableRowElement).cells);
    const total = element.classList.contains("total") || /^total$/i.test(cells[0]?.textContent.trim() ?? "");
    let column = 1;
    for (const source of cells) {
      const label = source.textContent.trim();
      const heading = source.tagName === "TH" || source.colSpan > 1;
      const numeric = !heading && /^(?:0|[1-9]\d{0,8})(?:\.\d+)?$/.test(label);
      const cell = row.getCell(column);
      cell.value = numeric ? Number(label) : label;
      if (source.colSpan > 1) {
        sheet.mergeCells(row.number, column, row.number, column + source.colSpan - 1);
      } else {
        const col = sheet.getColumn(column);
        col.width = Math.max(col.width ?? 14, Math.min(42, label.length + 4));
      }
      cell.alignment = { horizontal: heading ? "center" : numeric ? "right" : "left", wrapText: true };
      if (heading || total) {
        cell.font = { bold: true };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: total ? "FFE3F3EA" : "FFDCE8F4" } };
      }
      column += source.colSpan;
    }
  }
  return workbook.xlsx.writeBuffer();
}

export async function downloadSpreadsheet(filename: string, content: string, title?: string) {
  const buffer = await createSpreadsheet(content, title);
  const blob = new Blob([buffer], { type: workbookMime });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename.replace(/\.(?:xlsx?|xml)$/i, "") + ".xlsx";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
  }
}
