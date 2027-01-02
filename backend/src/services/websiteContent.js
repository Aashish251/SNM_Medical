const { promisePool } = require("../config/database");
const { createWebsiteRepository } = require("./websiteContentRepository");
const { createContentStore } = require("./websiteContentStore");

const repository = createWebsiteRepository(promisePool);
const store = createContentStore(repository);

module.exports = { store, getPublishedSamagamTitle: () => repository.samagamTitle() };
