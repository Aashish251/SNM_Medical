const express = require("express");
const authenticateToken = require("../middlewares/auth");
const { isAdmin } = require("../middlewares/role");
const upload = require("../middlewares/upload");
const { uploadFile } = require("../utils/filePathHelper");
const { BadRequestError } = require("../utils/errorHandler");
const { store } = require("../services/websiteContent");

const router = express.Router();
router.get("/", async (_req, res) => {
  res.set("Cache-Control", "no-cache").json({ content: await store.published() });
});
router.use("/admin", authenticateToken, isAdmin, (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.get("/admin", async (_req, res) => res.json(await store.editor()));
router.get("/admin/profile-quotes", async (_req, res) => res.json({ profileQuotes: await store.publishedProfileQuotes() }));
router.put("/admin/draft", async (req, res) => res.json(await store.update("draft", req.body, req.user.userId)));
router.post("/admin/publish", async (req, res) => res.json(await store.update("publish", req.body, req.user.userId)));
router.post("/admin/restore", async (req, res) => res.json(await store.update("restore", req.body, req.user.userId)));
router.post("/admin/images", (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error && (error.name === "MulterError" || error.message === "Invalid file type")) {
      return next(new BadRequestError("Choose one JPG or PNG image, up to 5 MB."));
    }
    next(error);
  });
}, async (req, res) => {
  if (!req.file) throw new BadRequestError("Choose an image to upload.");
  try {
    res.status(201).json({ image: await uploadFile(req.file, "website") });
  } catch (error) {
    if (error.message === "Invalid file contents") throw new BadRequestError("Choose a valid JPG or PNG image.");
    if (error.message === "Website image storage unavailable") {
      return res.status(503).json({ message: "Website image storage is unavailable. Check Cloudinary and retry." });
    }
    throw error;
  }
});
module.exports = router;
