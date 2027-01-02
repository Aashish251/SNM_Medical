jest.mock("../services/websiteContent", () => ({ getPublishedSamagamTitle: async () => "Event" }));
jest.mock("../services/localDataStore", () => ({
  readData: jest.fn(), updateData: jest.fn(), getNextArrayId: (items) => items.length + 1,
}));
jest.mock("../config/database", () => ({ promisePool: { execute: jest.fn() } }));

const { readData, updateData } = require("../services/localDataStore");
const { promisePool } = require("../config/database");
const duty = require("../services/dutyChartService");

const input = {
  department: "Clinic", date: "2027-01-02", shift: "Morning",
  regId: 11, name: "Example", contact: "9876543210", sewaLocationId: 2,
};

beforeEach(() => {
  jest.clearAllMocks();
  const data = { dutyCharts: [] };
  readData.mockResolvedValue(data);
  updateData.mockImplementation((write) => write(data));
  promisePool.execute.mockImplementation(async (sql, params) => {
    if (sql.includes("sp_get_sewalocation_by_id")) {
      return [[[
        { id: 2, sewalocation_name: "North" },
        { id: 3, sewalocation_name: "South" },
        { id: 4, sewalocation_name: "Closed", is_deleted: 1 },
      ]]];
    }
    return [[{ reg_id: params[0], full_name: "Example", mobile_no: input.contact, is_approved: 1 }]];
  });
});

it.each([undefined, null, "", 0, "2x", 4, 999])("rejects missing or unavailable location %p", async (sewaLocationId) => {
  await expect(duty.createEntry({ ...input, sewaLocationId })).rejects.toMatchObject({ statusCode: 400 });
  expect(updateData).not.toHaveBeenCalled();
});

it("saves the master name per duty, supports reassignment, and includes locations in listings and exports", async () => {
  const { chart, entry } = await duty.createEntry({ ...input, sewaLocationId: "2", sewaLocation: "Fake" });
  expect(entry).toMatchObject({ sewaLocationId: 2, sewaLocation: "North" });
  const updated = await duty.updateEntry(chart.id, entry.id, { ...input, sewaLocationId: 3 });
  expect(updated).toMatchObject({ sewaLocationId: 3, sewaLocation: "South" });
  await expect(duty.listEntries()).resolves.toMatchObject([{ sewaLocation: "South", sewaLocationId: 3 }]);
  const { content } = await duty.exportChart(chart.id);
  expect(content).toContain('"Seva Location"');
  expect(content).toContain('"South"');
});

it("keeps legacy duties visible and requires a location when edited", async () => {
  const { chart, entry } = await duty.createEntry(input);
  delete entry.sewaLocation;
  delete entry.sewaLocationId;
  await expect(duty.listEntries()).resolves.toMatchObject([{ sewaLocationId: null, sewaLocation: "Unassigned" }]);
  expect((await duty.exportChart(chart.id)).content).toContain('"Unassigned"');
  await expect(duty.updateEntry(chart.id, entry.id, entry)).rejects.toMatchObject({ statusCode: 400 });
  await expect(duty.updateEntry(chart.id, entry.id, input)).resolves.toMatchObject({ sewaLocation: "North" });
});

it("blocks a second location across departments for the same staff, day and shift, including pending duties", async () => {
  await duty.createEntry({ ...input, status: "pending" });
  const other = { ...input, sewaLocationId: 3, department: "Ward" };
  await expect(duty.createEntry({ ...other, date: input.date + "T00:00:00Z", shift: " morning " }))
    .rejects.toMatchObject({ statusCode: 409, message: expect.stringContaining("North") });
  expect((await readData()).dutyCharts).toHaveLength(1);
  await duty.createEntry({ ...other, regId: 12 });
  await duty.createEntry({ ...other, shift: "Evening" });
  await duty.createEntry({ ...other, date: "2027-01-03" });
});

it("checks edits and date changes, and releases the shift when cancelled", async () => {
  const first = await duty.createEntry(input);
  const other = { ...input, sewaLocationId: 3 };
  const later = await duty.createEntry({ ...other, date: "2027-01-03" });
  await expect(duty.updateChart(later.chart.id, input)).rejects.toMatchObject({ statusCode: 409 });
  const second = await duty.createEntry({ ...other, shift: "Evening" });
  await expect(duty.updateEntry(second.chart.id, second.entry.id, other)).rejects.toMatchObject({ statusCode: 409 });
  expect(second.entry.shift).toBe("Evening");
  await duty.updateEntry(first.chart.id, first.entry.id, { ...input, status: "cancelled" });
  await duty.updateEntry(second.chart.id, second.entry.id, other);
  await expect(duty.updateEntry(first.chart.id, first.entry.id, input)).rejects.toMatchObject({ statusCode: 409 });
});
