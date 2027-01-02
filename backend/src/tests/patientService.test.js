jest.mock("../config/database", () => ({ promisePool: { execute: jest.fn() } }));
const { promisePool } = require("../config/database");
const { createPatientRegistration } = require("../services/patientService");
const input = { regnNo: "TEST-1", date: "2025-01-01", patientName: "Example", mobileNumber: "+91 98765-43210", gender: "Other", address: "Example Road", disease: "Follow-up" };

beforeEach(() => promisePool.execute.mockReset());
it.each(["patientName", "regnNo", "address", "disease"])("rejects whitespace in %s before a query", async (key) => {
  await expect(createPatientRegistration({ ...input, [key]: "  " })).rejects.toThrow(/required/);
  expect(promisePool.execute).not.toHaveBeenCalled();
});
it("stores a validated canonical phone number", async () => {
  promisePool.execute.mockResolvedValueOnce([[]]).mockResolvedValueOnce([{ insertId: 1 }]).mockResolvedValueOnce([[{ id: 1 }]]);
  await createPatientRegistration(input);
  expect(promisePool.execute.mock.calls[1][1][6]).toBe("9876543210");
});
