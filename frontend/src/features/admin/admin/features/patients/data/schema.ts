import type { PatientApiItem } from "../services/patientsApi";

export type PatientGender = "Male" | "Female" | "Other";

export type Patient = {
  id: string;
  regnNo: string;
  patientName: string;
  mobileNumber: string;
  email: string;
  address: string;
  guardianName: string;
  age: number | null;
  gender: PatientGender | null;
  disease: string;
  registrationDate: string;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export function mapApiPatientToPatient(item: PatientApiItem): Patient {
  const genderMap: Record<string, PatientGender> = {
    male: "Male",
    female: "Female",
    other: "Other",
    Male: "Male",
    Female: "Female",
    Other: "Other",
  };

  return {
    id: String(item.id),
    regnNo: item.regnNo || "",
    patientName: item.patientName || "",
    mobileNumber: item.mobileNumber || "",
    email: item.email || "",
    address: item.address || "",
    guardianName: item.guardianName || "",
    age: item.age == null || String(item.age).trim() === "" || !Number.isFinite(Number(item.age)) ? null : Number(item.age),
    gender: genderMap[item.gender ?? ""] ?? null,
    disease: item.disease || "",
    registrationDate: item.date || "",
    createdAt: item.createdAt ? new Date(item.createdAt) : null,
    updatedAt: item.updatedAt ? new Date(item.updatedAt) : null,
  };
}
