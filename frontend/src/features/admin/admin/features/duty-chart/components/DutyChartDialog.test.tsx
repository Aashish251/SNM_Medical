import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DutyChartDialog } from "./DutyChartDialog";

const { publication } = vi.hoisted(() => ({ publication: vi.fn((): unknown => ({})) }));
vi.mock("@entities/website-content/api", () => ({ usePublishedWebsiteQuery: publication }));
afterEach(() => { cleanup(); publication.mockReset(); });

vi.mock("../data/records", () => ({
  useDutyStaffOptions: () => [{ id: 1, value: "Example", label: "Example", contact: "9876543210" }],
  shiftOptions: [{ value: "Morning", label: "Morning" }],
  dutyStatusOptions: [{ value: "assigned", label: "Assigned" }],
}));
it("keeps an edited assignment open on a rejected save", async () => {
  const close = vi.fn();
  const submit = vi.fn().mockRejectedValue({ status: 500, data: { message: "Save failed" } });
  render(<DutyChartDialog open onOpenChange={close} mode="edit" onSubmit={submit}
    departmentOptions={[{ label: "Clinic", value: "Clinic" }]} currentRow={{ id: "synthetic", year: 2025, createdAt: "", updatedAt: "", chartId: 1, entryId: 1, title: "Event", date: "2025-01-01", department: "Clinic", shift: "Morning", name: "Example", contact: "9876543210", regId: 1, status: "assigned" }} />);
  expect(screen.getByText("Event").tagName).toBe("DD");
  expect(screen.getByDisplayValue<HTMLInputElement>("2025-01-01").readOnly).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Update Duty" }));
  expect(await screen.findByText("Save failed")).toBeTruthy();
  expect(submit).toHaveBeenCalledOnce();
  expect(close).not.toHaveBeenCalled();
});

it("uses the published current Samagam for a new duty without resetting fields when content arrives", async () => {
  const submit = vi.fn();
  const props = { open: true, mode: "add" as const, onOpenChange: vi.fn(), onSubmit: submit,
    departmentOptions: [{ label: "Clinic", value: "Clinic" }] };
  const { rerender } = render(<DutyChartDialog {...props} />);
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
  await waitFor(() => expect(submit).toHaveBeenCalledWith(expect.objectContaining({
    department: "Clinic", name: "Example",
  })));
  expect(submit.mock.calls[0][0]).not.toHaveProperty("title");
});
