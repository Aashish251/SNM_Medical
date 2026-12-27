import { escapeReportHtml, printHtmlDocument } from "../reports-common/reportExportUtils";
import type { Patient } from "./data/schema";

export function printPrescription(patient?: Patient, printWindow?: Window | null) {
  const field = (label: string, value?: string | number | null) =>
    `<div class="field"><span>${label}</span><span class="line">${escapeReportHtml(value)}</span></div>`;
  const date = patient?.registrationDate.replace(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/, "$3/$2/$1");

  return printHtmlDocument(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Patient Registration</title>
    <style>
      @page { size: A4 landscape; margin: 12mm }
      * { box-sizing: border-box }
      body { margin: 0; color: #000; background: white; font: 12pt Arial, sans-serif }
      main { width: 182mm; max-width: 100%; margin: 5mm auto 0 }
      header { text-align: center; margin-bottom: 2mm }
      h1, h2 { margin: 0; font-size: 12pt; line-height: 1.25 }
      h1 { font-size: 13pt }
      .row { display: flex; justify-content: space-between; gap: 3mm }
      .field { display: flex; align-items: baseline; gap: 1mm; min-width: 0; margin-bottom: 1.5mm }
      .row .line { min-width: 0; width: 38mm }
      .line { display: block; flex: 1 1 auto; border-bottom: 1px dashed black; overflow-wrap: anywhere; min-height: 1em }
      .wide .field { display: block }
      table { border-collapse: collapse; width: 100%; table-layout: fixed; margin-top: 4mm }
      th { text-align: left; border-block: 1pt solid black; padding: 1.5mm 2mm }
      th:first-child { width: 30% }
      th + th, td + td { border-left: 1pt solid black }
      td { height: 81mm }
      footer { margin-top: 10mm; text-align: right }
    </style></head><body><main>
    <header><h1>TUHI NIRANKAR</h1><h2>Sant Nirankari Charitable Dispensary</h2></header>
    <div class="row">${field("Regn. No.", patient?.regnNo)}${field("Date", date)}</div>
    <div class="wide">${field("Name of Patient", patient?.patientName)}</div>
    <div class="row">${field("S/o. W/o. D/o.", patient?.guardianName)}${field("Age", patient?.age)}${field("Sex", patient?.gender)}</div>
    <div class="wide">${field("Disease", patient?.disease)}</div>
    <table><thead><tr><th>Date</th><th>Prescription</th></tr></thead><tbody><tr><td></td><td></td></tr></tbody></table>
    <footer>Signature of Doctor</footer>
    </main></body></html>`, printWindow);
}
