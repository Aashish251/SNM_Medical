import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Header } from "@admin/components/layout/header";
import { Main } from "@admin/components/layout/main";
import { ProfileDropdown } from "@admin/components/profile-dropdown";
import { Search } from "@admin/components/search";
import { ThemeSwitch } from "@admin/components/theme-switch";
import { CalendarDays, Contact, Ellipsis, Eye, EyeOff, History, Images, Newspaper, Quote, RefreshCw, Save, Send } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@shared/components/ui/dropdown-menu";
import { Button } from "@shared/components/ui/button";
import { normalizeApiError } from "@shared/api/errors";
import { useChangeWebsiteMutation, useUploadWebsiteImageMutation, useWebsiteEditorQuery } from "@entities/website-content/api";
import { defaultContent, type EditorState, type WebsiteContent } from "@entities/website-content/model";
import { ContentFields, type Section } from "./ContentFields";

const ContentPreview = lazy(() => import("./ContentPreview"));
const sections: ReadonlyArray<readonly [string, Section, typeof Images, string]> = [
  ["banners", "Banners", Images, "Choose the photos and their order in the homepage slideshow."],
  ["about", "About", Newspaper, "Edit the stories and photos shown in About Medical Sewa."],
  ["samagams", "Samagam titles", CalendarDays, "Choose the event shown across the website, reports and new duties."],
  ["quotes", "Quotes", Quote, "Choose a featured homepage quote and manage the two profile quotes."],
  ["contact", "Contact & footer", Contact, "Update the contact page and the details shown in the website footer."],
];
const editableContent = (state: EditorState) => state.draft ?? state.published ?? defaultContent;

