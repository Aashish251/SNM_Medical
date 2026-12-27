import { useState, type ReactNode } from "react";
import { Button } from "@shared/components/ui/button";
import { defaultProfileQuotes, imageUrl, type ProfileQuote, type WebsiteContent } from "@entities/website-content/model";

export type Section = "Banners" | "About" | "Samagam titles" | "Quotes" | "Contact & footer";
const control = "w-full min-w-0 rounded-md border bg-background px-3 py-2 text-sm";

function Field({ label, value, update, max, multiline }: {
  label: string; value: string; update: (value: string) => void; max: number; multiline?: boolean;
}) {
  const props = { value, className: control, maxLength: max,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => update(e.target.value) };
  return <label className="grid gap-1.5 text-sm font-medium">{label}
    {multiline ? <textarea {...props} rows={3} /> : <input {...props} />}
  </label>;
}

function Check({ label, checked, change }: { label: string; checked: boolean; change: (v: boolean) => void }) {
  return <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" checked={checked} onChange={(e) => change(e.target.checked)} />{label}
  </label>;
}

type Upload = (file: File, apply: (image: string) => void) => Promise<void>;
function Media({ image, upload, change }: { image: string; upload: Upload; change: (v: string) => void }) {
  return <div className="flex flex-wrap items-center gap-4">
    {image && <img src={imageUrl(image)} alt="" className="h-16 w-28 rounded object-cover" />}
    <label className="grid max-w-full gap-1 text-sm">Image (JPG or PNG, up to 5 MB)
      <input className={control} type="file" accept=".jpg,.jpeg,.png" onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) void upload(file, change);
      }} />
    </label>
  </div>;
}

function Collection<T extends { id: string }>({ items, noun, make, title, change, fields }: {
  items: T[]; noun: string; make: (id: string) => T; title: (item: T) => string;
  change: (items: T[]) => void; fields: (item: T, patch: (values: Partial<T>) => void) => ReactNode;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  function move(index: number, offset: number) {
    const next = [...items];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    change(next);
  }
  return <div className="grid gap-3">
    {items.map((item, i) => <div key={item.id} className="min-w-0 rounded-lg border">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
        <button type="button" className="min-w-0 flex-1 break-words text-left font-medium" aria-expanded={expanded === item.id}
          onClick={() => setExpanded(expanded === item.id ? null : item.id)}>{title(item) || `New ${noun}`}</button>
        <div className="flex flex-wrap gap-1">
          <Button type="button" size="sm" variant="outline" aria-label={`Move ${noun} ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>Up</Button>
          <Button type="button" size="sm" variant="outline" aria-label={`Move ${noun} ${i + 1} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>Down</Button>
          <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${noun} ${i + 1}`} onClick={() => change(items.filter((row) => row.id !== item.id))}>Remove</Button>
        </div>
      </div>
      {expanded === item.id && <div className="grid gap-4 border-t p-4">{fields(item,
        (patch) => change(items.map((row) => row.id === item.id ? { ...row, ...patch } : row)))}</div>}
    </div>)}
    <Button type="button" variant="outline" className="justify-self-start" disabled={items.length >= 50} onClick={() => {
      const id = crypto.randomUUID();
      change([...items, make(id)]);
      setExpanded(id);
    }}>Add {noun}</Button>
  </div>;
}

function Featured({ label, value, options, change }: {
  label: string; value: string | null; options: { id: string; label: string }[]; change: (id: string | null) => void;
}) {
  return <label className="mb-4 grid gap-1 text-sm font-medium">{label}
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
      fields={(b, patch) => <>
        <Media image={b.image} upload={upload} change={(image) => patch({ image })} />
        <Field label="Image description" value={b.alt} max={250} update={(alt) => patch({ alt })} />
        <Check label="Show this banner" checked={b.visible} change={(visible) => patch({ visible })} />
      </>} />;
    case "About": return <Collection key="about" items={c.about} noun="About item" change={(about) => change({ about })}
      make={(id) => ({ id, image: "", title: "", content: "" })} title={(a) => a.title}
      fields={(a, patch) => <>
        <Media image={a.image} upload={upload} change={(image) => patch({ image })} />
        <Field label="Title" value={a.title} max={180} update={(title) => patch({ title })} />
        <Field label="Description" value={a.content} max={6000} multiline update={(content) => patch({ content })} />
      </>} />;
    case "Samagam titles": return <>
      <Featured label="Current Samagam for the homepage, reports and new duties" value={c.activeSamagamId}
        options={c.samagams.map((s) => ({ id: s.id, label: s.title || "Untitled Samagam" }))}
        change={(activeSamagamId) => change({ activeSamagamId })} />
      <Collection items={c.samagams} noun="Samagam title" title={(s) => s.title}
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
      return <div className="grid gap-5">
        <div className="grid min-w-0 gap-3">
          <h3 className="text-base font-semibold">Quote library</h3>
          <Collection items={c.quotes} noun="quote" title={(q) => q.text} make={(id) => ({ id, text: "", source: "" })}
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
          <p className="text-sm text-muted-foreground">These quotes are shared across profiles. Leave a quote blank to hide it after publication.</p>
        </div>
        {(["first", "second"] as const).map((slot) => {
          const label = slot === "first" ? "First quote" : "Second quote";
          const setQuote = (patch: Partial<ProfileQuote>) => change({ profileQuotes: {
            ...profileQuotes, [slot]: { ...profileQuotes[slot], ...patch },
          } });
          return <fieldset key={slot} className="grid min-w-0 gap-3 rounded-lg border p-4">
            <legend className="px-1 font-semibold">{label} ({slot === "first" ? "profile header" : "profile card"})</legend>
            {c.quotes.length > 0 && <label className="grid gap-1.5 text-sm font-medium">Copy a saved quote into the {slot} slot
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
      return <div className="grid gap-4">{field("address", "Address", 600)}{field("phone", "Phone number", 40)}
        {field("email", "Contact email", 254)}{field("mapUrl", "Google Maps embed URL (optional)", 2000)}</div>;
    }
  }
}
