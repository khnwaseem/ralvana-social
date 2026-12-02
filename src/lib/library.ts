// Media library: images and videos kept to use again in any post. See ralvana-backend
// src/routes/library.js. Images are kept as JPEG (up to 2048 px wide, not cropped); a post gets a
// version cut to the networks' shape when it needs one (forPost). Videos go straight to storage.
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, API_BASE } from "./api";
import { probeVideo, toPostJpeg, toThumbnailJpeg, uploadImage } from "./social";
import type { Currency } from "./money";

export type LibraryItem = {
  id: string; kind: "image" | "video"; name: string; folderId: string | null; portfolioId: string | null;
  bytes: number; width: number; height: number; seconds: number; type: string;
  source: "upload" | "drive" | "canva" | "compose" | "editor"; status: string; uses: number; lastUsedAt: string | null;
  createdAt: string; createdByName: string; url: string | null; thumbUrl: string | null;
};
export type LibraryFolder = { id: string; name: string; portfolioId: string | null; createdAt: string };
export type LibraryStorage = { usedBytes: number; items: number; freeGb: number; maxGb: number; rate: number; currency: Currency; billableGb: number };
export type DrivePicker = { clientId: string; apiKey: string; appId: string; scope: string };
export type CanvaLink = { connected: boolean; name?: string; connectedAt?: string };
export type LibraryView = { items: LibraryItem[]; folders: LibraryFolder[]; storage: LibraryStorage; imports: { drive: DrivePicker | null; canva: CanvaLink | null } };
export type CanvaDesign = { id: string; title: string; pages: number; thumbUrl: string; width: number; height: number; updatedAt: string | null };

export const GB = 1024 ** 3;
export const SOURCE_LABEL: Record<LibraryItem["source"], string> = { upload: "Uploaded", drive: "Google Drive", canva: "Canva", compose: "From a post", editor: "Edited in Ralvana" };
export const fmtBytes = (b: number) => (b >= GB ? `${(b / GB).toFixed(b >= 10 * GB ? 0 : 1)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(b >= 100 * 1024 ** 2 ? 0 : 1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export const fmtSeconds = (s: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");

export type LibraryQuery = { folderId?: string; q?: string; kind?: "image" | "video" | ""; portfolioId?: string };

export function useLibrary(workspaceId: string | undefined, query: LibraryQuery) {
  const [view, setView] = useState<LibraryView | null>(null);
  const [error, setError] = useState("");
  const { folderId, q, kind, portfolioId } = query;
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    const p = new URLSearchParams({ ...(folderId !== undefined ? { folderId } : {}), ...(q ? { q } : {}), ...(kind ? { kind } : {}), ...(portfolioId ? { portfolioId } : {}) });
    try { setView(await api<LibraryView>(`/social/${workspaceId}/library?${p}`)); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId, folderId, q, kind, portfolioId]);
  useEffect(() => { reload(); }, [reload]);
  return { view, error, reload };
}

/** Any image as a JPEG for the library: at most 2048 px on its longest side, not cropped. */
export async function toLibraryJpeg(file: Blob): Promise<{ blob: Blob; width: number; height: number }> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPEG, PNG or WebP).");
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  for (const quality of [0.88, 0.78, 0.65]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (blob && blob.size <= 8 * 1024 * 1024) return { blob, width: canvas.width, height: canvas.height };
  }
  throw new Error("That image is too big. Try a smaller one.");
}

const throwApi = async (res: Response) => {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Upload failed (${res.status})`, res.status, data.code ?? "");
  return data;
};
const baseName = (n: string) => n.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_]+/g, " ").trim().slice(0, 120) || "Untitled";

type Place = { folderId?: string | null; portfolioId?: string | null };

/** source "editor": a copy saved from the image editor (shown as "Edited in Ralvana"). */
export async function uploadLibraryImage(workspaceId: string, file: File, place: Place = {}, source?: "editor"): Promise<LibraryItem> {
  const { blob, width, height } = await toLibraryJpeg(file);
  const p = new URLSearchParams({ name: baseName(file.name), width: String(width), height: String(height), ...(place.folderId ? { folderId: place.folderId } : {}), ...(place.portfolioId ? { portfolioId: place.portfolioId } : {}), ...(source ? { source } : {}) });
  const res = await fetch(`${API_BASE}/social/${workspaceId}/library/images?${p}`, { method: "POST", credentials: "include", headers: { "Content-Type": "image/jpeg" }, body: blob });
  return (await throwApi(res)).item;
}

const VIDEO_TYPES: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", avi: "video/x-msvideo", mpg: "video/mpeg", mpeg: "video/mpeg", "3gp": "video/3gpp" };

