import { expect, it, vi } from "vitest";
import { printHtmlDocument } from "../reports-common/reportExportUtils";
import { printPrescription } from "./printPrescription";
import type { Patient } from "./data/schema";

vi.mock("../reports-common/reportExportUtils", async (original) => ({
  ...await original<typeof import("../reports-common/reportExportUtils")>(), printHtmlDocument: vi.fn(),
}));

function printedForm(patient?: Patient) {
  printPrescription(patient);
  const [html] = vi.mocked(printHtmlDocument).mock.lastCall!;
  return new DOMParser().parseFromString(html, "text/html");
}

it("prints the blank dispensary form with space for a handwritten prescription and signature", () => {
  const doc = printedForm();
  expect(doc.querySelector("h1")?.textContent).toBe("TUHI NIRANKAR");
  expect(doc.querySelector("h2")?.textContent).toBe("Sant Nirankari Charitable Dispensary");
  expect(Array.from(doc.querySelectorAll(".field"), x => x.textContent)).toEqual([
    "Regn. No.", "Date", "Name of Patient", "S/o. W/o. D/o.", "Age", "Sex", "Disease",
  ]);
  expect(Array.from(doc.querySelectorAll("th"), x => x.textContent)).toEqual(["Date", "Prescription"]);
  expect(doc.querySelector("tbody")?.textContent).toBe("");
  expect(doc.querySelector("footer")?.textContent).toBe("Signature of Doctor");
});

it("fills only the fields on the form for an individual patient", () => {
  const doc = printedForm({
    id: "9", regnNo: "0009", registrationDate: "2027-01-23", patientName: "Sample <A>",
    guardianName: "Sample & Co", age: 0, gender: null, disease: "Review",
    address: "private address", mobileNumber: "private phone", email: "private email",
    createdAt: null, updatedAt: null,
  });
  expect(Array.from(doc.querySelectorAll(".line"), x => x.textContent)).toEqual([
    "0009", "23/01/2027", "Sample <A>", "Sample & Co", "0", "", "Review",
  ]);
  expect(doc.body.textContent).not.toContain("private");
});
