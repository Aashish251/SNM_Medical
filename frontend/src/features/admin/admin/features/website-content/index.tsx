import { lazy, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Header } from "@admin/components/layout/header";
import { Button } from "@shared/components/ui/button";
import { normalizeApiError } from "@shared/api/errors";
import { useChangeWebsiteMutation, useUploadWebsiteImageMutation, useWebsiteEditorQuery } from "@entities/website-content/api";
import { defaultContent, type EditorState, type WebsiteContent } from "@entities/website-content/model";
import { ContentFields, type Section } from "./ContentFields";

const ContentPreview = lazy(() => import("./ContentPreview"));
const sections: ReadonlyArray<readonly [string, Section]> = [
  ["banners", "Banners"], ["about", "About"], ["samagams", "Samagam titles"],
  ["quotes", "Quotes"], ["contact", "Contact & footer"],
];
const editableContent = (state: EditorState) => state.draft ?? state.published ?? defaultContent;

function Editor({ initial, reload }: { initial: EditorState; reload: () => Promise<EditorState> }) {
  const [state, setState] = useState(initial);
  const [content, setContent] = useState(() => editableContent(initial));
  const [params, setParams] = useSearchParams();
  const requestedSection = params.get("section");
  const legacyProfileLink = requestedSection === "profile-quotes";
  const section = legacyProfileLink ? "Quotes" : sections.find(([slug]) => slug === requestedSection)?.[1] ?? "Banners";
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<"restore" | "reload" | null>(null);
  const [busy, setBusy] = useState(false);
  const [changeWebsite] = useChangeWebsiteMutation();
  const [uploadImage] = useUploadWebsiteImageMutation();
  const dirty = content !== editableContent(state);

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
    if (!/\.(jpe?g|png)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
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

  return <div className="mx-auto grid w-full max-w-6xl min-w-0 gap-5 p-4 sm:p-8">
    <div><h1 className="text-3xl font-semibold tracking-tight">Website Content</h1>
      <p className="mt-2 text-sm text-muted-foreground">{dirty ? "Unsaved changes" : state.draft ? "Saved draft" : "Viewing the current publication"}</p>
    </div>
    <fieldset disabled={busy} className="grid min-w-0 gap-4" aria-busy={busy}>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setPreview(!preview)} aria-expanded={preview}>{preview ? "Close preview" : "Preview"}</Button>
        <Button variant="outline" disabled={!dirty} onClick={() => void run("draft")}>Save draft</Button>
        <Button disabled={dirty || !state.draft} onClick={() => void run("publish")}>Publish draft</Button>
        <Button variant="outline" disabled={dirty || !state.canRestore} onClick={() => setConfirm("restore")}>Restore previous publication</Button>
        <Button variant="ghost" onClick={() => dirty ? setConfirm("reload") : void run("reload")}>Reload latest</Button>
      </div>
      {confirm && <div role="group" aria-label="Confirm action" className="flex flex-wrap items-center gap-3 rounded-md border p-3">
        <p>{confirm === "restore" ? "Replace the public website with its previous publication? Any saved draft will be kept." : "Discard your unsaved edits and load the latest version?"}</p>
        <Button onClick={() => void run(confirm)}>Confirm</Button><Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
      </div>}
      <div aria-live="polite" role="status" className={busy || message ? "text-sm" : "sr-only"}>{busy ? "Please wait..." : message}</div>
      {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
      {preview && <Suspense fallback={<p>Loading preview...</p>}><ContentPreview
        key={legacyProfileLink ? "profile" : "public"} content={content}
        initialPage={legacyProfileLink ? "My Profile" : "Homepage"} /></Suspense>}
      <nav aria-label="Content sections" className="flex flex-wrap gap-2 border-b pb-3">{sections.map(([slug, item]) =>
        <Button key={slug} variant={section === item ? "default" : "outline"} aria-pressed={section === item}
          onClick={() => selectSection(slug)}>{item}</Button>)}</nav>
      <section aria-label={section} className="grid min-w-0 gap-4 rounded-xl border bg-card p-4 sm:p-6">
        <h2 className="text-xl font-semibold">{section}</h2>
        <ContentFields key={section} section={section} content={content} change={edit} upload={upload} />
      </section>
    </fieldset>
  </div>;
}

export default function WebsiteContentPage() {
  const query = useWebsiteEditorQuery(undefined, { refetchOnMountOrArgChange: true });
  return <>
    <Header>Administrator Portal</Header>
    {query.data ? <Editor initial={query.data} reload={() => query.refetch().unwrap()} />
      : <div className="p-6">{query.isError ? <><p role="alert">{normalizeApiError(query.error).message}</p>
        <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></> : <p role="status">Loading website content...</p>}</div>}
  </>;
}
