const { BadRequestError } = require("../utils/errorHandler");
const { validateContent } = require("./websiteContentValidation");
const { stale } = require("./websiteContentRepository");

function createContentStore(repository) {
  async function editorState(head) {
    const [draft, published] = await Promise.all([repository.load(head.draft), repository.load(head.published)]);
    return { revision: head.revision, draft, published, canRestore: head.canRestore };
  }

  return {
    async editor() { return editorState(await repository.head()); },
    async publishedProfileQuotes() { return repository.profileQuotes(); },
    async published() {
      const published = await repository.load((await repository.head()).published);
      if (!published) return null;
      return { contact: published.contact, about: published.about,
        activeSamagamId: published.activeSamagamId, featuredQuoteId: published.featuredQuoteId,
        banners: published.banners.filter((b) => b.visible),
        samagams: published.samagams.filter((s) => s.id === published.activeSamagamId),
        quotes: published.quotes.filter((q) => q.id === published.featuredQuoteId) };
    },
    async update(action, body, editorId) {
      if (!Number.isSafeInteger(body?.revision)) throw new BadRequestError("A revision is required.");
      const head = await repository.head();
      if (head.revision !== body.revision) throw stale();
      let draft;
      if (action === "draft") {
        draft = validateContent(body.content);
        // Editors opened before profile quotes were introduced omit the field.
        if (draft.profileQuotes === undefined) {
          const saved = await repository.load(head.draft ?? head.published);
          if (saved?.profileQuotes) draft.profileQuotes = saved.profileQuotes;
        }
      } else if (action === "publish") {
        if (head.draft == null) throw new BadRequestError("Save a draft before publishing.");
      } else if (action === "restore") {
        if (!head.canRestore) throw new BadRequestError("There is no previous publication to restore.");
      } else {
        throw new BadRequestError("Unknown content action.");
      }
      return editorState(await repository.commit(head, action, editorId, draft));
    },
  };
}

module.exports = { createContentStore };
