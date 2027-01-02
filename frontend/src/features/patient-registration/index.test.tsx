import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import PatientRegistration from "./index";

vi.mock("./services", () => ({ useRegisterPatientMutation: () => [vi.fn()] }));

afterEach(cleanup);

it("marks and validates the required patient details while accepting an age of zero", async () => {
  render(<PatientRegistration />);
  const fields = ["Mobile Number", "Age", "Disease / Symptoms"];
  for (const field of fields) {
    expect(screen.getByText(field, { selector: "label" }).textContent).toContain("*");
  }
  fireEvent.click(screen.getByRole("button", { name: "Submit" }));
  for (const field of fields) {
    expect(await screen.findByText(field + " is required")).toBeTruthy();
  }
  fireEvent.change(screen.getByPlaceholderText("Enter age"), { target: { value: "0" } });
  await waitFor(() => expect(screen.queryByText("Age is required")).toBeNull());
});
