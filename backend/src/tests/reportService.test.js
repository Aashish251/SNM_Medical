jest.mock("../config/database", () => ({ promisePool: { getConnection: jest.fn() } }));
jest.mock("../services/localDataStore", () => ({ readData: jest.fn() }));
jest.mock("../services/websiteContent", () => ({ getPublishedSamagamTitle: jest.fn() }));
const { getPublishedSamagamTitle } = require("../services/websiteContent");
const { promisePool } = require("../config/database");
const { readData } = require("../services/localDataStore");
const { getRegistrationReport, getDailyReport, getMasterReport } = require("../services/reportService");
const connection = { execute: jest.fn(), release: jest.fn() };
const date = "2025-05-01";
beforeEach(() => {
  jest.clearAllMocks();
  getPublishedSamagamTitle.mockResolvedValue("Current Samagam");
  promisePool.getConnection.mockResolvedValue(connection);
  readData.mockResolvedValue({ patientRegistrations: [] });
  connection.execute.mockImplementation(async (sql) => {
    if (sql.startsWith("CALL")) return [[[]]];
    if (sql.includes("COUNT(*)")) return [[{ registration_date: date, sewa_location_id: 1, total: 101 }]];
    return [Array.from({ length: 100 }, (_, i) => ({ reg_id: i + 1 }))];
  });
});
it("omits the unused department query and binds both ends of the date interval", async () => {
  const report = await getRegistrationReport({ date });
  expect(connection.execute).toHaveBeenCalledTimes(2);
  expect(connection.execute.mock.calls[1][1]).toEqual([date, date]);
  expect(report.totals.grandTotal).toBe(101);
});
it("discloses the size of the drill-down", async () => {
  const report = await getRegistrationReport({ date, includeRecords: true });
  expect(report.records).toHaveLength(100);
  expect(report).toMatchObject({ recordsTotal: 101, recordsTruncated: true });
});
it("reports an unavailable data source and releases the connection", async () => {
  readData.mockRejectedValueOnce(new Error("unavailable"));
  await expect(getRegistrationReport({ date })).rejects.toThrow("unavailable");
  expect(connection.release).toHaveBeenCalledTimes(1);
});

it.each([getRegistrationReport, getDailyReport, getMasterReport])("uses the CMS heading even when a legacy client supplies a title", async (load) => {
  const report = await load({ date, title: "Old event" });
  expect(report.title).toBe("Current Samagam");
  if (load === getDailyReport) {
    expect(report.reportTitle).toBe(report.title);
    expect(report.date).toBe(date);
  }
});
