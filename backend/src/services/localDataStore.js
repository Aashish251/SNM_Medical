const fs = require("fs/promises");
const path = require("path");

const DATA_FILE = path.join(__dirname, "../data/app-data.json");

const DEFAULT_DATA = Object.freeze({
  bloodDrives: [],
  healthDrives: [],
  eligibilityChecks: [],
  patientRegistrations: [],
  dutyCharts: [],
  reportBuilders: {},
});

let writeQueue = Promise.resolve();

function cloneDefaults() {
  return JSON.parse(JSON.stringify(DEFAULT_DATA));
}

function mergeWithDefaults(data = {}) {
  const merged = cloneDefaults();

  return {
    ...merged,
    ...data,
  };
}

async function readSnapshot() {
  let raw;
  try {
    raw = await fs.readFile(DATA_FILE, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return cloneDefaults();
    throw error;
  }
  const data = JSON.parse(raw);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid application data");
  for (const [key, initial] of Object.entries(DEFAULT_DATA)) {
    if (!(key in data)) continue;
    const value = data[key];
    if (!value || typeof value !== "object" || Array.isArray(value) !== Array.isArray(initial)) {
      throw new Error("Invalid collection: " + key);
    }
  }
  return mergeWithDefaults(data);
}

function readData() {
  const read = writeQueue.then(readSnapshot, readSnapshot);
  writeQueue = read.catch(() => undefined);
  return read;
}

async function updateData(mutator) {
  writeQueue = writeQueue.catch(() => undefined).then(async () => {
    const current = await readSnapshot();
    const draft = mergeWithDefaults(current);
    await mutator(draft);
    const finalData = mergeWithDefaults(draft);
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    await fs.writeFile(DATA_FILE, JSON.stringify(finalData, null, 2), "utf8");
    return finalData;
  });

  return writeQueue;
}

function getNextArrayId(items = []) {
  return items.reduce((maxId, item) => {
    const currentId = Number(item.id) || 0;
    return currentId > maxId ? currentId : maxId;
  }, 0) + 1;
}

module.exports = {
  readData,
  updateData,
  getNextArrayId,
};
