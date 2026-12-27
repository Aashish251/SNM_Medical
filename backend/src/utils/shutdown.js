module.exports = function createShutdown(server, pool, logger, finish = (code) => process.exit(code)) {
  let draining = false;
  return function drain() {
    if (draining) return;
    draining = true;
    const deadline = setTimeout(() => {
      logger.error("HTTP shutdown exceeded 30 seconds");
      finish(1);
    }, 30000);
    deadline.unref();
    server.close(async (error) => {
      let code = 0;
      try {
        if (error) throw error;
        await pool.end();
      } catch (failure) {
        logger.error("Shutdown failed", { error: failure.message });
        code = 1;
      } finally {
        clearTimeout(deadline);
        finish(code);
      }
    });
    server.closeIdleConnections?.();
  };
};
