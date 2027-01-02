jest.mock("mysql2", () => ({ createPool: jest.fn() }));
jest.mock("../utils/logger", () => ({ debug: jest.fn(), info: jest.fn(), error: jest.fn() }));
const mysql = require("mysql2");
const connection = { execute: jest.fn(), release: jest.fn() };
mysql.createPool.mockReturnValue({ on: jest.fn(), promise: () => ({ getConnection: async () => connection }) });
const { testConnection } = require("../config/database");
it("releases a checked-out connection when SELECT fails", async () => {
  connection.execute.mockRejectedValue(new Error("synthetic query failure"));
  await expect(testConnection()).resolves.toBe(false);
  expect(connection.release).toHaveBeenCalledTimes(1);
});
