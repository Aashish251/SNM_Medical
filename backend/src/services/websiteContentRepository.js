const { isDeepStrictEqual } = require("node:util");
const { ConflictError } = require("../utils/errorHandler");

const stale = () => new ConflictError("Another editor changed the website content. Reload the latest version before saving.");

async function transaction(pool, work) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const result = await work(db);
    await db.commit();
    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}

// Table and column names are constants. Every value, including free-form
// website text, is a bound parameter.
async function insertRows(db, table, columns, rows) {
  if (!rows.length) return;
  const tuple = "(" + rows[0].map(() => "?").join(",") + ")";
  await db.execute("INSERT INTO " + table + " (" + columns + ") VALUES " +
    rows.map(() => tuple).join(","), rows.flat());
}

async function saveVersion(db, content) {
  if (!content) return null;
  const { contact, activeSamagamId, featuredQuoteId, profileQuotes } = content;
  const [result] = await db.execute(
    "INSERT INTO website_contact (address,phone,email,map_url,active_samagam_id,featured_quote_id) VALUES (?,?,?,?,?,?)",
    [contact.address, contact.phone, contact.email, contact.mapUrl, activeSamagamId, featuredQuoteId]
  );
  const version = result.insertId;
  await insertRows(db, "website_banners", "version_id,sort_order,item_id,image_url,alt,visible",
    content.banners.map((b, i) => [version, i, b.id, b.image, b.alt, b.visible]));
  await insertRows(db, "website_about", "version_id,sort_order,item_id,image_url,title,content",
    content.about.map((a, i) => [version, i, a.id, a.image, a.title, a.content]));
  await insertRows(db, "website_samagams", "version_id,sort_order,item_id,title,subtitle,blood_donation,health_checkups",
    content.samagams.map((s, i) => [version, i, s.id, s.title, s.subtitle, s.bloodDonation, s.healthCheckups]));
  const quotes = content.quotes.map((q, i) => [version, "home", i, q.id, q.text, q.source]);
  if (profileQuotes) {
    for (const slot of ["first", "second"]) {
      quotes.push([version, slot, 0, null, profileQuotes[slot].text, profileQuotes[slot].source]);
    }
  }
  await insertRows(db, "website_quotes", "version_id,placement,sort_order,item_id,quote_text,source", quotes);
  return version;
}

function profilePair(quotes) {
  const pair = {};
  for (const { placement, text, source } of quotes) {
    if (placement === "first" || placement === "second") pair[placement] = { text, source };
  }
  return pair.first && pair.second ? pair : null;
}

// Snapshots never change. A reader keeps seeing the same revision even if a
// different instance publishes while these queries are running.
async function loadVersion(db, id) {
  if (id == null) return null;
  const rows = async (sql) => (await db.execute(sql, [id]))[0];
  const [[contact], banners, about, samagams, quotes] = await Promise.all([
    rows("SELECT address,phone,email,map_url AS mapUrl,active_samagam_id,featured_quote_id FROM website_contact WHERE version_id=?"),
    rows("SELECT item_id AS id,image_url AS image,alt,visible FROM website_banners WHERE version_id=? ORDER BY sort_order"),
    rows("SELECT item_id AS id,image_url AS image,title,content FROM website_about WHERE version_id=? ORDER BY sort_order"),
    rows("SELECT item_id AS id,title,subtitle,blood_donation,health_checkups FROM website_samagams WHERE version_id=? ORDER BY sort_order"),
    rows("SELECT item_id AS id,placement,quote_text AS text,source FROM website_quotes WHERE version_id=? ORDER BY sort_order"),
  ]);
  if (!contact) throw new Error("Website snapshot is missing");
  const { active_samagam_id: activeSamagamId, featured_quote_id: featuredQuoteId, ...details } = contact;
  const profileQuotes = profilePair(quotes);
  return {
    banners: banners.map(b => ({ ...b, visible: Boolean(b.visible) })),
    about,
    samagams: samagams.map(({ id, title, subtitle, blood_donation, health_checkups }) => ({
      id, title, subtitle, bloodDonation: Boolean(blood_donation), healthCheckups: Boolean(health_checkups),
    })),
    quotes: quotes.filter(q => q.placement === "home").map(({ id, text, source }) => ({ id, text, source })),
    ...(profileQuotes && { profileQuotes }),
    contact: details, activeSamagamId, featuredQuoteId,
  };
}

async function append(db, head, operation, editorId) {
  try {
    await db.execute(
      "INSERT INTO website_content_history (revision,operation,editor_id,draft_id,published_id,previous_id,can_restore) VALUES (?,?,?,?,?,?,?)",
      [head.revision, operation, editorId, head.draft, head.published, head.previous, head.canRestore]
    );
  } catch (error) {
    // Two clients reading the same revision can only insert its successor once.
    // The losing transaction also rolls back its newly staged content.
    if (error.code === "ER_DUP_ENTRY") throw stale();
    throw error;
  }
}

const latest = "SELECT published_id FROM website_content_history ORDER BY revision DESC LIMIT 1";

function createWebsiteRepository(pool) {
  return {
    async head() {
      const [[row]] = await pool.execute(
        "SELECT revision,draft_id,published_id,previous_id,can_restore FROM website_content_history ORDER BY revision DESC LIMIT 1"
      );
      if (!row) throw new Error("Website content has not been initialized. Run the website migration.");
      return { revision: row.revision, draft: row.draft_id, published: row.published_id,
        previous: row.previous_id, canRestore: Boolean(row.can_restore) };
    },
    load: id => loadVersion(pool, id),
    async profileQuotes() {
      const [quotes] = await pool.execute(
        "SELECT placement,quote_text AS text,source FROM website_quotes WHERE placement <> 'home' AND version_id=(" + latest + ")"
      );
      return profilePair(quotes);
    },
    async samagamTitle() {
      const [[current]] = await pool.execute(
        "SELECT s.title FROM website_samagams s JOIN website_contact c ON c.version_id=s.version_id AND c.active_samagam_id=s.item_id " +
        "WHERE c.version_id=(" + latest + ")"
      );
      return current?.title ?? "";
    },
    async commit(head, action, editorId, draft) {
      return transaction(pool, async db => {
        const next = { ...head, revision: head.revision + 1 };
        if (action === "draft") next.draft = await saveVersion(db, draft);
        else {
          next.canRestore = true;
          next.previous = head.published;
          next.published = action === "publish" ? head.draft : head.previous;
          if (action === "publish") next.draft = null;
        }
        await append(db, next, action, editorId);
        return next;
      });
    },
    async initialize(state) {
      return transaction(pool, async db => {
        const [existing] = await db.execute("SELECT revision FROM website_content_history LIMIT 1 FOR UPDATE");
        if (existing.length) throw new ConflictError("Website content already exists. Nothing was imported.");
        const head = {
          revision: state.revision,
          draft: await saveVersion(db, state.draft),
          published: await saveVersion(db, state.published),
          previous: await saveVersion(db, state.previous?.content),
          canRestore: state.previous !== null,
        };
        await append(db, head, "import", null);
        // Verify the imported rows before making any of them visible to readers.
        for (const key of ["draft", "published", "previous"]) {
          const expected = key === "previous" ? state.previous?.content ?? null : state[key];
          if (!isDeepStrictEqual(await loadVersion(db, head[key]), expected)) {
            throw new Error("Website import did not round-trip. Rolled back " + key);
          }
        }
        return head;
      });
    },
  };
}

module.exports = { createWebsiteRepository, stale };
