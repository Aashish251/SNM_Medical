import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@shared/components/ui/button";
import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, Plus, Trash2 } from "lucide-react";
import { bannerPhoto, defaultProfileQuotes, imageUrl, isRetiredPoster, type ProfileQuote, type WebsiteContent } from "@entities/website-content/model";

export type Section = "Banners" | "About" | "Samagam titles" | "Quotes" | "Contact & footer";
const control = "w-full min-w-0 max-w-full rounded-lg border bg-card px-3 py-2.5 text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/60";

function Field({ label, value, update, max, multiline }: {
  label: string; value: string; update: (value: string) => void; max: number; multiline?: boolean;
}) {
  const props = { value, className: control, maxLength: max,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(e.target.value) };
  return <label className="grid min-w-0 gap-1.5 text-sm font-medium">{label}
    {multiline ? <textarea {...props} rows={max > 1200 ? 6 : 3} /> : <input {...props} />}
  </label>;
}

function Check({ label, checked, change }: { label: string; checked: boolean; change: (v: boolean) => void }) {
  return <label className="flex items-center gap-2 text-sm font-medium [&_input]:size-4 [&_input]:accent-brand-primary">
    <input type="checkbox" checked={checked} onChange={(e) => change(e.target.checked)} />{label}
  </label>;
}

type Upload = (file: File, apply: (image: string) => void) => Promise<void>;
function Media({ image, upload, change }: { image: string; upload: Upload; change: (v: string) => void }) {
  return <div className="flex min-w-0 flex-wrap items-center gap-4">
    {image && <img src={imageUrl(image)} alt="" className="max-h-40 w-full rounded-lg bg-muted object-contain sm:w-64" />}
    <label className="grid min-w-0 flex-1 basis-56 gap-2 text-sm font-semibold">
      {image ? "Replace image" : "Upload image"}
      <input className={control + " truncate file:mr-3 file:cursor-pointer file:font-semibold file:text-brand-primary"}
        aria-label={image ? "Replace image" : "Upload image"} type="file" accept=".jpg,.jpeg,.png" onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file, change);
        }} />
      <span className="text-xs font-normal text-slate-600 dark:text-slate-300">JPG or PNG, up to 5 MB</span>
    </label>
  </div>;
}

