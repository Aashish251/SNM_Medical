const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { spawnSync } = require("node:child_process");

// File-route tests create uploads relative to the source directory.
const root = path.resolve(__dirname, "..");
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "snm-tests-"));
try {
  fs.cpSync(path.join(root, "src"), path.join(directory, "src"), {
    recursive: true,
    filter: (file) => path.relative(path.join(root, "src"), file) !== "data",
  });
  fs.copyFileSync(path.join(root, "package.json"), path.join(directory, "package.json"));
  for (const relative of ["migrations/20270102-website-content.sql", "scripts/migrate-website.js"]) {
    fs.mkdirSync(path.join(directory, path.dirname(relative)), { recursive: true });
    fs.copyFileSync(path.join(root, relative), path.join(directory, relative));
  }
  fs.symlinkSync(path.join(root, "node_modules"), path.join(directory, "node_modules"), "junction");
  const result = spawnSync(process.execPath, ["--experimental-vm-modules", require.resolve("jest/bin/jest"), "--runInBand", ...process.argv.slice(2)], {
    cwd: directory, stdio: "inherit", env: { ...process.env, NODE_ENV: "test", DB_HOST: "127.0.0.1", DB_PORT: "1", DB_USER: "synthetic", DB_PASSWORD: "synthetic", JWT_SECRET: randomBytes(32).toString("hex"), DOTENV_CONFIG_PATH: path.join(directory, ".env") },
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
