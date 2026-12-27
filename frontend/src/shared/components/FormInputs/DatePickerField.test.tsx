import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { describe, it, expect, vi } from "vitest";
import { DatePickerField } from "./DatePickerField";

function Example({ save }: { save: (data: { date: string }) => void }) {
  const form = useForm({ defaultValues: { date: "2025-01-14T12:00:00Z" } });
  return <form onSubmit={(event) => { void form.handleSubmit(save)(event); }}><DatePickerField name="date" label="Visit date" control={form.control} toYear={2026} /><button type="submit">Save</button></form>;
}

describe("manual visit dates", () => {
  it.each(["15", "31022025", "01012029"])("rejects %s without sending the previous date", async (typed) => {
    const save = vi.fn<(data: { date: string }) => void>();
    render(<Example save={save} />);
    fireEvent.change(screen.getByLabelText("Visit date"), { target: { value: typed } });
    fireEvent.click(screen.getByText("Save"));
    expect(await screen.findByText(/Enter an available date/)).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });
  it("submits a valid replacement", async () => {
    const save = vi.fn<(data: { date: string }) => void>();
    render(<Example save={save} />);
    fireEvent.change(screen.getByLabelText("Visit date"), { target: { value: "09032025" } });
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(new Date(save.mock.calls[0][0].date).getDate()).toBe(9);
  });
});
