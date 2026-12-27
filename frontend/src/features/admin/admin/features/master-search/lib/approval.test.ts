import { expect, it } from "vitest";
import { normalizeSearchResponse } from "@shared/services/masterSearchApi";
import { toMasterSearchUser } from "./mappers";

it.each([
  [0, "pending"], ["0", "pending"], ["NO", "pending"], [false, "pending"],
  [1, "approved"], ["1", "approved"], ["YES", "approved"], [true, "approved"],
  [null, "pending"],
])("maps the search approval flag %j to %s", (flag, status) => {
  const response = normalizeSearchResponse({
    status: true, message: "", data: [{ id: 1, regId: "1", title: "", fullName: "Test User",
      mobileNo: "", isDeleted: 0, isApproved: flag }],
  });
  expect(toMasterSearchUser(response.data[0]).status).toBe(status);
});
