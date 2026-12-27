const { BadRequestError } = require("../utils/errorHandler");

function requireValue(condition, message) {
  if (!condition) throw new BadRequestError(message);
}

function text(value, label, max, optional = false) {
  requireValue(typeof value === "string" && value.trim().length <= max &&
    (optional || value.trim().length > 0), `Enter ${label} (up to ${max} characters).`);
  return value.trim();
}

function flag(value, label) {
  requireValue(typeof value === "boolean", `Choose a value for ${label}.`);
  return value;
}

function image(value, kind) {
  const builtin = kind === "banner" ? /^builtin:banner:[0-9]$/ : /^builtin:about:[0-4]$/;
  const local = /^\/uploads\/website\/[\w-]+\.(?:jpe?g|png)$/i;
  const cloud = /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/(?:v\d+\/)?snm_medical\/website\/[\w-]+\.(?:jpe?g|png)$/i;
  requireValue(typeof value === "string" && value.length <= 600 &&
    (builtin.test(value) || local.test(value) || cloud.test(value)), `Choose an image for each ${kind}.`);
  return value;
}

function collection(items, label, parse) {
  requireValue(Array.isArray(items) && items.length <= 50, `Use up to 50 ${label}.`);
  const ids = new Set();
  return items.map((item) => {
    requireValue(item && typeof item.id === "string" && /^[\w-]{1,80}$/.test(item.id) &&
      !ids.has(item.id), `Each entry in ${label} needs a unique ID.`);
    ids.add(item.id);
    return { id: item.id, ...parse(item) };
  });
}

function selected(id, items, label) {
  requireValue(id === null || items.some((item) => item.id === id), `Select an existing ${label}.`);
  return id;
}

function profileQuote(value, label) {
  requireValue(value && typeof value === "object", `Enter the ${label} profile quote.`);
  return { text: text(value.text, `${label} profile quote`, 1200, true),
    source: text(value.source, `${label} profile quote source`, 180, true) };
}

function validateContent(input) {
  requireValue(input && typeof input.contact === "object" && input.contact, "Enter website contact details.");
  const banners = collection(input.banners, "banners", (b) => ({
    image: image(b.image, "banner"), alt: text(b.alt, "banner image description", 250),
    visible: flag(b.visible, "banner visibility"),
  }));
  const about = collection(input.about, "About items", (a) => ({
    image: image(a.image, "about"), title: text(a.title, "About title", 180),
    content: text(a.content, "About description", 6000),
  }));
  const samagams = collection(input.samagams, "Samagam titles", (s) => ({
    title: text(s.title, "Samagam title", 180), subtitle: text(s.subtitle, "Samagam subtitle", 300, true),
    bloodDonation: flag(s.bloodDonation, "blood donation page"), healthCheckups: flag(s.healthCheckups, "health check-up page"),
  }));
  const quotes = collection(input.quotes, "quotes", (q) => ({
    text: text(q.text, "quote", 1200), source: text(q.source, "quote source", 180, true),
  }));
  const contact = {
    address: text(input.contact.address, "address", 600), phone: text(input.contact.phone, "phone number", 40),
    email: text(input.contact.email, "email address", 254), mapUrl: text(input.contact.mapUrl, "map embed URL", 2000, true),
  };
  requireValue(/^[^\s@<>?#&:]+@[^\s@<>?#&:]+\.[^\s@<>?#&:]+$/u.test(contact.email), "Enter a valid contact email.");
  requireValue(/^\+?[0-9() .-]+$/.test(contact.phone) && /^\d{5,18}$/.test(contact.phone.replace(/\D/g, "")), "Enter a valid contact phone number.");
  requireValue(!contact.mapUrl || /^https:\/\/www\.google\.com\/maps\/embed\?[^\s#]+$/.test(contact.mapUrl),
    "Use the HTTPS Google Maps embed URL from Share > Embed a map, or leave it blank.");
  return { banners, about, samagams, quotes, contact,
    ...(input.profileQuotes !== undefined && { profileQuotes: {
      first: profileQuote(input.profileQuotes?.first, "first"),
      second: profileQuote(input.profileQuotes?.second, "second"),
    } }),
    activeSamagamId: selected(input.activeSamagamId, samagams, "Samagam title"),
    featuredQuoteId: selected(input.featuredQuoteId, quotes, "quote") };
}

module.exports = { validateContent };
