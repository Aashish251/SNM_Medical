if (require.main === module) require("dotenv").config({ quiet: true });
const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const { validateContent } = require("../src/services/websiteContentValidation");
const { createWebsiteRepository } = require("../src/services/websiteContentRepository");

const root = path.resolve(__dirname, "..");
// Freeze the legacy indices. Banner indices 4–9 are retired posters. Replacing
// those references with public URLs would put them back into the carousel.
const builtins = {
  banner: ["medical-sewa-camp.jpg", "medical-sewa-donation.jpg", "medical-sewa-vision.jpg", "medical-sewa-dispensary.jpg"],
  about: ["babaji.jpg", "blood_donation.jpg", "snmd.jpg", "snm1.png", "Healthcheckup.png"],
};
const contentFile = () => path.join(process.env.CMS_DATA_DIR || path.join(root, "var/website-content"), "content.json");

function snapshots(state) {
  return [state.published, state.draft, state.previous?.content].filter(Boolean);
}

function checkSource(state) {
  if (!Number.isSafeInteger(state?.revision) || state.revision < 0 ||
      !("draft" in state) || !("published" in state) ||
      (state.previous !== null && (!state.previous || !Object.hasOwn(state.previous, "content")))) {
    throw new Error("Invalid content file. Check the revision and saved versions.");
  }
  for (const item of [state.published, state.draft, state.previous?.content ?? null]) {
    if (item !== null && !isDeepStrictEqual(item, validateContent(item))) {
      throw new Error("The saved website content needs review before import.");
    }
  }
}

async function planImages(state) {
  const files = new Map();
  for (const snapshot of snapshots(state)) {
    for (const { image } of [...snapshot.banners, ...snapshot.about]) {
      if (files.has(image) || image.startsWith("https://")) continue;
      let file, prefix;
      if (image.startsWith("builtin:")) {
        const [, kind, index] = image.split(":");
        const name = builtins[kind][index];
        if (!name) continue;
        file = path.join(root, "../frontend/public/img", name);
        prefix = "cms-" + kind + "-" + index;
      } else {
        file = path.resolve(root, process.env.UPLOAD_DIR || "uploads", "website", path.basename(image));
        prefix = "cms-upload";
      }
      const bytes = await fs.readFile(file);
      const header = bytes.subarray(0, 8).toString("hex");
      if (bytes.length > 5 * 1024 * 1024 || !(header.startsWith("ffd8ff") || header === "89504e470d0a1a0a")) {
        throw new Error("Invalid or oversized image in the migration source.");
      }
      const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 32);
      files.set(image, { file, publicId: prefix + "-" + digest });
    }
  }
  return files;
}

async function migrateImages(source, files, cloudinary) {
  const state = JSON.parse(JSON.stringify(source));
  const urls = new Map();
  for (const [ref, { file, publicId }] of files) {
    // Stable IDs make a retry safe after a partial upload. Never call the
    // temporary-upload helper here: it removes its source after success.
    const result = await cloudinary.uploader.upload(file, {
      public_id: publicId, folder: "snm_medical/website", overwrite: false, resource_type: "image",
    });
    if (!result.secure_url || result.public_id !== "snm_medical/website/" + publicId) {
      throw new Error("Unexpected Cloudinary image response.");
    }
    urls.set(ref, result.secure_url);
  }
  for (const item of snapshots(state)) {
    for (const row of [...item.banners, ...item.about]) row.image = urls.get(row.image) ?? row.image;
  }
  checkSource(state);
  return state;
}

async function createTables(pool) {
  const sql = await fs.readFile(path.join(root, "migrations/20270102-website-content.sql"), "utf8");
  for (const statement of sql.split(";")) {
    if (statement.trim()) await pool.query(statement);
  }
}

async function migrate(pool, source, files, cloudinary) {
  await createTables(pool);
  const [existing] = await pool.execute("SELECT revision FROM website_content_history ORDER BY revision DESC LIMIT 1");
  if (existing.length) {
    console.log("Already initialized at revision %d. Skipping uploads and import.", existing[0].revision);
    return;
  }
  const state = await migrateImages(source, files, cloudinary);
  const repo = createWebsiteRepository(pool);
  const head = await repo.initialize(state);
  for (const key of ["draft", "published", "previous"]) {
    const expected = key === "previous" ? state.previous?.content ?? null : state[key];
    if (!isDeepStrictEqual(await repo.load(head[key]), expected)) throw new Error("Verification failed for " + key);
  }
  console.log("Imported and verified website content at revision %d.", head.revision);
}

async function main(args) {
  if (args.some(a => !["--apply", "--empty"].includes(a))) throw new Error("Expected --apply or --empty.");
  const source = args.includes("--empty")
    ? { revision: 0, draft: null, published: null, previous: null }
    : JSON.parse(await fs.readFile(contentFile(), "utf8"));
  checkSource(source);
  const files = await planImages(source);
  console.log("Revision %d, %d saved versions, %d unique images to upload.", source.revision, snapshots(source).length, files.size);
  if (!args.includes("--apply")) {
    console.log("Dry run only. No database or Cloudinary changes.");
    return;
  }
  const { cloudinary, isCloudinaryConfigured } = require("../src/config/cloudinary");
  if (files.size && !isCloudinaryConfigured()) throw new Error("Configure Cloudinary before importing website photos.");
  const { promisePool } = require("../src/config/database");
  try {
    await migrate(promisePool, source, files, cloudinary);
  } finally {
    await promisePool.end();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => {
    console.error("Website migration failed.", error.code || error.http_code || error.message);
    process.exitCode = 1;
  });
}

module.exports = { checkSource, planImages, migrate, createTables };
