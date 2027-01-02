import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@shared/components/ui/tooltip";
import type { FormValues } from "@shared/types/CommonType";
import { PersonalDetailsStep } from "./PersonalDetailsStep";

const validDetails = {
  title: "Dr", fullName: "Test User", mobileNo: "9123456789", gender: "1",
  email: "staff@example.test", dateOfBirth: "1990-01-01", age: 36,
  address: "Sample address", stateId: "1", cityId: "1",
};
const available = { available: true, emailExists: false, mobileExists: false };

function renderStep(checkAvailability?: ComponentProps<typeof PersonalDetailsStep>["checkAvailability"]) {
  const nextStep = vi.fn().mockResolvedValue(true);
  function Wizard() {
    const form = useForm<FormValues>({ defaultValues: validDetails });
    return (
      <TooltipProvider>
        <PersonalDetailsStep form={form} cities={[]} citiesLoading={false} reset={() => form.reset()}
          nextStep={nextStep} checkAvailability={checkAvailability} />
      </TooltipProvider>
    );
  }
  render(<Wizard />);
  return nextStep;
}

const clickNext = () => fireEvent.click(screen.getByRole("button", { name: "Next" }));

describe("Personal Details Next button", () => {
  it.each([[true, false], [false, true], [true, true]])(
    "shows the matching fields and stays on the step (email %s, contact %s)",
    async (emailExists, mobileExists) => {
      const check = vi.fn().mockResolvedValue({ available: false, emailExists, mobileExists });
      const advance = renderStep(check);
      clickNext();
      const dialog = await screen.findByRole("dialog", { name: "Registration details already in use" });
      const fields = [emailExists && "email address", mobileExists && "contact number"].filter(Boolean).join(" and ");
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      expect(within(dialog).getByText(`Please change the ${fields} to continue.`)).toBeTruthy();
      await waitFor(() => expect(screen.queryAllByText(/is already registered/)).toHaveLength(Number(emailExists) + Number(mobileExists)));
      expect(Boolean(screen.queryByText("This email is already registered."))).toBe(emailExists);
      expect(Boolean(screen.queryByText("This contact number is already registered."))).toBe(mobileExists);
      expect(check).toHaveBeenCalledWith({ email: validDetails.email, mobileNo: validDetails.mobileNo });
      expect(advance).not.toHaveBeenCalled();
      fireEvent.click(within(dialog).getByRole("button", { name: "Edit details" }));
      const firstField = screen.getByPlaceholderText(mobileExists ? "Enter 10-digit mobile number" : "Enter email address");
      await waitFor(() => expect(document.activeElement).toBe(firstField));
    }
  );

  it("checks corrected details on the next click and then advances", async () => {
    const check = vi.fn()
      .mockResolvedValueOnce({ ...available, available: false, emailExists: true })
      .mockResolvedValueOnce(available);
    const advance = renderStep(check);
    clickNext();
    await screen.findByText("This email is already registered.");
    fireEvent.click(await screen.findByRole("button", { name: "Edit details" }));
    fireEvent.change(screen.getByPlaceholderText("Enter email address"), { target: { value: "new@example.test" } });
    clickNext();
    await waitFor(() => expect(advance).toHaveBeenCalledTimes(1));
    expect(check).toHaveBeenLastCalledWith({ email: "new@example.test", mobileNo: validDetails.mobileNo });
  });

  it("allows retry after a lookup failure", async () => {
    const check = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(available);
    const advance = renderStep(check);
    clickNext();
    expect((await screen.findByRole("alert")).textContent).toContain("Could not verify");
    expect(advance).not.toHaveBeenCalled();
    clickNext();
    await waitFor(() => expect(advance).toHaveBeenCalledTimes(1));
  });

  it("stays on Personal Details if the server omits either duplicate check", async () => {
    const advance = renderStep(vi.fn().mockResolvedValue({ available: true, emailExists: false }));
    clickNext();
    expect((await screen.findByRole("alert")).textContent).toContain("Could not verify");
    expect(advance).not.toHaveBeenCalled();
  });

  it.each([
    ["Enter full name", "A", /at least 2 letters/],
    ["Enter address", "12345", /at least one letter/],
  ])("focuses the invalid field %s before any availability request", async (placeholder, value, message) => {
    const check = vi.fn();
    const advance = renderStep(check);
    const input = screen.getByPlaceholderText(placeholder);
    fireEvent.change(input, { target: { value } });
    clickNext();
    await screen.findByText(message);
    expect(document.activeElement).toBe(input);
    expect(advance).not.toHaveBeenCalled();
    expect(check).not.toHaveBeenCalled();
  });

  it.each([
    ["photo.pdf", 12, /File type not supported/],
    ["photo.png", 2 * 1024 * 1024 + 1, /File size/],
  ])("blocks an invalid profile picture %s on Next", async (name, size, message) => {
    const check = vi.fn();
    const advance = renderStep(check);
    const input = document.querySelector<HTMLInputElement>('input[name="profilePic"]')!;
    const file = new File([new Uint8Array(size)], name);
    const files = Object.create(FileList.prototype, { 0: { value: file }, length: { value: 1 } }) as FileList;
    fireEvent.change(input, { target: { files } });
    clickNext();
    await screen.findByText(message);
    expect(document.activeElement).toBe(input);
    expect(check).not.toHaveBeenCalled();
    expect(advance).not.toHaveBeenCalled();
  });

  it("validates the email format before calling the lookup", async () => {
    const check = vi.fn();
    const advance = renderStep(check);
    fireEvent.change(screen.getByPlaceholderText("Enter email address"), { target: { value: "incomplete" } });
    clickNext();
    await screen.findByText("Enter a valid email address");
    expect(check).not.toHaveBeenCalled();
    expect(advance).not.toHaveBeenCalled();
  });

  it("advances without a lookup on forms that do not request one", async () => {
    const advance = renderStep();
    clickNext();
    await waitFor(() => expect(advance).toHaveBeenCalledTimes(1));
  });
});
