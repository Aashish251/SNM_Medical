import { toast } from '@shared/lib/toast';

/**
 * Document View Helper
 * Resolves document/PDF URLs to safe viewing endpoints.
 * Cloudinary PDFs and local uploads are routed through the backend
 * streaming proxy to avoid Cloudinary ACL 401 errors or missing file crashes.
 */
export const getDocumentViewUrl = (regId?: number | string | null, localBlobPath?: string | null): string => {
  if (localBlobPath && localBlobPath.startsWith("blob:")) {
    return localBlobPath;
  }

  if (!regId) return "";

  const rawBase = import.meta.env.VITE_API_BASE_URL || "";
  const baseUrl = rawBase.trim().replace(/\/+$/, "");

  return `${baseUrl}/api/files/view?regId=${encodeURIComponent(String(regId))}`;
};

export async function loadSavedCertificate(regId: string | number, signal?: AbortSignal) {
  const { store } = await import('@app/store');
  const token = store.getState().auth.token;
  const response = await fetch(getDocumentViewUrl(regId), {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: "no-store", signal,
  });
  const status = response.headers.get("X-Document-Status");
  if (status === "missing") throw new Error("No certificate is available.");
  if (status === "unavailable") throw new Error("The document provider is unavailable.");
  if (!response.ok) throw new Error("Unable to open certificate.");
  const blob = await response.blob();
  if (!blob.type || blob.type === "application/octet-stream") {
    const bytes = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
    if (String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-") return blob.slice(0, blob.size, "application/pdf");
    if ([0xff, 0xd8, 0xff].every((b, i) => bytes[i] === b)) return blob.slice(0, blob.size, "image/jpeg");
    if ([137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)) return blob.slice(0, blob.size, "image/png");
  }
  if (!["application/pdf", "image/jpeg", "image/png"].includes(blob.type.split(";")[0])) {
    throw new Error("This certificate format cannot be previewed.");
  }
  return blob;
}

export const openDocumentView = async (regId?: number | string | null): Promise<void> => {
  if (!regId) return;

  const documentWindow = window.open("about:blank", "certificatePreview", "popup=yes,width=1000,height=800,resizable=yes,scrollbars=yes");

  try {
    const documentBlob = await loadSavedCertificate(regId);
    const blobUrl = URL.createObjectURL(documentBlob);
    if (documentWindow) {
      documentWindow.location.href = blobUrl;
    }
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  } catch (error) {
    documentWindow?.close();
    toast.error(error instanceof Error ? error.message : "Unable to open certificate.");
  }
};
