// Excel XML Spreadsheet 2003 supports typed cells and merged report headings.
export function createSpreadsheet(content: string, title?: string) {
  const template = document.createElement("template");
  template.innerHTML = content;
  const rows: string[] = [];
  const serializer = new XMLSerializer();
  function cell(text: string, span = 1, heading = false) {
    const numeric = !heading && /^(?:0|[1-9]\d{0,8})(?:\.\d+)?$/.test(text);
    return "<Cell" + (span > 1 ? " ss:MergeAcross=\"" + (span - 1) + "\"" : "") + (heading ? " ss:StyleID=\"heading\"" : "") + "><Data ss:Type=\"" + (numeric ? "Number" : "String") + "\">" + serializer.serializeToString(document.createTextNode(text)) + "</Data></Cell>";
  }
  if (title) rows.push("<Row>" + cell(title, 1, true) + "</Row>");
  for (const element of Array.from(template.content.querySelectorAll("h1,h2,h3,tr"))) {
    if (element.tagName === "TR") {
      const cells = Array.from((element as HTMLTableRowElement).cells);
      rows.push("<Row>" + cells.map((item) => cell(item.textContent.trim(), item.colSpan, item.tagName === "TH")).join("") + "</Row>");
    } else {
      rows.push("<Row>" + cell(element.textContent.trim(), 1, true) + "</Row>");
    }
  }
  return '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="heading"><Font ss:Bold="1"/></Style></Styles><Worksheet ss:Name="Report"><Table>' +
    rows.join("") + "</Table></Worksheet></Workbook>";
}

export function downloadSpreadsheet(filename: string, content: string, title?: string) {
  const blob = new Blob([createSpreadsheet(content, title)], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.replace(/\.(?:xls|xml)$/i, "") + ".xml";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
