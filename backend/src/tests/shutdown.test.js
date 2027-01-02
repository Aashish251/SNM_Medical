const createShutdown = require("../utils/shutdown");
it("finishes HTTP requests before closing the pool and drains once", async () => {
  const server = { close: jest.fn(), closeIdleConnections: jest.fn() };
  const pool = { end: jest.fn().mockResolvedValue(undefined) };
  const finish = jest.fn();
  const drain = createShutdown(server, pool, { error: jest.fn() }, finish);
  drain();
  drain();
  expect(server.close).toHaveBeenCalledTimes(1);
  expect(pool.end).not.toHaveBeenCalled();
  await server.close.mock.calls[0][0]();
  expect(pool.end).toHaveBeenCalledTimes(1);
  expect(finish).toHaveBeenCalledWith(0);
});
