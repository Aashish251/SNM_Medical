import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import Register from "./index";
const { retry } = vi.hoisted(() => ({ retry: vi.fn() }));
vi.mock("./hooks/useRegistrationForm", () => ({ useRegistrationForm: () => ({ dropdownLoading: false, dropdownError: true, retryDropdowns: retry }) }));
vi.mock("./services", () => ({ useRegisterUserMutation: () => [vi.fn()] }));
it("offers retry after a registration lookup fails", () => {
  render(<MemoryRouter><Register /></MemoryRouter>);
  expect(screen.getByRole("alert").textContent).toContain("Unable to load");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(retry).toHaveBeenCalledOnce();
});
