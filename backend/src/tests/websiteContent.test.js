const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const request = require("supertest");
const express = require("express");
const { createContentStore } = require("../services/websiteContentStore");
const { validateContent } = require("../services/websiteContentValidation");
const { issueSession } = require("../services/session");
const { promisePool } = require("../config/database");
jest.mock("../config/database", () => ({ promisePool: { execute: jest.fn() } }));
jest.mock("../config/cloudinary", () => ({ isCloudinaryConfigured: () => false }));

const initial = {
  banners: [{ id: "first", image: "builtin:banner:0", alt: "Camp entrance", visible: true },
    { id: "hidden", image: "builtin:banner:1", alt: "Hidden slide", visible: false }],
  about: [{ id: "care", title: "Our team", image: "builtin:about:0", content: "Volunteer care." }],
  contact: { address: "Demo road", phone: "+91 00000 00000", email: "editor@example.test", mapUrl: "" },
  samagams: [{ id: "event", title: "Samagam", subtitle: "", bloodDonation: true, healthCheckups: false }],
  quotes: [{ id: "quote", text: "A featured quote", source: "" }, { id: "other", text: "Unused quote", source: "" }],
  activeSamagamId: "event", featuredQuoteId: "quote",
};
const root = "/api/website-content";
const admin = { reg_id: 1, user_type: "admin", login_id: "cms-admin", password: "fixture" };
const staff = { reg_id: 2, user_type: "ms", login_id: "cms-staff", password: "fixture" };
let directory, app;
const oldDirectory = process.env.CMS_DATA_DIR;
const oldUploads = process.env.UPLOAD_DIR;
beforeAll(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "snm-cms-test-"));
  process.env.CMS_DATA_DIR = directory;
  process.env.UPLOAD_DIR = path.join(directory, "uploads");
  promisePool.execute.mockImplementation(async (_sql, [id]) => [[admin, staff].filter((user) => user.reg_id === id)]);
  app = express();
  app.use(express.json());
  app.use(root, require("../routes/websiteContent"));
  app.use(require("../middlewares/error"));
});
beforeEach(async () => {
  await fs.rm(path.join(directory, "content.json"), { force: true });
});
afterAll(async () => {
  for (const [key, old] of [["CMS_DATA_DIR", oldDirectory], ["UPLOAD_DIR", oldUploads]]) {
    if (old === undefined) delete process.env[key];
    else process.env[key] = old;
  }
  await fs.rm(directory, { recursive: true, force: true });
});
const auth = (req, account = admin) => req.set("Authorization", "Bearer " + issueSession(account));

test.each([["get", ""], ["get", "/profile-quotes"], ["put", "/draft"], ["post", "/publish"], ["post", "/restore"], ["post", "/images"]])(
  "%s /admin%s requires an administrator", async (method, suffix) => {
    const url = root + "/admin" + suffix;
    expect((await request(app)[method](url)).status).toBe(401);
    expect((await auth(request(app)[method](url), staff)).status).toBe(403);
  });

test("public readers only see published selections, and rollback preserves an independent draft", async () => {
  const { getPublishedSamagamTitle } = require("../services/websiteContent");
  const pub = () => request(app).get(root);
  const update = (action, revision, content) => auth(request(app)[action === "draft" ? "put" : "post"](root + "/admin/" + action)).send({ revision, content });
  expect((await pub()).body).toEqual({ content: null });
  expect((await update("publish", 0)).status).toBe(400);
  expect((await update("draft", 0, initial)).body.draft).toEqual(initial);
  expect(await getPublishedSamagamTitle()).toBe("");
  expect((await pub()).body.content).toBeNull();
  expect((await update("publish", 0)).status).toBe(409);
  expect((await update("publish", 1)).body.canRestore).toBe(true);
  const live = (await pub()).body.content;
  expect(live.quotes.map((q) => q.id)).toEqual(["quote"]);
  expect(live.banners.map((b) => b.id)).toEqual(["first"]);
  expect(live.samagams[0].title).toBe("Samagam");
  expect(await getPublishedSamagamTitle()).toBe("Samagam");
  expect((await createContentStore(directory).editor()).published).toEqual(initial);
  const next = { ...initial, contact: { ...initial.contact, address: "Next road" } };
  await update("draft", 2, next);
  expect((await update("restore", 3)).body.draft).toEqual(next);
  expect(await getPublishedSamagamTitle()).toBe("");
  expect((await pub()).body.content).toBeNull();
  await update("publish", 4);
  expect((await pub()).body.content.contact.address).toBe("Next road");
});