/** A frame from about a second in, as a small JPEG, for the library grid. Null when the browser can't read the video. */
export function videoFrame(src: File | string): Promise<Blob | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = typeof src === "string" ? src : URL.createObjectURL(src);
    const done = (b: Blob | null) => { if (typeof src !== "string") URL.revokeObjectURL(url); resolve(b); };
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous";
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); };
    v.onseeked = () => {
      const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight, 1));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(v.videoWidth * scale)); c.height = Math.max(1, Math.round(v.videoHeight * scale));
      try { c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height); c.toBlob((b) => done(b), "image/jpeg", 0.8); } catch { done(null); }
    };
    v.onerror = () => done(null);
    setTimeout(() => done(null), 15_000);
    v.src = url;
  });
}

/** Uploads a video into the library (straight to storage, with progress 0 to 1) and its cover frame. */
export async function uploadLibraryVideo(workspaceId: string, file: File, onProgress: (p: number) => void, place: Place = {}): Promise<LibraryItem> {
  const type = VIDEO_TYPES[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? file.type;
  const info = await probeVideo(file);
  const start = await api<{ item: LibraryItem; uploadUrl: string; direct: boolean }>(`/social/${workspaceId}/library/videos`, { body: { name: baseName(file.name), type, bytes: file.size, ...info, ...place } });
  await new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", start.uploadUrl);
    x.withCredentials = !start.direct;
    x.setRequestHeader("Content-Type", type);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error("The video upload didn't finish. Check your connection and try again.")));
    x.onerror = () => reject(new Error("The video upload didn't finish. Check your connection and try again."));
    x.send(file);
  });
  let item = (await api<{ item: LibraryItem }>(`/social/${workspaceId}/library/videos/${start.item.id}/done`, { method: "POST" })).item;
  const frame = await videoFrame(file);
  if (frame) item = (await throwApi(await fetch(`${API_BASE}/social/${workspaceId}/library/${item.id}/poster`, { method: "POST", credentials: "include", headers: { "Content-Type": "image/jpeg" }, body: frame }))).item;
  return item;
}

/** Library files: images go as images, videos as videos. */
export async function uploadLibraryFile(workspaceId: string, file: File, onProgress: (p: number) => void, place: Place = {}) {
  return file.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv|avi|mpe?g|3gp)$/i.test(file.name) ? uploadLibraryVideo(workspaceId, file, onProgress, place) : uploadLibraryImage(workspaceId, file, place);
}

export const updateItem = (workspaceId: string, id: string, body: { name?: string; folderId?: string | null; portfolioId?: string | null }) =>
  api<{ item: LibraryItem }>(`/social/${workspaceId}/library/${id}`, { method: "PATCH", body }).then((r) => r.item);
export const deleteItem = (workspaceId: string, id: string) => api(`/social/${workspaceId}/library/${id}`, { method: "DELETE" });
export const createFolder = (workspaceId: string, name: string, portfolioId?: string | null) =>
  api<{ folder: LibraryFolder }>(`/social/${workspaceId}/library/folders`, { body: { name, ...(portfolioId ? { portfolioId } : {}) } }).then((r) => r.folder);
export const renameFolder = (workspaceId: string, id: string, name: string) => api<{ folder: LibraryFolder }>(`/social/${workspaceId}/library/folders/${id}`, { method: "PATCH", body: { name } });
export const deleteFolder = (workspaceId: string, id: string) => api(`/social/${workspaceId}/library/folders/${id}`, { method: "DELETE" });
export const playUrl = (workspaceId: string, id: string) => api<{ url: string }>(`/social/${workspaceId}/library/${id}/play`).then((r) => r.url);
/** Keeps a post's upload (from Compose) in the library. */
export const saveToLibrary = (workspaceId: string, mediaId: string, body: { name?: string; portfolioId?: string | null } = {}) =>
  api<{ item: LibraryItem }>(`/social/${workspaceId}/library/save`, { body: { mediaId, ...body } }).then((r) => r.item);

/**
 * A library image for a post. Images already within the networks' shape (4:5 to 1.91:1) are used as
 * they are; others, and YouTube thumbnails (16:9), get a cut copy for this post.
 */
export async function forPost(workspaceId: string, item: LibraryItem, mode: "post" | "thumbnail"): Promise<{ id: string; preview: string }> {
  const ratio = item.width && item.height ? item.width / item.height : 1;
  if (mode === "post" && ratio >= 0.8 && ratio <= 1.91) return { id: item.id, preview: item.url! };
  const res = await fetch(item.url!, { credentials: "omit" });
  if (!res.ok) throw new Error("That image couldn't be loaded. Try again.");
  const file = new File([await res.blob()], `${item.name}.jpg`, { type: "image/jpeg" });
  const jpeg = mode === "thumbnail" ? await toThumbnailJpeg(file) : await toPostJpeg(file);
  return { id: await uploadImage(workspaceId, jpeg), preview: URL.createObjectURL(jpeg) };
}

