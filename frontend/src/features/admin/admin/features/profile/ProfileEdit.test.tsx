import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { ProfileEdit } from "./ProfileEdit";
import { TooltipProvider } from "@shared/components/ui/tooltip";

const { details, dropdowns, cities } = vi.hoisted(() => ({
  details: vi.fn(), dropdowns: { data: { states: [{ state_id: 5, state_name: "Fixture State" }],
    departments: [{ id: 6, department_name: "Nurses" }], availableDays: [{ id: 7, available_day: "Weekend" }] } },
  cities: { data: { cities: [{ state_id: 5, city_id: 17, city_name: "Fixture City" }] } },
}));
vi.mock("@admin/components/layout/header", () => ({ Header: () => null }));
vi.mock("@app/store/hooks", () => ({ useAppSelector: () => ({ userDetails: { id: 1 } }) }));
vi.mock("@features/update-profile/services", () => ({
  useGetUserDetailsQueryQuery: details, useUpdateUserProfileMutation: () => [vi.fn()],
}));
vi.mock("@shared/services/commonApi", () => ({
  useGetRegistrationDropdownDataQuery: () => ({ data: dropdowns }),
  useGetCitiesByStateQuery: ({ stateId }: { stateId: number }) => ({ currentData: stateId === 5 ? cities : undefined }),
}));

it("hydrates the selected user's fields after loading and resolves a city stored by name", async () => {
  const page = () => <MemoryRouter initialEntries={["/admin/profile/edit?userId=42"]}>
    <TooltipProvider><ProfileEdit /></TooltipProvider>
  </MemoryRouter>;
  details.mockReturnValue({ isLoading: true });
  const { rerender } = render(page());
  details.mockReturnValue({ currentData: { data: { fullName: "Test Member", cityName: "Fixture City", cityId: 0,
    stateId: 5, departmentId: 6, availableDayId: 0, availableDay: "Weekend", gender: 2, title: "Mrs",
    samagamHeldIn: "Delhi", joinedDate: "2025-04-10", certificate: "/api/files/view?regId=42" } } });
  rerender(page());
  expect(details.mock.lastCall?.[0]).toBe(42);
  expect(screen.getByDisplayValue("Test Member")).toBeTruthy();
  expect(screen.getByDisplayValue("Delhi")).toBeTruthy();
  expect(screen.getByDisplayValue("2025-04-10")).toBeTruthy();
  await waitFor(() => {
    const labels = screen.getAllByRole("combobox").map(el => el.textContent);
    expect(labels).toEqual(expect.arrayContaining(["Fixture City", "Fixture State", "Nurses", "Weekend", "Female"]));
  });
  expect(within(document.body).getByRole("button", { name: "Preview certificate" })).toBeTruthy();
});