function Editor({ initial, reload }: { initial: EditorState; reload: () => Promise<EditorState> }) {
  const [state, setState] = useState(initial);
  const [content, setContent] = useState(() => editableContent(initial));
  const [params, setParams] = useSearchParams();
  const requestedSection = params.get("section");
  const legacyProfileLink = requestedSection === "profile-quotes";
  const [, section, , description] = sections.find(([slug]) =>
    slug === (legacyProfileLink ? "quotes" : requestedSection)) ?? sections[0];
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<"publish" | "restore" | "reload" | null>(null);
  const [busy, setBusy] = useState(false);
  const [changeWebsite] = useChangeWebsiteMutation();
  const [uploadImage] = useUploadWebsiteImageMutation();
  const saved = editableContent(state);
  // Only compare sections touched since the last save, including edits that were reversed.
  const dirty = useMemo(() => (Object.keys(content) as (keyof WebsiteContent)[]).some(key =>
    content[key] !== saved[key] && JSON.stringify(content[key]) !== JSON.stringify(saved[key])
  ), [content, saved]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function edit(patch: Partial<WebsiteContent>) {
    setContent((current) => ({ ...current, ...patch }));
    setMessage("");
    setError("");
    setConfirm(null);
  }

  function selectSection(slug: string) {
    setConfirm(null);
    const next = new URLSearchParams(params);
    next.set("section", slug);
    void setParams(next, { replace: true, preventScrollReset: true });
  }

  async function run(action: "draft" | "publish" | "restore" | "reload") {
    setConfirm(null);
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = action === "reload" ? await reload() : await changeWebsite({
        action, revision: state.revision, ...(action === "draft" ? { content } : {}),
      }).unwrap();
      setState(next);
      setContent(editableContent(next));
      setMessage({
        draft: "Draft saved. Visitors still see the current publication.",
        publish: "Published. The public website now uses this version.",
        restore: "Previous publication restored.", reload: "Latest version loaded.",
      }[action]);
    } catch (e) {
      setError(normalizeApiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function upload(file: File, apply: (image: string) => void) {
    setMessage("");
    setError("");
    if (!/\.(jpe?g|png)$/i.test(file.name) || !file.size || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPG or PNG image up to 5 MB.");
      return;
    }
    setBusy(true);
    try {
      apply((await uploadImage(file).unwrap()).image);
      setMessage("Image uploaded. Save the draft to keep this change.");
    } catch (e) {
      setError(normalizeApiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  const status = dirty ? "Unsaved changes" : state.draft ? "Saved draft" : state.published ? "Published" : "Default content";
  const previewPage = legacyProfileLink ? "My Profile" : section === "Contact & footer" ? "Contact" : "Homepage";

  return <fieldset disabled={busy} aria-busy={busy} className="grid min-w-0 gap-5 font-sewa">
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-4">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight">Website Content</h1>
        <p className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <span className={`size-2 rounded-full ${dirty ? "bg-amber-500" : state.draft ? "bg-brand-primary" : "bg-emerald-500"}`} />
          {status}<span className="border-l pl-2 tabular-nums">Revision {state.revision}</span>
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 min-[500px]:flex min-[500px]:flex-wrap min-[500px]:items-center">
        <Button variant="outline" onClick={() => setPreview(!preview)} aria-expanded={preview}>
          {preview ? <EyeOff /> : <Eye />}{preview ? "Close preview" : "Preview"}
        </Button>
        <Button variant="outline" disabled={!dirty} onClick={() => void run("draft")}><Save /> Save draft</Button>
        <Button disabled={dirty || !state.draft} onClick={() => setConfirm("publish")}><Send /> Publish draft</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="max-[499px]:w-full" aria-label="Version options" title="Version options"><Ellipsis /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => dirty ? setConfirm("reload") : void run("reload")}><RefreshCw /> Reload latest</DropdownMenuItem>
            <DropdownMenuItem disabled={dirty || !state.canRestore} onSelect={() => setConfirm("restore")}>
              <History /> Restore previous publication
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
    {confirm && <div role="group" aria-label="Confirm action" className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4">
      <p className="min-w-0 grow basis-64 text-sm">{{
        publish: "Publish the entire saved draft? Changes in all sections will become visible to visitors.",
        restore: "Replace the public website with its previous publication? Any saved draft will be kept.",
        reload: "Discard your unsaved edits and load the latest version?",
      }[confirm]}</p>
      <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
      <Button onClick={() => void run(confirm)}>Confirm {confirm}</Button>
    </div>}
    <div aria-live="polite" role="status" className={busy || message ? "rounded-lg bg-accent p-3 text-sm" : "sr-only"}>
      {busy ? "Please wait..." : message}
    </div>
    {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
    <nav aria-label="Content sections" className="flex min-w-0 flex-wrap items-center gap-1 rounded-xl border bg-card p-1.5 shadow-xs">
      {sections.map(([slug, item, Icon]) =>
        <Button key={slug} variant={section === item ? "default" : "ghost"} aria-pressed={section === item}
          className="grow rounded-lg" onClick={() => selectSection(slug)}><Icon />{item}</Button>)}
    </nav>
    {preview && <Suspense fallback={<p>Loading preview...</p>}><ContentPreview
      key={previewPage} content={content} initialPage={previewPage} /></Suspense>}
    <section aria-label={section} className="grid min-w-0 gap-5 rounded-xl border bg-card p-4 shadow-xs sm:p-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight">{section}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>
      </div>
      <ContentFields key={section} section={section} content={content} change={edit} upload={upload} />
    </section>
  </fieldset>;
}

export default function WebsiteContentPage() {
  const query = useWebsiteEditorQuery(undefined, { refetchOnMountOrArgChange: true });
  return <>
    <Header fixed><Search className="me-auto" /><ThemeSwitch /><ProfileDropdown /></Header>
    <Main className="flex flex-1 flex-col gap-4">
      {query.data ? <Editor initial={query.data} reload={() => query.refetch().unwrap()} />
        : <div className="p-6">{query.isError ? <><p role="alert">{normalizeApiError(query.error).message}</p>
        <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></> : <p role="status">Loading website content...</p>}</div>}
    </Main>
  </>;
}
