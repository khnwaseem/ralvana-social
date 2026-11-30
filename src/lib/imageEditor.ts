// Image editor (Compose and Media library): the shapes each network wants, filter looks, and small
// image helpers. The editor itself is src/components/editor/ImageEditor.tsx (built on fabric.js).
import { api, API_BASE } from "./api";
import type { Network } from "./social";

export type ShapeId = "original" | "square" | "portrait" | "landscape" | "wide" | "tall" | "story";
export type Shape = { id: ShapeId; label: string; ratio: string; w: number; h: number; nets: string; note?: string };

/** Output sizes, in the pixels each network recommends. "original" keeps the photo's own shape. */
export const SHAPES: Shape[] = [
  { id: "original", label: "Original", ratio: "As is", w: 0, h: 0, nets: "Keeps the photo's shape" },
  { id: "square", label: "Square", ratio: "1:1", w: 1080, h: 1080, nets: "Instagram, Facebook, LinkedIn, Threads, X" },
  { id: "portrait", label: "Portrait", ratio: "4:5", w: 1080, h: 1350, nets: "Instagram and Facebook feed (tallest they show)" },
  { id: "landscape", label: "Landscape", ratio: "1.91:1", w: 1200, h: 628, nets: "Facebook, LinkedIn, X link-style images" },
  { id: "wide", label: "Wide", ratio: "16:9", w: 1280, h: 720, nets: "YouTube thumbnails, X, Bluesky, Telegram" },
  { id: "tall", label: "Pin", ratio: "2:3", w: 1000, h: 1500, nets: "Pinterest", note: "Posts to other networks are trimmed to 4:5." },
  { id: "story", label: "Story", ratio: "9:16", w: 1080, h: 1920, nets: "Stories, TikTok, Snapchat", note: "Feed posts are trimmed to 4:5." },
];
export const shapeOf = (id: ShapeId) => SHAPES.find((s) => s.id === id)!;

/** The shape that suits every picked network best. */
export function suggestShape(nets: Network[]): ShapeId {
  if (!nets.length) return "original";
  if (nets.includes("youtube")) return "wide";
  if (nets.every((n) => n === "pinterest")) return "tall";
  if (nets.includes("instagram") || nets.includes("facebook")) return "portrait";
  if (nets.includes("linkedin") && nets.length === 1) return "landscape";
  return "square";
}

export type Look = { id: string; label: string };
/** Filter looks; the editor maps each to fabric filters. */
export const LOOKS: Look[] = [
  { id: "none", label: "None" }, { id: "bright", label: "Bright" }, { id: "warm", label: "Warm" }, { id: "cool", label: "Cool" },
  { id: "vivid", label: "Vivid" }, { id: "fade", label: "Fade" }, { id: "mono", label: "Mono" }, { id: "vintage", label: "Vintage" },
];

export type TextFont = { label: string; family: string; weight: number };
export const FONTS: TextFont[] = [
  { label: "Archivo Black", family: "Archivo", weight: 800 },
  { label: "Instrument Sans", family: "Instrument Sans", weight: 600 },
  { label: "Plex Mono", family: "IBM Plex Mono", weight: 600 },
  { label: "Georgia", family: "Georgia", weight: 700 },
  { label: "System", family: "system-ui", weight: 700 },
];
/** Prism colours plus white and black, for text and backgrounds. */
export const COLORS = ["#FFFFFF", "#0F1B3D", "#3B5BFD", "#14B8A6", "#F5A524", "#E11D48", "#000000"];

/** Loads a picture as a canvas no bigger than `max` px on its longest side (API images with the session cookie). */
export async function loadPicture(url: string, max = 2048): Promise<HTMLCanvasElement> {
  let blob: Blob;
  if (url.startsWith("blob:") || url.startsWith("data:")) blob = await (await fetch(url)).blob();
  else {
    const res = await fetch(url, { credentials: url.startsWith(API_BASE) ? "include" : "omit" });
    if (!res.ok) throw new Error("That image couldn't be loaded. Try again.");
    blob = await res.blob();
  }
  return blobToCanvas(blob, max);
}

