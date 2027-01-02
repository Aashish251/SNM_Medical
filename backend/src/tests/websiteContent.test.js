const request = require("supertest");
const express = require("express");
const { createContentStore } = require("../services/websiteContentStore");
const { createWebsiteRepository } = require("../services/websiteContentRepository");
const { websiteTestPool } = require("./websiteTestPool");
const { validateContent } = require("../services/websiteContentValidation");
const { issueSession } = require("../services/session");
const { promisePool } = require("../config/database");
jest.mock("../config/database", () => ({ promisePool: { execute: jest.fn(), getConnection: jest.fn() } }));
jest.mock("../config/cloudinary", () => ({ isCloudinaryConfigured: () => true, cloudinary: { uploader: { upload: jest.fn() } } }));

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
let pool, app;
const { cloudinary } = require("../config/cloudinary");
const empty = { revision: 0, draft: null, published: null, previous: null };
beforeAll(() => {
  app = express();
  app.use(express.json());
  app.use(root, require("../routes/websiteContent"));
  app.use(require("../middlewares/error"));
});
beforeEach(async () => {
  pool = websiteTestPool();
  promisePool.execute.mockImplementation((sql, params) => sql.includes("website_")
    ? pool.execute(sql, params)
    : Promise.resolve([[admin, staff].filter(user => user.reg_id === params[0])]));
  promisePool.getConnection.mockImplementation(() => pool.getConnection());
  await createWebsiteRepository(pool).initialize(empty);
});
afterEach(() => pool.close());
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
  expect((await createContentStore(createWebsiteRepository(pool)).editor()).published).toEqual(initial);
  const next = { ...initial, contact: { ...initial.contact, address: "Next road" } };
  await update("draft", 2, next);
  expect((await update("restore", 3)).body.draft).toEqual(next);
  expect(await getPublishedSamagamTitle()).toBe("");
  expect((await pub()).body.content).toBeNull();
  await update("publish", 4);
  expect((await pub()).body.content.contact.address).toBe("Next road");
});

test("concurrent saves reject stale edits", async () => {
  const store = createContentStore(createWebsiteRepository(pool));
  const results = await Promise.allSettled([1, 2].map(() => store.update("draft", { revision: 0, content: initial }, 1)));
  expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  expect(results.find((r) => r.status === "rejected").reason.statusCode).toBe(409);
  expect((await store.editor()).revision).toBe(1);
  expect((await pool.execute("SELECT version_id FROM website_contact"))[0]).toHaveLength(1);
  expect((await pool.execute("SELECT editor_id, operation FROM website_content_history WHERE revision=1"))[0])
    .toEqual([{ editor_id: 1, operation: "draft" }]);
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
  const url = "https://res.cloudinary.com/demo/image/upload/v123/snm_medical/website/banner.png";
  cloudinary.uploader.upload.mockResolvedValueOnce({ secure_url: url });
  const result = await auth(request(app).post(endpoint)).attach("image", png, "banner.png");
  expect(result.status).toBe(201);
  expect(result.body.image).toBe(url);
  expect(cloudinary.uploader.upload).toHaveBeenCalledWith(expect.any(String),
    expect.objectContaining({ folder: "snm_medical/website", overwrite: false }));
  cloudinary.uploader.upload.mockRejectedValueOnce(new Error("Unavailable"));
  expect((await auth(request(app).post(endpoint)).attach("image", png, "banner.png")).status).toBe(503);
  expect((await auth(request(app).post(endpoint)).attach("image", Buffer.from("text"), "banner.png")).status).toBe(400);
});


test("imports saved versions without changing the source or duplicating uploaded images", async () => {
  const { migrate, checkSource } = require("../../scripts/migrate-website");
  const fresh = websiteTestPool();
  fresh.query = jest.fn(); // The test pool has already applied the schema.
  const uploader = { upload: jest.fn(async (_, { public_id }) => ({
    public_id: "snm_medical/website/" + public_id,
    secure_url: "https://res.cloudinary.com/demo/image/upload/v1/snm_medical/website/" + public_id + ".jpg",
  })) };
  const original = { ...initial, banners: [...initial.banners, { ...initial.banners[0], id: "retired", image: "builtin:banner:5" }] };
  const source = { revision: 15, draft: original, published: original, previous: { content: initial } };
  const files = new Map([["builtin:banner:0", { file: "banner.jpg", publicId: "cms-banner-0" }]]);
  try {
    checkSource(source);
    await migrate(fresh, source, files, { uploader });
    await migrate(fresh, source, files, { uploader });
    expect(uploader.upload).toHaveBeenCalledTimes(1);
    expect(original.banners[0].image).toBe("builtin:banner:0");
    const store = createContentStore(createWebsiteRepository(fresh));
    const editor = await store.editor();
    expect(editor.revision).toBe(15);
    expect(editor.published.banners[0].image).toContain("res.cloudinary.com");
    expect(editor.published.banners[2].image).toBe("builtin:banner:5");
    expect(editor.draft).toEqual(editor.published);
    const result = await store.update("restore", { revision: 15 }, 1);
    expect(result.published.banners).toHaveLength(2);
    expect(result.draft).toEqual(editor.draft);
  } finally {
    fresh.close();
  }
});
