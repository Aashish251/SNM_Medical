import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { EntityListPage } from "./entity-list-page";

it("renders the staff duty list in the header navigation layout without an admin sidebar", () => {
  render(
    <MemoryRouter initialEntries={["/ms-admin/duty-chart"]}>
      <EntityListPage config={{
        title: "Duty Chart", description: "Duty assignments", searchPlaceholder: "Filter duties", searchKey: "name",
        rowActions: "default", deleteConfirmKey: "id", deleteConfirmMessage: () => "Delete duty?",
        statusBadgeMap: new Map(), filters: [], formFields: [], columns: [{ accessorKey: "name", header: "Name" }],
        data: [{ id: "1", name: "Example staff" }], renderDialogs: () => null,
      }} />
    </MemoryRouter>
  );
  expect(screen.getByRole("heading", { name: "Duty Chart" })).toBeTruthy();
  expect(screen.getByRole("cell", { name: "Example staff" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Toggle Sidebar" })).toBeNull();
});
