jest.mock("../config/database", () => ({ promisePool: { execute: jest.fn() } }));
const { promisePool } = require("../config/database");
const { getUserProfile } = require("../services/userService");

it("binds legacy procedure aliases, saved dates and protected certificate for the requested user", async () => {
  promisePool.execute.mockResolvedValueOnce([[[{
    REG_ID: 23, name: "Fixture Member", dateOfBirth: new Date(1998, 0, 23),
    gender: "Female", qualificationId: 8, departmentName: "Nurses", shiftTime: "Evening",
    CITY_NAME: "Pune", samagamHeldIn: "Delhi", joinedDate: "2025-04-10", certificateDocPath: "private.pdf",
  }]]]);
  const profile = await getUserProfile(23);
  expect(profile).toMatchObject({ id: 23, fullName: "Fixture Member", gender: 2, dateOfBirth: "1998-01-23",
    qualificationId: 8, departmentName: "Nurses", shiftTimeId: 0, shiftTime: "Evening",
    cityName: "Pune", samagamHeldIn: "Delhi", joinedDate: "2025-04-10", certificate: "/api/files/view?regId=23" });
  expect(promisePool.execute).toHaveBeenCalledWith("CALL sp_get_user_profile(?)", [23]);
});
