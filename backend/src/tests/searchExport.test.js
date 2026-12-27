const request = require("supertest");
const express = require("express");
const ExcelJS = require("exceljs");
jest.mock("../services/searchService", () => ({ masterSearch: jest.fn() }));
const { masterSearch } = require("../services/searchService");
const { exportSearch } = require("../controllers/searchController");
const app = express();
app.use(express.json());
app.post("/export", exportSearch);
it.each([{ rows: [] }, { rows: [{ fullName: "Example" }] }])("returns a readable workbook for %j", async ({ rows }) => {
  masterSearch.mockResolvedValue({ data: rows });
  const res = await request(app).post("/export").send({}).buffer(true).parse((stream, done) => {
    const chunks = [];
    stream.on("data", chunk => chunks.push(chunk));
    stream.on("end", () => done(null, Buffer.concat(chunks)));
  });
  expect(res.status).toBe(200);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(res.body);
  expect(workbook.getWorksheet("Master Search").rowCount).toBe(rows.length ? 2 : 0);
});
