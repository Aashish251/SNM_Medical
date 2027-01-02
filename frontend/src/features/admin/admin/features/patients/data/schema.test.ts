import { describe, expect, it } from "vitest";
import { mapApiPatientToPatient } from "./schema";

const record = { id: 1, regnNo: "demo", patientName: "Example", mobileNumber: "", email: "", address: "", guardianName: "", disease: "", age: null, gender: null };

describe("patient demographics", () => {
  it("preserves missing values without assigning a visit date", () => {
    expect(mapApiPatientToPatient(record)).toMatchObject({ age: null, gender: null, createdAt: null, updatedAt: null, registrationDate: "" });
  });
  it("preserves a recorded age of zero", () => {
    expect(mapApiPatientToPatient({ ...record, age: 0, gender: "female" })).toMatchObject({ age: 0, gender: "Female" });
  });
});
