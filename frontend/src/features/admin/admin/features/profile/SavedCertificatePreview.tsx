import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@shared/components/ui/dialog";
import { Button } from "@admin/components/ui/button";
import { loadSavedCertificate } from "@shared/utils/documentHelper";

function CertificateContent({ userId }: { userId: string | number }) {
  const [document, setDocument] = useState<{ url: string; image: boolean }>();
  const [error, setError] = useState("");
  useEffect(() => {
    const request = new AbortController();
    let url: string | undefined;
    loadSavedCertificate(userId, request.signal).then(blob => {
      if (request.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setDocument({ url, image: blob.type.startsWith("image/") });
    }).catch((err: unknown) => {
      if (!request.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load certificate.");
    });
    return () => { request.abort(); if (url) URL.revokeObjectURL(url); };
  }, [userId]);
  if (error) return <p role="alert">{error}</p>;
  if (!document) return <p role="status">Loading certificate…</p>;
  return <>
    {document.image ? <img className="mx-auto max-h-[65vh] max-w-full object-contain" src={document.url} alt="Saved certificate" />
      : <iframe className="h-[65vh] w-full" title="Certificate PDF" src={document.url} />}
    <a href={document.url} target="_blank" rel="noopener noreferrer" className="text-sm underline">Open in new tab</a>
  </>;
}

export function SavedCertificatePreview({ userId }: { userId: string | number }) {
  return <Dialog>
    <DialogTrigger asChild><Button type="button" size="sm" variant="outline">Preview certificate</Button></DialogTrigger>
    <DialogContent className="w-[94vw] sm:max-w-3xl">
      <DialogHeader><DialogTitle>Certificate preview</DialogTitle></DialogHeader>
      <CertificateContent key={userId} userId={userId} />
    </DialogContent>
  </Dialog>;
}
