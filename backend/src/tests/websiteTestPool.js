const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");

// Exercise the repository's real statements in the offline test runner. The
// schema and locking syntax below are the MySQL-specific parts of this fixture.
function websiteTestPool() {
  const db = new DatabaseSync(":memory:");
  const schema = fs.readFileSync(path.resolve(__dirname, "../../migrations/20270102-website-content.sql"), "utf8");
  db.exec(schema.replace(/ ENGINE=InnoDB[^;]+/g, "")
    .replace(/BIGINT UNSIGNED/g, "INTEGER")
    .replace(/ AUTO_INCREMENT/g, "")
    .replace(/ENUM\([^)]+\)/g, "TEXT")
    .replace(/TIMESTAMP\(3\)/g, "TIMESTAMP"));

  let wait = Promise.resolve();
  async function execute(sql, params = []) {
    const statement = db.prepare(sql.replace(" FOR UPDATE", ""));
    const values = params.map(v => typeof v === "boolean" ? Number(v) : v);
    if (sql.startsWith("SELECT")) return [Array.from(statement.all(...values), row => ({ ...row }))];
    try {
      return [{ insertId: statement.run(...values).lastInsertRowid }];
    } catch (error) {
      if (error.message.includes("UNIQUE constraint failed")) error.code = "ER_DUP_ENTRY";
      throw error;
    }
  }
  return {
    execute,
    close: () => db.close(),
    async getConnection() {
      // One connection, like a mysql2 pool with connectionLimit=1.
      const ready = wait;
      let release;
      wait = new Promise(resolve => { release = resolve; });
      await ready;
      return { execute, release, beginTransaction: () => db.exec("BEGIN"),
        rollback: () => db.exec("ROLLBACK"), commit: () => db.exec("COMMIT") };
    },
  };
}

module.exports = { websiteTestPool };
