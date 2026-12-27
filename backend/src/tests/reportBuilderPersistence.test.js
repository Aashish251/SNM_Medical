const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

let directory;
let reports;
let publishedTitle;

beforeEach(async () => {
  // The store resolves its data file relative to the module directory.
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "snm-report-drafts-"));
  const services = path.join(directory, "services");
  await fs.mkdir(services);
  const storePath = path.join(services, "localDataStore.js");
  await fs.copyFile(path.join(__dirname, "../services/localDataStore.js"), storePath);
  jest.resetModules();
  publishedTitle = "Published Samagam";
  jest.doMock("../services/localDataStore", () => require(storePath));
  jest.doMock("../services/websiteContent", () => ({ getPublishedSamagamTitle: async () => publishedTitle }));
  reports = require("../services/reportBuilderService");
});

afterEach(async () => {
  if (directory) await fs.rm(directory, { recursive: true, force: true });
});

const daily = {
  title: "Daily fixture",
  date: "2026-11-21",
  rows: [{ id: "row-1", department: "Clinic", values: [2, 1, 0, 0, 0, 0] }],
};

const registration = {
  title: "Registration fixture",
  dates: ["2026-11-20", "2026-11-21", "2026-11-22"],
  rows: [{ id: "row-2", department: "Clinic", values: [0, 2, 1] }],
};

it("retains both report types after concurrent saves and a fresh module load", async () => {
  await Promise.all([
    reports.saveReportBuilder("daily", daily),
    reports.saveReportBuilder("registration", registration),
  ]);
  jest.resetModules();
  const reopened = require("../services/reportBuilderService");
  await expect(reopened.getReportBuilder("daily")).resolves.toEqual({ ...daily, title: publishedTitle });
  await expect(reopened.getReportBuilder("registration")).resolves.toEqual({ ...registration, title: publishedTitle });
});

it("preserves the last saved draft when a replacement is invalid", async () => {
  await reports.saveReportBuilder("daily", daily);
  await expect(reports.saveReportBuilder("daily", { ...daily, date: "2026-02-30" }))
    .rejects.toMatchObject({ statusCode: 400 });
  await expect(reports.getReportBuilder("daily")).resolves.toEqual({ ...daily, title: publishedTitle });
});

it("reads legacy drafts with the current publication and preserves their rows and dates", async () => {
  const { updateData } = require("../services/localDataStore");
  await updateData((data) => { data.reportBuilders.daily = daily; });
  await expect(reports.getReportBuilder("daily")).resolves.toEqual({ ...daily, title: publishedTitle });
  publishedTitle = "";
  await expect(reports.getReportBuilder("daily")).resolves.toEqual({ ...daily, title: "" });
  publishedTitle = "Next Samagam";
  for (const type of ["daily", "master", "registration"]) {
    await expect(reports.getReportBuilder(type)).resolves.toMatchObject({ title: publishedTitle });
  }
});
