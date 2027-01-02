import { aboutImages, heroPhotos, images } from "@features/landing-page/config";
import { SNM_SITE_ADDRESS, SNM_SITE_EMAIL, SNM_SITE_PHONE } from "@shared/constants";

export interface Banner { id: string; image: string; alt: string; visible: boolean }
export interface AboutItem { id: string; image: string; title: string; content: string }
export interface Samagam { id: string; title: string; subtitle: string; bloodDonation: boolean; healthCheckups: boolean }
export interface Quote { id: string; text: string; source: string }
export type ProfileQuote = Pick<Quote, "text" | "source">;
export type ProfileQuotes = { first: ProfileQuote; second: ProfileQuote };
export const defaultProfileQuotes: ProfileQuotes = {
  first: { text: "Serving with compassion for a healthier tomorrow.", source: "Medical Sewa 💙" },
  second: { text: "Seva is the true purpose of life.", source: "" },
};
export interface ContactDetails { address: string; phone: string; email: string; mapUrl: string }
export interface WebsiteContent {
  banners: Banner[];
  about: AboutItem[];
  samagams: Samagam[];
  quotes: Quote[];
  profileQuotes?: ProfileQuotes;
  activeSamagamId: string | null;
  featuredQuoteId: string | null;
  contact: ContactDetails;
}
export interface EditorState {
  revision: number;
  draft: WebsiteContent | null;
  published: WebsiteContent | null;
  canRestore: boolean;
}

export const defaultContent: WebsiteContent = {
  banners: heroPhotos.map((_, i) => ({
    id: `banner-${i}`, image: `builtin:banner:${i}`, alt: `Slide ${i + 1}`, visible: true,
  })),
  about: aboutImages.map((item, i) => ({ ...item, id: `about-${i}`, image: `builtin:about:${i}` })),
  samagams: [], quotes: [], activeSamagamId: null, featuredQuoteId: null,
  contact: {
    address: SNM_SITE_ADDRESS, phone: SNM_SITE_PHONE, email: SNM_SITE_EMAIL,
    mapUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3022.215209132828!2d-73.987844924525!3d40.74844047138961!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zNDDCsDQ0JzU0LjQiTiA3M8KwNTknMTQuMiJX!5e0!3m2!1sen!2sus!4v1620000000000!5m2!1sen!2sus",
  },
};

export function bannerPhoto(reference: string) {
  if (reference.startsWith("builtin:banner:")) return heroPhotos[Number(reference.split(":")[2])];
  // Imported slides keep their original descriptions when the saved label is "Slide N".
  const imported = /\/snm_medical\/website\/cms-banner-(\d+)-[a-f0-9]{32}\.jpg$/.exec(reference);
  if (imported) return heroPhotos[Number(imported[1])];
}

export function isRetiredPoster(reference: string) {
  return reference.startsWith("builtin:banner:") && !bannerPhoto(reference);
}

export function imageUrl(reference: string) {
  if (reference.startsWith("builtin:banner:")) return images[Number(reference.split(":")[2])];
  if (reference.startsWith("builtin:about:")) return aboutImages[Number(reference.split(":")[2])]?.image;
  if (reference.startsWith("/uploads/website/")) {
    return (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "") + reference;
  }
  return reference;
}

export function activeSamagam(content: WebsiteContent) {
  return content.samagams.find((s) => s.id === content.activeSamagamId);
}
