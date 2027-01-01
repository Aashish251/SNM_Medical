/**
 * File Upload Configuration using Multer
 * --------------------------------------
 * Handles uploads for:
 * - Profile Images  →  uploads/profile/
 * - Certificates    →  uploads/certificates/
 * - Others          →  uploads/others/
 */

const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { randomUUID } = require("node:crypto");
const logger = require("../utils/logger");

// Temporary directory for local storage
const TEMP_UPLOAD_DIR = path.join(__dirname, "../../temp");

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

// Ensure temp directory exists
ensureDir(TEMP_UPLOAD_DIR);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // All files go to temp folder
    cb(null, TEMP_UPLOAD_DIR);
  },

  filename: (req, file, cb) => {
    const filename = randomUUID();
    // A validated file is moved or removed by storage. Discard leftover staging files.
    const cleanup = () => fs.promises.rm(path.join(TEMP_UPLOAD_DIR, filename), { force: true })
      .catch(() => logger.warn('Temporary upload cleanup failed'));
    req.res.once('close', cleanup);
    cb(null, filename);
  }
});

const fileFilter = (req, file, cb) => {
  const allowed = file.fieldname === "certificate" ? [".jpg", ".jpeg", ".png", ".pdf"] : [".jpg", ".jpeg", ".png"];
  const ext = path.extname(file.originalname).toLowerCase();

  if (!allowed.includes(ext)) {
    logger.warn("Invalid file upload attempt", { ext });
    return cb(new Error("Invalid file type"));
  }

  cb(null, true);
};

const createUpload = (fileSize) => multer({
  storage,
  fileFilter,
  limits: { files: 2, fields: 50, fieldSize: 65536, parts: 52, fileSize }
});

module.exports = createUpload(5 * 1024 * 1024);
module.exports.registrationUpload = createUpload(2 * 1024 * 1024);