test("concurrent saves reject stale edits", async () => {
  const store = createContentStore(path.join(directory, "parallel"));
  const results = await Promise.allSettled([1, 2].map(() => store.update("draft", { revision: 0, content: initial })));
  expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(results.find((r) => r.status === "rejected").reason.statusCode).toBe(409);
  expect((await store.editor()).revision).toBe(1);
});

test("publishes two profile quotes separately from the homepage, preserves them for older clients and restores the previous pair", async () => {
  const editor = (await auth(request(app).get(root + "/admin"))).body;
  let revision = editor.revision;
  async function change(action, content) {
    const response = await auth(request(app)[action === "draft" ? "put" : "post"](root + "/admin/" + action)).send({ revision, content });
    expect(response.status).toBe(200);
    revision = response.body.revision;
    return response.body;
  }
  const read = async () => (await auth(request(app).get(root + "/admin/profile-quotes")).expect(200)).body.profileQuotes;
  expect(await read()).toBeNull();
  const profileQuotes = { first: { text: "First profile quote", source: "Team" }, second: { text: "दूसरा विचार", source: "" } };
  await change("draft", { ...initial, profileQuotes });
  expect(await read()).toBeNull();
  await change("publish");
  expect(await read()).toEqual(profileQuotes);
  const publicContent = (await request(app).get(root)).body.content;
  expect(publicContent).not.toHaveProperty("profileQuotes");
  expect(publicContent.quotes.map((q) => q.id)).toEqual(["quote"]);
  const cleared = { ...profileQuotes, first: { text: "", source: "" } };
  await change("draft", { ...initial, profileQuotes: cleared });
  expect((await change("draft", initial)).draft.profileQuotes).toEqual(cleared);
  expect(await read()).toEqual(profileQuotes);
  await change("publish");
  expect(await read()).toEqual(cleared);
  await change("restore");
  expect(await read()).toEqual(profileQuotes);
});

test.each([
  { featuredQuoteId: "missing" }, { banners: [initial.banners[0], initial.banners[0]] },
  { banners: [{ ...initial.banners[0], image: "/uploads/profile/private.jpg" }] },
  { contact: { ...initial.contact, mapUrl: "https://example.test/map" } },
  { samagams: [{ ...initial.samagams[0], title: "  " }] },
  { profileQuotes: null },
  { profileQuotes: { first: { text: "Only one slot", source: "" } } },
  { profileQuotes: { first: { text: "a".repeat(1201), source: "" }, second: { text: "", source: "" } } },
])("rejects invalid selections, images, map URLs and blank titles", (patch) => {
  expect(() => validateContent({ ...initial, ...patch })).toThrow();
});

test("stores verified website images under their own media path and rejects invalid image files", async () => {
  const endpoint = root + "/admin/images";
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
  const result = await auth(request(app).post(endpoint)).attach("image", png, "banner.png");
  expect(result.status).toBe(201);
  expect(result.body.image).toMatch(/^\/uploads\/website\/[\w-]+\.png$/);
  expect(await fs.readFile(path.join(directory, result.body.image))).toEqual(png);
  expect((await auth(request(app).post(endpoint)).attach("image", Buffer.from("text"), "banner.png")).status).toBe(400);
});