export async function blobToCanvas(blob: Blob, max = 2048): Promise<HTMLCanvasElement> {
  if (blob.type && !blob.type.startsWith("image/")) throw new Error("Choose an image file (JPEG, PNG or WebP).");
  const bmp = await createImageBitmap(blob).catch(() => { throw new Error("That image couldn't be read. Try a JPEG or PNG."); });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * scale)); c.height = Math.max(1, Math.round(bmp.height * scale));
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** The picture turned a quarter to the right. */
export function rotated(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.height; c.height = src.width;
  const ctx = c.getContext("2d")!;
  ctx.translate(c.width, 0); ctx.rotate(Math.PI / 2); ctx.drawImage(src, 0, 0);
  return c;
}

/** A copy with near-white made see-through, so a logo on a white background sits on the photo. */
export function clearWhite(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width; c.height = src.height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const low = Math.min(d[i], d[i + 1], d[i + 2]);
    // Fully clear above 245, soft edge from 215 so anti-aliased edges don't leave a white halo.
    if (low > 215) d[i + 3] = Math.round(d[i + 3] * Math.max(0, Math.min(1, (245 - low) / 30)));
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** True when the picture's corners are near-white (a logo on a white background). */
export function hasWhiteCorners(src: HTMLCanvasElement): boolean {
  const ctx = src.getContext("2d", { willReadFrequently: true })!;
  const pts = [[1, 1], [src.width - 2, 1], [1, src.height - 2], [src.width - 2, src.height - 2]];
  return pts.every(([x, y]) => { const p = ctx.getImageData(Math.max(0, x), Math.max(0, y), 1, 1).data; return p[3] > 200 && Math.min(p[0], p[1], p[2]) > 235; });
}

export type BrandLogo = { id: string; label: string; url: string };
export type BrandBits = { logos: BrandLogo[]; colors: string[]; fonts: string[] };

/**
 * Logos, colours and fonts from the brand kit (the portfolio's kit when one is picked, else the
 * workspace's). Empty when the brand kit isn't there yet.
 */
export async function brandBits(workspaceId: string, portfolioId?: string | null): Promise<BrandBits> {
  type Kit = { logos?: { id: string; label?: string; url: string }[]; colors?: { hex: string }[]; fonts?: { heading?: string; body?: string } };
  try {
    const r = await api<{ kits?: { workspace?: Kit; portfolios?: Record<string, { effective?: Kit }> } }>(`/social/${workspaceId}/brand`);
    const kit = (portfolioId && r.kits?.portfolios?.[portfolioId]?.effective) || r.kits?.workspace;
    if (!kit) return { logos: [], colors: [], fonts: [] };
    return {
      logos: (kit.logos ?? []).filter((l) => l.url).map((l) => ({ id: l.id, label: l.label || "Logo", url: l.url })),
      colors: (kit.colors ?? []).map((c) => c.hex).filter((h) => /^#[0-9a-f]{6}$/i.test(h)),
      fonts: [kit.fonts?.heading, kit.fonts?.body].filter((f): f is string => !!f && /^[\w \-]{2,60}$/.test(f)),
    };
  } catch { return { logos: [], colors: [], fonts: [] }; }
}

/** Loads a brand font from Google Fonts (best effort); resolves true when it can be drawn. */
export async function loadWebFont(family: string): Promise<boolean> {
  if (document.fonts.check(`700 20px "${family}"`) && [...document.fonts].some((f) => f.family.replace(/"/g, "") === family)) return true;
  const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@400;700&display=swap`;
  if (!document.querySelector(`link[href="${href}"]`)) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l);
    await new Promise((r) => { l.onload = r; l.onerror = r; setTimeout(r, 4000); });
  }
  try { const got = await document.fonts.load(`700 40px "${family}"`); return got.length > 0; } catch { return false; }
}

/** A canvas as a JPEG for the library (under its 8 MB limit). */
export async function toJpeg(c: HTMLCanvasElement): Promise<Blob> {
  for (const q of [0.9, 0.82, 0.7]) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    if (b && b.size <= 8 * 1024 * 1024) return b;
  }
  throw new Error("The edited image came out too big. Try a smaller shape.");
}