// ---------- Google Drive (Google Picker) ----------
type G = {
  accounts: { oauth2: { initTokenClient: (o: { client_id: string; scope: string; include_granted_scopes?: boolean; callback: (r: { access_token?: string; error?: string }) => void; error_callback?: (e: { type?: string }) => void }) => { requestAccessToken: (o?: { prompt?: string }) => void } } };
  picker: {
    PickerBuilder: new () => PickerBuilder; DocsView: new (id?: string) => { setIncludeFolders: (v: boolean) => unknown; setMimeTypes: (m: string) => unknown };
    ViewId: { DOCS_IMAGES_AND_VIDEOS: string }; Feature: { MULTISELECT_ENABLED: string }; Action: { PICKED: string; CANCEL: string };
  };
};
type PickerBuilder = { addView: (v: unknown) => PickerBuilder; enableFeature: (f: string) => PickerBuilder; setOAuthToken: (t: string) => PickerBuilder; setDeveloperKey: (k: string) => PickerBuilder; setAppId: (a: string) => PickerBuilder; setCallback: (cb: (d: { action: string; docs?: { id: string; name: string; mimeType: string }[] }) => void) => PickerBuilder; setTitle: (t: string) => PickerBuilder; setOrigin: (o: string) => PickerBuilder; build: () => { setVisible: (v: boolean) => void } };
declare global { interface Window { google?: G; gapi?: { load: (name: string, cb: () => void) => void } } }

const loadScript = (src: string) => new Promise<void>((resolve, reject) => {
  if (document.querySelector(`script[src="${src}"]`)) return resolve();
  const s = document.createElement("script");
  s.src = src; s.async = true; s.onload = () => resolve(); s.onerror = () => reject(new Error("Google Drive couldn't be loaded. Check your connection and try again."));
  document.head.appendChild(s);
});

let driveToken: { token: string; until: number } | null = null;

/** Opens Google Picker; resolves with the picked files and the access token to read them (or null if cancelled). */
export async function pickFromDrive(cfg: DrivePicker): Promise<{ files: { id: string; name: string }[]; token: string } | null> {
  await Promise.all([loadScript("https://accounts.google.com/gsi/client"), loadScript("https://apis.google.com/js/api.js")]);
  await new Promise<void>((r) => window.gapi!.load("picker", r));
  const g = window.google!;
  const token = driveToken && driveToken.until > Date.now() ? driveToken.token : await new Promise<string>((resolve, reject) => {
    const client = g.accounts.oauth2.initTokenClient({
      client_id: cfg.clientId, scope: cfg.scope,
      // Ask for drive.file only. Without this Google adds the YouTube scopes the person gave the same
      // OAuth client, and later the YouTube sign-in picks drive.file up the same way.
      include_granted_scopes: false,
      callback: (r) => (r.access_token ? resolve(r.access_token) : reject(new Error("Google sign-in was cancelled."))),
      error_callback: () => reject(new Error("Google sign-in was cancelled.")),
    });
    client.requestAccessToken({ prompt: "" });
  });
  driveToken = { token, until: Date.now() + 50 * 60_000 };
  return new Promise((resolve) => {
    const view = new g.picker.DocsView(g.picker.ViewId.DOCS_IMAGES_AND_VIDEOS);
    view.setIncludeFolders(true);
    new g.picker.PickerBuilder().setTitle("Pick images and videos for your Ralvana media library").addView(view)
      .enableFeature(g.picker.Feature.MULTISELECT_ENABLED).setOAuthToken(token).setDeveloperKey(cfg.apiKey.trim()).setAppId(cfg.appId.trim())
      // Tell Google which site opened the Picker, so the key's website lock (social.ralvana.com) is checked against it.
      .setOrigin(window.location.origin)
      .setCallback((d) => {
        if (d.action === g.picker.Action.PICKED) resolve({ files: (d.docs ?? []).map((x) => ({ id: x.id, name: x.name })), token });
        else if (d.action === g.picker.Action.CANCEL) resolve(null);
      }).build().setVisible(true);
  });
}

export const importDriveFile = (workspaceId: string, fileId: string, accessToken: string, place: Place = {}) =>
  api<{ item: LibraryItem }>(`/social/${workspaceId}/library/import/drive`, { body: { fileId, accessToken, ...place } }).then((r) => r.item);

// ---------- Canva ----------
export const connectCanvaUrl = (workspaceId: string) => `${API_BASE}/social/connect/canva?workspaceId=${encodeURIComponent(workspaceId)}`;
export const canvaDesigns = (workspaceId: string, q = "", continuation = "") =>
  api<{ designs: CanvaDesign[]; continuation: string | null }>(`/social/${workspaceId}/library/canva/designs?${new URLSearchParams({ ...(q ? { q } : {}), ...(continuation ? { continuation } : {}) })}`);
export const importCanva = (workspaceId: string, body: { designId: string; kind: "image" | "video"; title: string; vertical?: boolean; pages?: number[] } & Place) =>
  api<{ items: LibraryItem[] }>(`/social/${workspaceId}/library/canva/import`, { body }).then((r) => r.items);
export const disconnectCanva = (workspaceId: string) => api(`/social/${workspaceId}/library/canva`, { method: "DELETE" });
