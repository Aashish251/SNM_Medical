jest.mock("fs/promises", () => ({ readFile: jest.fn(), writeFile: jest.fn(), mkdir: jest.fn() }));
const fs = require("fs/promises");
const { readData, updateData } = require("../services/localDataStore");
it.each(["", "null", "[]", "{\"dutyCharts\":{}}"])("rejects damaged data without overwriting it", async (raw) => {
  fs.readFile.mockResolvedValue(raw);
  await expect(updateData(() => {})).rejects.toThrow();
  expect(fs.writeFile).not.toHaveBeenCalled();
});
it("reads a new store without creating a file", async () => {
  fs.readFile.mockRejectedValueOnce(Object.assign(new Error(), { code: "ENOENT" }));
  await expect(readData()).resolves.toMatchObject({ dutyCharts: [] });
  expect(fs.writeFile).not.toHaveBeenCalled();
});

it("waits for a pending write before reading the same store", async () => {
  let finish;
  let writing;
  const started = new Promise(resolve => { writing = resolve; });
  fs.readFile.mockResolvedValue("{}");
  fs.writeFile.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; writing(); }));
  const save = updateData(() => {});
  await started;
  const calls = fs.readFile.mock.calls.length;
  const next = readData();
  await Promise.resolve();
  expect(fs.readFile.mock.calls.length).toBe(calls);
  finish();
  await Promise.all([save, next]);
  expect(fs.readFile.mock.calls.length).toBe(calls + 1);
});
