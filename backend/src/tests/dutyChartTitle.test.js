jest.mock("../services/websiteContent", () => ({ getPublishedSamagamTitle: jest.fn() }));
jest.mock("../services/masterDataService", () => ({ listItems: async () => [{ id: 2, value: "Site A" }] }));
jest.mock("../services/localDataStore", () => ({
  updateData: jest.fn(), getNextArrayId: (items) => items.length + 1,
}));
jest.mock("../config/database", () => ({ promisePool: { execute: jest.fn() } }));

const { getPublishedSamagamTitle } = require("../services/websiteContent");
const { updateData } = require("../services/localDataStore");
const { promisePool } = require("../config/database");
const { createChart, createEntry, updateChart } = require("../services/dutyChartService");

const details = { department: "Clinic", date: "2026-11-28" };

beforeEach(() => {
  const data = { dutyCharts: [] };
  jest.clearAllMocks();
  updateData.mockImplementation((write) => write(data));
  getPublishedSamagamTitle.mockResolvedValue("Published event");
});

it("uses the published title on both create paths, even for clients sending an old title", async () => {
  const chart = await createChart({ ...details, title: "Old client title" });
  expect(chart.title).toBe("Published event");
  promisePool.execute.mockResolvedValue([[{ reg_id: 1, full_name: "Example", mobile_no: "9876543210", is_approved: 1 }]]);
  const saved = await createEntry({ ...details, title: "Another title", regId: 1,
    name: "Example", contact: "9876543210", shift: "Morning", sewaLocationId: 2 });
  expect(saved.chart).toMatchObject({ id: chart.id, title: "Published event" });
});

it("preserves the original title when chart details change after publication changes", async () => {
  const chart = await createChart(details);
  getPublishedSamagamTitle.mockResolvedValue("Next event");
  const updated = await updateChart(chart.id, { ...details, title: "Replacement", department: "Nurses" });
  expect(updated).toMatchObject({ title: "Published event", department: "Nurses" });
});

it.each([createChart, createEntry])("requires a published title before writing a chart or duty", async (create) => {
  getPublishedSamagamTitle.mockResolvedValue("");
  await expect(create({ ...details, title: "Unpublished title" })).rejects.toMatchObject({ statusCode: 409 });
  expect(updateData).not.toHaveBeenCalled();
});
