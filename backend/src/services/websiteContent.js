const path = require("node:path");
const { createContentStore } = require("./websiteContentStore");

const store = createContentStore(process.env.CMS_DATA_DIR || path.resolve(__dirname, "../../var/website-content"));

async function getPublishedSamagamTitle() {
  const content = await store.published();
  return content?.samagams.find((samagam) => samagam.id === content.activeSamagamId)?.title ?? "";
}

module.exports = { store, getPublishedSamagamTitle };
