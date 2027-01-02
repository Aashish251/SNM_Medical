import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DutyChartDialog } from "./DutyChartDialog";

const { publication } = vi.hoisted(() => ({ publication: vi.fn((): unknown => ({})) }));
vi.mock("@entities/website-content/api", () => ({ usePublishedWebsiteQuery: publication }));
vi.mock("../../master/services/masterDataApi", () => ({
  useGetMasterRecordsQuery: () => ({
    data: { data: { items: [{ id: 2, value: "North" }, { id: 3, value: "South" }] } },
  }),
}));
afterEach(() => { cleanup(); publication.mockReset(); });

vi.mock("../data/records", () => ({
  useDutyStaffOptions: () => [{ id: 1, value: "Example", label: "Example", contact: "9876543210" }],
  shiftOptions: [{ value: "Morning", label: "Morning" }],
  dutyStatusOptions: [{ value: "assigned", label: "Assigned" }],
}));
it("preselects the saved location and keeps an edited duty open on a conflict", async () => {
  const close = vi.fn();
  const submit = vi.fn().mockRejectedValue({ status: 409, data: { message: "Location conflict" } });
  render(<DutyChartDialog open onOpenChange={close} mode="edit" onSubmit={submit}
    departmentOptions={[{ label: "Clinic", value: "Clinic" }]} currentRow={{ id: "synthetic", year: 2025, createdAt: "", updatedAt: "", chartId: 1, entryId: 1, title: "Event", date: "2025-01-01", department: "Clinic", sewaLocationId: 2, sewaLocation: "North", shift: "Morning", name: "Example", contact: "9876543210", regId: 1, status: "assigned" }} />);
  expect(screen.getByText("Event").tagName).toBe("DD");
  expect(screen.getByDisplayValue<HTMLInputElement>("2025-01-01").readOnly).toBe(true);
  fireEvent.click(screen.getByText("North"));
  fireEvent.click(screen.getByTitle("South"));
  fireEvent.click(screen.getByRole("button", { name: "Update Duty" }));
  expect(await screen.findByText("Location conflict")).toBeTruthy();
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ sewaLocationId: "3" }));
  expect(submit).toHaveBeenCalledOnce();
  expect(close).not.toHaveBeenCalled();
});

it("uses the published current Samagam for a new duty without resetting fields when content arrives", async () => {
  const submit = vi.fn();
  const props = { open: true, mode: "add" as const, onOpenChange: vi.fn(), onSubmit: submit,
    departmentOptions: [{ label: "Clinic", value: "Clinic" }] };
  const { rerender } = render(<DutyChartDialog {...props} />);
  expect(Array.from(screen.getByRole("dialog").querySelectorAll("form label"), (label) => label.textContent))
    .toEqual(["Seva Location", "Department", "Date", "Shift", "Staff Name", "Contact Number"]);
  const add = screen.getByRole("button", { name: "Add Duty" });
  expect(add.hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByText("Type to search department..."));
  fireEvent.click(screen.getByTitle("Clinic"));
  fireEvent.click(screen.getByText("Type to search staff name..."));
  fireEvent.click(screen.getByTitle("Example"));
  publication.mockReturnValue({ data: { content: { activeSamagamId: null, samagams: [] } } });
  rerender(<DutyChartDialog {...props} />);
  expect(screen.getByRole("status").textContent).toContain("Website Content");
  expect(add.hasAttribute("disabled")).toBe(true);
  publication.mockReturnValue({ data: { content: { activeSamagamId: "current", samagams: [
    { id: "past", title: "Past event" }, { id: "current", title: "Current event" },
  ] } } });
  rerender(<DutyChartDialog {...props} />);
  expect(screen.getByText("Current event").tagName).toBe("DD");
  fireEvent.click(add);
  expect(await screen.findByText("Seva Location is required")).toBeTruthy();
  expect(submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Select Seva Location"));
  fireEvent.change(screen.getByPlaceholderText(/Search Select Seva Location/), { target: { value: "nor" } });
  expect(screen.queryByTitle("South")).toBeNull();
  fireEvent.click(screen.getByTitle("North"));
  fireEvent.click(add);
  await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({
    department: "Clinic", name: "Example", sewaLocationId: "2",
  })));
  expect(submit.mock.calls[0][0]).not.toHaveProperty("title");
});
