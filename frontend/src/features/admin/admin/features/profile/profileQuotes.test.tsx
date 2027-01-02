import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { Profile } from "./index";

const { publication } = vi.hoisted(() => ({ publication: vi.fn() }));
vi.mock("@entities/website-content/api", () => ({ usePublishedProfileQuotesQuery: publication }));
vi.mock("@app/store/hooks", () => ({ useAppSelector: () => ({ userDetails: { id: 1 } }) }));
vi.mock("@admin/components/layout/header", () => ({ Header: () => null }));
vi.mock("@features/update-profile/services", () => ({
  useGetUserDetailsQueryQuery: () => ({ data: { data: { fullName: "Test Member", qualificationName: "RN" } } }),
  useUpdateUserProfileMutation: () => [vi.fn(), {}],
}));
vi.mock("@shared/services/commonApi", () => ({
  useGetRegistrationDropdownDataQuery: () => ({}),
  useLazyGetCitiesByStateQuery: () => [vi.fn()],
}));

it("keeps published quotes in the page header and identity card independently", () => {
  const first = { text: "Header quote", source: "Header source" };
  const second = { text: "Card quote", source: "Card source" };
  publication.mockReturnValue({ data: { profileQuotes: { first, second } } });
  const page = () => <MemoryRouter><Profile /></MemoryRouter>;
  const { rerender } = render(page());
  const header = screen.getByRole("heading", { name: "My Profile" }).closest("header");
  const card = screen.getByRole("heading", { name: "Test Member" }).closest('[data-slot="card"]');
  expect(header?.querySelector("blockquote")?.textContent).toContain(first.text);
  expect(header?.querySelector("figcaption")?.textContent).toBe(first.source);
  expect(card?.querySelector("blockquote")?.textContent).toContain(second.text);
  expect(card?.querySelector("figcaption")?.textContent).toBe(second.source);
  expect(screen.getAllByRole("blockquote")).toHaveLength(2);

  publication.mockReturnValue({ data: { profileQuotes: { first: { ...first, text: "" }, second } } });
  rerender(page());
  expect(header?.querySelector("figure")).toBeNull();
  expect(card?.querySelector("blockquote")?.textContent).toContain(second.text);
});
