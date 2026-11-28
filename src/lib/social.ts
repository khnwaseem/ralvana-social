"use client";
// Connected accounts, posts and image uploads (ralvana-backend /social routes).
import { useCallback, useEffect, useState } from "react";
import { API_BASE, ApiError, api } from "./api";

export type Network = "facebook" | "instagram" | "linkedin";
export type SocialAccount = {
  id: string; network: Network; networkLabel: string; kind: "page" | "profile" | "person" | "organization"; name: string; username: string; pictureUrl: string;
  status: "active" | "needs_reconnect"; lastError: string; connectedAt: string; connectedByName: string;
  /** LinkedIn only: the day the connection runs out (LinkedIn allows 60 days), or null if it renews itself. */
  expiresAt: string | null;
};
/** Which connect buttons work on this server. */
export type Available = { meta: boolean; linkedin: boolean; linkedinPages: boolean };
export type PostStatus = "scheduled" | "published" | "partial" | "failed" | "cancelled";
export type Target = { accountId: string; network: Network; name: string; status: PostStatus; url: string; error: string; publishedAt: string | null };
export type Post = { id: string; text: string; mediaIds: string[]; mediaUrls: string[]; scheduledAt: string; status: PostStatus; targets: Target[]; createdAt: string; createdByName: string };

export const NETWORK_LABEL: Record<Network, string> = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn" };
/** Most characters each network accepts in one post. */
export const TEXT_LIMIT: Record<Network, number> = { facebook: 63206, instagram: 2200, linkedin: 3000 };
/** How an account is shown in lists: Instagram by @handle, everything else by name. */
export const accountLabel = (a: Pick<SocialAccount, "network" | "name" | "username">) => (a.network === "instagram" && a.username ? `@${a.username}` : a.name);
/** "Facebook Page", "Instagram", "LinkedIn profile", "LinkedIn Page". */
export const accountKind = (a: Pick<SocialAccount, "network" | "kind">) =>
  a.network === "facebook" ? "Facebook Page" : a.network === "linkedin" ? (a.kind === "organization" ? "LinkedIn Page" : "LinkedIn profile") : NETWORK_LABEL[a.network];
export const STATUS_LABEL: Record<PostStatus, string> = { scheduled: "Scheduled", published: "Published", partial: "Partly published", failed: "Failed", cancelled: "Cancelled" };
export const STATUS_BADGE: Record<PostStatus, string> = { scheduled: "blue", published: "teal", partial: "amber", failed: "amber", cancelled: "" };
export const canPost = (role?: string) => role === "owner" || role === "admin" || role === "editor";

/** A full-page link: the API sends the person to Facebook and back to Settings. */
export const connectFacebookUrl = (workspaceId: string) => `${API_BASE}/social/connect/facebook?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to LinkedIn: their own profile, or the company Pages they administer. */
export const connectLinkedInUrl = (workspaceId: string, kind: "person" | "pages" = "person") =>
  `${API_BASE}/social/connect/linkedin?workspaceId=${encodeURIComponent(workspaceId)}&kind=${kind}`;
/** Where "Reconnect" goes for an account. */
export const reconnectUrl = (workspaceId: string, a: Pick<SocialAccount, "network" | "kind">) =>
  a.network === "linkedin" ? connectLinkedInUrl(workspaceId, a.kind === "organization" ? "pages" : "person") : connectFacebookUrl(workspaceId);

export function useAccounts(workspaceId?: string) {
  const [accounts, setAccounts] = useState<SocialAccount[] | null>(null);
  const [available, setAvailable] = useState<Available | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const r = await api<{ accounts: SocialAccount[]; available?: Available }>(`/social/${workspaceId}/accounts`);
      setAccounts(r.accounts); setAvailable(r.available ?? null); setError("");
    }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId]);
  useEffect(() => { reload(); }, [reload]);
  return { accounts, available, error, reload };
}

export function usePosts(workspaceId?: string, range?: { from?: string; to?: string }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState("");
  const from = range?.from, to = range?.to;
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    const q = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) });
    try { setPosts((await api<{ posts: Post[] }>(`/social/${workspaceId}/posts?${q}`)).posts); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId, from, to]);
  useEffect(() => { reload(); }, [reload]);
  return { posts, error, reload };
}

/**
 * Turns any image into a JPEG that Instagram, Facebook and LinkedIn accept: at most 1440px wide, and
 * cropped to between 4:5 (portrait) and 1.91:1 (landscape) if it is narrower or wider.
 */
export async function toPostJpeg(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPEG or PNG).");
  const bmp = await createImageBitmap(file);
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  const ratio = sw / sh;
  if (ratio < 0.8) { const h = Math.round(sw / 0.8); sy = Math.round((sh - h) / 2); sh = h; }
  else if (ratio > 1.91) { const w = Math.round(sh * 1.91); sx = Math.round((sw - w) / 2); sw = w; }
  const scale = Math.min(1, 1440 / sw);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); // PNG transparency → white
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("Couldn't read that image.");
  return blob;
}

export async function uploadImage(workspaceId: string, jpeg: Blob): Promise<string> {
  const res = await fetch(`${API_BASE}/social/${workspaceId}/media`, { method: "POST", credentials: "include", headers: { "Content-Type": "image/jpeg" }, body: jpeg });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Upload failed (${res.status})`, res.status, data.code ?? "");
  return data.media.id as string;
}

export const fmtWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
