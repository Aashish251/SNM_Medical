import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { printPrescription } from "../printPrescription";
import { PatientsActionDialog } from "./patients-action-dialog";

const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("../services/patientsApi", () => ({
  useGetPatientByIdQuery: () => ({}),
  useSavePatientRegistrationMutation: () => [save, {}],
  useUpdatePatientMutation: () => [vi.fn(), {}],
}));
vi.mock("../printPrescription", () => ({ printPrescription: vi.fn(() => true) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

function fillRegistration() {
  const fields = {
    "Patient Name": "Sample Patient", "Mobile Number": "9876543210", Email: "patient@example.test",
    "Father/Spouse": "Sample Guardian", Age: "24", Address: "Test address", Disease: "Review",
  };
  for (const [label, value] of Object.entries(fields)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

it("validates first and prints the registration returned by the server", async () => {
  const close = vi.fn();
  const popup = window;
  const open = vi.spyOn(window, "open").mockReturnValue(popup);
  const saved = { id: 12, regnNo: "OPD-0012", date: "2026-11-28", patientName: "Sample Patient" };
  save.mockReturnValue({ unwrap: vi.fn().mockResolvedValue({ data: saved }) });
  render(<PatientsActionDialog open onOpenChange={close} />);
  const button = screen.getByRole("button", { name: "Save & Print" });
  fireEvent.click(button);
  await screen.findByText("Patient Name is required");
  expect(open).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  fillRegistration();
  fireEvent.click(button);
  await waitFor(() => expect(close).toHaveBeenCalledWith(false));
  expect(save).toHaveBeenCalledOnce();
  expect(printPrescription).toHaveBeenCalledWith(expect.objectContaining({
    id: "12", regnNo: saved.regnNo, registrationDate: saved.date,
  }), popup);
});

it("closes the reserved print window and preserves the form when saving fails", async () => {
  const close = vi.fn();
  const closeWindow = vi.fn();
  vi.spyOn(window, "open").mockReturnValue({ close: closeWindow } as unknown as Window);
  save.mockReturnValue({ unwrap: vi.fn().mockRejectedValue(new Error("Save failed")) });
  render(<PatientsActionDialog open onOpenChange={close} />);
  fillRegistration();
  fireEvent.click(screen.getByRole("button", { name: "Save & Print" }));
  await waitFor(() => expect(closeWindow).toHaveBeenCalledOnce());
  expect(printPrescription).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  expect(screen.getByDisplayValue("Sample Patient")).toBeTruthy();
});
