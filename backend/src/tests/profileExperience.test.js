jest.mock("../config/database", () => ({ promisePool: { execute: jest.fn(), getConnection: jest.fn() } }));
jest.mock("../utils/logger", () => ({ debug: jest.fn(), warn: jest.fn(), error: jest.fn(), info: jest.fn() }));

const { promisePool } = require("../config/database");
const { updateUserProfile } = require("../services/userService");

beforeEach(() => jest.clearAllMocks());

it.each([["12.34", 12.34], ["60.00", 60], ["0", 0], [undefined, 0]])("passes the supplied or existing experience to the profile procedure for %s", async (experience, expected) => {
  const connection = { query: jest.fn().mockResolvedValue([{ affectedRows: 1 }]), release: jest.fn() };
  promisePool.execute.mockResolvedValue([[[{ total_exp: 0 }]]]);
  promisePool.getConnection.mockResolvedValue(connection);
  await updateUserProfile(1, { experience });
  const procedureArguments = connection.query.mock.calls[0][1];
  expect(procedureArguments[24]).toBe(expected);
});

it.each(["60.01", "12.345", "2.5 years"])("rejects invalid experience %s before a database call", async (experience) => {
  await expect(updateUserProfile(1, { experience })).rejects.toThrow("up to two decimal places");
  expect(promisePool.execute).not.toHaveBeenCalled();
});
