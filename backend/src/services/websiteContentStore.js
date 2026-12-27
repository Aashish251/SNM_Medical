const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { BadRequestError, ConflictError } = require("../utils/errorHandler");
const { validateContent } = require("./websiteContentValidation");

// One API process owns the content directory. Readers see either complete revision.
function createContentStore(directory) {
  const file = path.join(directory, "content.json");
  let writes = Promise.resolve();

  async function read() {
    try {
      return JSON.parse(await fs.readFile(file, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      return { revision: 0, draft: null, published: null, previous: null };
    }
  }

  function editorState(state) {
    return { revision: state.revision, draft: state.draft, published: state.published,
      canRestore: state.previous !== null };
  }

  async function change(action, body) {
    const state = await read();
    if (!Number.isSafeInteger(body?.revision)) throw new BadRequestError("A revision is required.");
    if (state.revision !== body.revision) throw new ConflictError("Another editor changed the website content. Reload the latest version before saving.");
    if (action === "draft") {
      const draft = validateContent(body.content);
      // Editors opened before profile quotes were introduced omit the field.
      const existingQuotes = (state.draft ?? state.published)?.profileQuotes;
      if (draft.profileQuotes === undefined && existingQuotes) draft.profileQuotes = existingQuotes;
      state.draft = draft;
    } else if (action === "publish") {
      if (!state.draft) throw new BadRequestError("Save a draft before publishing.");
      state.previous = { content: state.published };
      state.published = state.draft;
      state.draft = null;
    } else if (action === "restore") {
      if (!state.previous) throw new BadRequestError("There is no previous publication to restore.");
      const previous = state.previous.content;
      state.previous = { content: state.published };
      state.published = previous;
    } else {
      throw new BadRequestError("Unknown content action.");
    }
    state.revision += 1;
    await fs.mkdir(directory, { recursive: true });
    const temporary = path.join(directory, randomUUID() + ".tmp");
    try {
      await fs.writeFile(temporary, JSON.stringify(state), { flag: "wx", mode: 0o600 });
      await fs.rename(temporary, file);
    } finally {
      await fs.rm(temporary, { force: true });
    }
    return editorState(state);
  }

  return {
    async editor() { return editorState(await read()); },
    async publishedProfileQuotes() { return (await read()).published?.profileQuotes ?? null; },
    async published() {
      const { published } = await read();
      if (!published) return null;
      return { contact: published.contact, about: published.about,
        activeSamagamId: published.activeSamagamId, featuredQuoteId: published.featuredQuoteId,
        banners: published.banners.filter((b) => b.visible),
        samagams: published.samagams.filter((s) => s.id === published.activeSamagamId),
        quotes: published.quotes.filter((q) => q.id === published.featuredQuoteId) };
    },
    update(action, body) {
      const result = writes.then(() => change(action, body));
      writes = result.catch(() => undefined);
      return result;
    },
  };
}

module.exports = { createContentStore };