function Collection<T extends { id: string }>({ items, noun, make, title, change, fields, image, status, retired }: {
  items: T[]; noun: string; make: (id: string) => T; title: (item: T) => string;
  change: (items: T[]) => void; fields: (item: T, patch: (values: Partial<T>) => void) => ReactNode;
  image?: (item: T) => string; status?: (item: T) => string;
  retired?: (item: T) => boolean;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const expandedFields = useRef<HTMLDivElement>(null);
  const added = useRef<string | null>(null);
  useEffect(() => {
    if (expanded && added.current === expanded) {
      expandedFields.current?.querySelector<HTMLElement>("input, textarea")?.focus();
      added.current = null;
    }
  }, [expanded]);
  // Keep retired slots in their original positions when moving active entries.
  const current = items.filter(item => !retired?.(item));
  const archived = items.filter(item => retired?.(item));
  const shown = current.filter(item => status?.(item) === "Visible").length;
  function move(index: number, offset: number) {
    const next = [...items];
    const from = items.indexOf(current[index]);
    const to = items.indexOf(current[index + offset]);
    if (from < 0 || to < 0) return;
    [next[from], next[to]] = [next[to], next[from]];
    change(next);
  }

  function row(item: T, i: number) {
    const open = expanded === item.id;
    const old = retired?.(item);
    const src = image?.(item);
    const photo = src && bannerPhoto(src);
    const badge = status?.(item);
    const label = title(item) || `New ${noun}`;
    return <div key={item.id} className={`min-w-0 rounded-xl border ${open ? "ring-1 ring-brand-primary/50" : "hover:bg-muted/40"}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 sm:px-4">
        <button type="button" className="flex min-w-0 flex-1 basis-full items-center sm:basis-64 gap-3 rounded-md py-1 text-left focus-visible:outline-2 focus-visible:outline-brand-primary"
          aria-expanded={open} onClick={() => setExpanded(open ? null : item.id)}>
          {image && (src
            ? <img src={imageUrl(src)} alt="" loading="lazy" className="h-11 w-20 shrink-0 rounded-md object-cover sm:h-14 sm:w-32" />
            : <span className="grid h-11 w-20 shrink-0 place-items-center rounded-md bg-muted sm:h-14 sm:w-32"><ImagePlus size={20} /></span>)}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 break-words text-sm font-semibold" title={label}>{label}</span>
            {photo && /^Slide \d+$/.test(label) && <span className="mt-0.5 line-clamp-2 sm:line-clamp-1 text-sm text-slate-600 dark:text-slate-300">{photo.alt}</span>}
          </span>
          <ChevronDown aria-hidden className={`size-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        <div className="ml-auto flex min-w-0 grow basis-40 items-center justify-end gap-1 sm:grow-0 sm:basis-auto">
          {badge && <span className={`mr-auto rounded-full px-2.5 py-1 text-xs font-semibold sm:mr-4 ${
            ["Visible", "Current", "Featured"].includes(badge)
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
              : "bg-muted text-slate-600 dark:text-slate-300"}`}>{badge}</span>}
          {!old && <>
            <Button type="button" size="icon" variant="ghost" title="Move up" aria-label={`Move ${noun} ${i + 1} up`}
              disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
            <Button type="button" size="icon" variant="ghost" title="Move down" aria-label={`Move ${noun} ${i + 1} down`}
              disabled={i === current.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
          </>}
          <Button type="button" size="icon" variant="ghost" title="Remove" className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            aria-label={`Remove ${old ? "retired poster" : noun} ${i + 1}`} onClick={() => change(items.filter(row => row.id !== item.id))}><Trash2 /></Button>
        </div>
      </div>
      {open && <div ref={expandedFields} className="grid min-w-0 gap-4 border-t bg-muted/30 p-4">{fields(item,
        patch => change(items.map(row => row.id === item.id ? { ...row, ...patch } : row)))}</div>}
    </div>;
  }

  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
        {retired ? `${shown} of ${current.length} visible` : `${current.length} ${noun}${current.length === 1 ? "" : "s"}`}
      </p>
      <Button type="button" variant="outline" className="bg-card text-brand-primary dark:text-blue-300"
        disabled={items.length >= 50} onClick={() => {
          const id = crypto.randomUUID();
          added.current = id;
          change([...items, make(id)]);
          setExpanded(id);
        }}><Plus />Add {noun}</Button>
    </div>
    {current.length === 0 && <p className="rounded-xl border border-dashed p-5 text-center text-sm">No {noun}s yet.</p>}
    {current.map(row)}
    {archived.length > 0 && <details className="rounded-xl border bg-muted/30">
      <summary className="cursor-pointer p-4 text-sm font-semibold">Retired posters ({archived.length})</summary>
      <div className="grid min-w-0 gap-2 p-3 pt-0">
        <p className="pb-2 text-sm text-slate-600 dark:text-slate-300">These images are excluded from the slideshow. Replace one to reuse its slot.</p>
        {archived.map(row)}
      </div>
    </details>}
  </div>;
}

function Featured({ label, value, options, change }: {
  label: string; value: string | null; options: { id: string; label: string }[]; change: (id: string | null) => void;
}) {
  return <label className="grid min-w-0 gap-2 text-sm font-semibold">{label}
    <select className={control} value={value ?? ""} onChange={(e) => change(e.target.value || null)}>
      <option value="">None</option>
      {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
  </label>;
}

export function ContentFields({ section, content: c, change, upload }: {
  section: Section; content: WebsiteContent; change: (patch: Partial<WebsiteContent>) => void; upload: Upload;
}) {
  switch (section) {
    case "Banners": return <Collection key="banners" items={c.banners} noun="banner" change={(banners) => change({ banners })}
      make={(id) => ({ id, image: "", alt: "", visible: true })} title={(b) => b.alt}
      image={b => b.image} retired={b => isRetiredPoster(b.image)}
      status={b => isRetiredPoster(b.image) ? "Retired" : !b.image ? "Needs image" : b.visible ? "Visible" : "Hidden"}
      fields={(b, patch) => <>
        <Media image={b.image} upload={upload} change={(image) => patch({ image })} />
        <Field label="Image description" value={b.alt} max={250} update={(alt) => patch({ alt })} />
        {isRetiredPoster(b.image)
          ? <p className="text-sm">This poster is excluded from the homepage. Upload a wide photo to use this slot again.</p>
          : <Check label="Show this banner" checked={b.visible} change={(visible) => patch({ visible })} />}
        <p className="text-sm text-slate-600 dark:text-slate-300">For best results, use a wide photo (5:2) with people on the right and space for the heading on the left.</p>
      </>} />;
    case "About": return <Collection key="about" items={c.about} noun="About item" change={(about) => change({ about })}
      make={(id) => ({ id, image: "", title: "", content: "" })} title={(a) => a.title} image={a => a.image}
      fields={(a, patch) => <>
        <Media image={a.image} upload={upload} change={(image) => patch({ image })} />
        <Field label="Title" value={a.title} max={180} update={(title) => patch({ title })} />
        <Field label="Description" value={a.content} max={6000} multiline update={(content) => patch({ content })} />
      </>} />;
    case "Samagam titles": return <>
      <Featured label="Current Samagam for the homepage, reports and new duties" value={c.activeSamagamId}
        options={c.samagams.map((s) => ({ id: s.id, label: s.title || "Untitled Samagam" }))}
        change={(activeSamagamId) => change({ activeSamagamId })} />
      <Collection items={c.samagams} noun="Samagam title" title={(s) => s.title} status={s => s.id === c.activeSamagamId ? "Current" : ""}
        make={(id) => ({ id, title: "", subtitle: "", bloodDonation: false, healthCheckups: false })}
        change={(samagams) => change({ samagams, activeSamagamId: samagams.some((s) => s.id === c.activeSamagamId) ? c.activeSamagamId : null })}
        fields={(s, patch) => <>
          <Field label="Samagam title" value={s.title} max={180} update={(title) => patch({ title })} />
          <Field label="Subtitle (optional)" value={s.subtitle} max={300} update={(subtitle) => patch({ subtitle })} />
          <Check label="Also show on Blood Donation when current" checked={s.bloodDonation} change={(bloodDonation) => patch({ bloodDonation })} />
          <Check label="Also show on Free Health Check-ups when current" checked={s.healthCheckups} change={(healthCheckups) => patch({ healthCheckups })} />
        </>} />
    </>;
    case "Quotes": {
      const profileQuotes = c.profileQuotes ?? defaultProfileQuotes;
      return <div className="grid min-w-0 gap-5">
        <div className="grid min-w-0 gap-3">
          <h3 className="text-base font-semibold">Quote library</h3>
          <Collection items={c.quotes} noun="quote" title={(q) => q.text} status={q => q.id === c.featuredQuoteId ? "Featured" : ""} make={(id) => ({ id, text: "", source: "" })}
            change={(quotes) => change({ quotes, featuredQuoteId: quotes.some((q) => q.id === c.featuredQuoteId) ? c.featuredQuoteId : null })}
            fields={(q, patch) => <>
              <Field label="Quote text" value={q.text} max={1200} multiline update={(text) => patch({ text })} />
              <Field label="Author or source (optional)" value={q.source} max={180} update={(source) => patch({ source })} />
            </>} />
          <Featured label="Featured homepage quote" value={c.featuredQuoteId}
            options={c.quotes.map((q) => ({ id: q.id, label: q.text || "Untitled quote" }))}
            change={(featuredQuoteId) => change({ featuredQuoteId })} />
        </div>
        <div className="space-y-1 border-t pt-4">
          <h3 className="text-base font-semibold">My Profile</h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">These quotes are shared across profiles. Leave a quote blank to hide it after publication.</p>
        </div>
        {(["first", "second"] as const).map((slot) => {
          const label = slot === "first" ? "First quote" : "Second quote";
          const setQuote = (patch: Partial<ProfileQuote>) => change({ profileQuotes: {
            ...profileQuotes, [slot]: { ...profileQuotes[slot], ...patch },
          } });
          return <fieldset key={slot} className="grid min-w-0 gap-3 rounded-lg border p-4">
            <legend className="px-1 font-semibold">{label} ({slot === "first" ? "profile header" : "profile card"})</legend>
            {c.quotes.length > 0 && <label className="grid min-w-0 gap-1.5 text-sm font-medium">Copy a saved quote into the {slot} slot
              <select className={control} value="" onChange={(e) => {
                const saved = c.quotes.find((q) => q.id === e.target.value);
                if (saved) setQuote({ text: saved.text, source: saved.source });
              }}>
                <option value="">Choose a saved quote</option>
                {c.quotes.filter((q) => q.text.trim()).map((q) => <option key={q.id} value={q.id}>{q.text}</option>)}
              </select>
            </label>}
            <Field label={label + " text"} value={profileQuotes[slot].text} max={1200} multiline update={(text) => setQuote({ text })} />
            <Field label={label + " author or source (optional)"} value={profileQuotes[slot].source} max={180} update={(source) => setQuote({ source })} />
          </fieldset>;
        })}
      </div>;
    }
    case "Contact & footer": {
      const field = (key: keyof WebsiteContent["contact"], label: string, max: number) =>
        <Field label={label} value={c.contact[key]} max={max} multiline={key === "address"}
          update={(value) => change({ contact: { ...c.contact, [key]: value } })} />;
      return <div className="grid min-w-0 gap-4">
        {field("address", "Address", 600)}
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {field("phone", "Phone number", 40)}
          {field("email", "Contact email", 254)}
        </div>
        {field("mapUrl", "Google Maps embed URL (optional)", 2000)}
        <p className="text-sm text-slate-600 dark:text-slate-300">In Google Maps, choose Share, then Embed a map. Paste only the URL from the iframe's src attribute.</p>
      </div>;
    }
  }
}
