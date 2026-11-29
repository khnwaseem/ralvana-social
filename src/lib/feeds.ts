// RSS auto-post: blog and website feeds whose new articles become posts (API: /social/:ws/feeds).
import { api } from "./api";
import type { Network } from "./social";

export type FeedMode = "review" | "auto";
export type FeedAi = { on: true; tone: string; language: string } | null;
export type Feed = {
  id: string; url: string; title: string; siteUrl: string; accountIds: string[]; mode: FeedMode; template: string; image: boolean;
  ai: FeedAi; delayMinutes: number; perDay: number; status: "active" | "paused" | "error";
  lastCheckedAt: string | null; nextCheckAt: string | null; lastError: string; createdAt: string; createdByName: string;
};
export type FeedItemStatus = "earlier" | "new" | "scheduled" | "dismissed" | "failed";
export type FeedItem = {
  id: string; feedId: string; title: string; link: string; summary: string; imageUrl: string; publishedAt: string | null;
  foundAt: string; status: FeedItemStatus; postId: string | null; error: string; note: string;
};
export type FeedPreview = { url: string; title: string; siteUrl: string; count: number; items: { title: string; link: string; summary: string; imageUrl: string; publishedAt: string | null }[] };
export type FeedSettings = { accountIds: string[]; mode: FeedMode; template: string; image: boolean; ai: FeedAi; delayMinutes: number; perDay: number };

export const DEFAULT_TEMPLATE = "{title}\n\n{link}";
export const DELAYS: { m: number; label: string }[] = [
  { m: 0, label: "As soon as it's found" }, { m: 30, label: "30 minutes later" }, { m: 60, label: "1 hour later" }, { m: 120, label: "2 hours later" },
  { m: 240, label: "4 hours later" }, { m: 480, label: "8 hours later" }, { m: 1440, label: "The next day" },
];
/** Networks a feed can't post to by itself (each needs a choice made per post in Compose). */
export const NOT_IN_FEEDS: Partial<Record<Network, string>> = {
  youtube: "YouTube needs a video",
  pinterest: "Pinterest needs a board for each Pin",
  tiktok: "TikTok asks who can see each post",
};
export const ITEM_LABEL: Record<FeedItemStatus, string> = { new: "To review", failed: "Not posted", scheduled: "Posted", earlier: "Earlier", dismissed: "Skipped" };

const base = (ws: string) => `/social/${ws}/feeds`;
export const listFeeds = (ws: string) => api<{ feeds: Feed[]; items: FeedItem[]; max: number; networks: Network[] }>(base(ws));
export const previewFeed = (ws: string, url: string) => api<FeedPreview>(`${base(ws)}/preview`, { body: { url } });
export const addFeed = (ws: string, body: FeedSettings & { url: string }) => api<{ feed: Feed }>(base(ws), { body });
export const updateFeed = (ws: string, id: string, body: Partial<FeedSettings> & { status?: "active" | "paused" }) => api<{ feed: Feed }>(`${base(ws)}/${id}`, { method: "PATCH", body });
export const removeFeed = (ws: string, id: string) => api<{ ok: true }>(`${base(ws)}/${id}`, { method: "DELETE" });
export const checkFeed = (ws: string, id: string) => api<{ new: number; posted: number }>(`${base(ws)}/${id}/check`, { body: {} });
export const draftItem = (ws: string, feedId: string, itemId: string) => api<{ text: string; imageId: string | null; accountIds: string[] }>(`${base(ws)}/${feedId}/items/${itemId}/draft`, { body: {} });
export const setItemStatus = (ws: string, feedId: string, itemId: string, status: "dismissed" | "new") => api<{ ok: true }>(`${base(ws)}/${feedId}/items/${itemId}/status`, { body: { status } });

/** The template filled in with an article, as the post would read (before any network shortens it). */
export const renderTemplate = (t: string, a: { title: string; link: string; summary: string }, site = "") =>
  (t || DEFAULT_TEMPLATE).replaceAll("{title}", a.title).replaceAll("{link}", a.link).replaceAll("{summary}", a.summary).replaceAll("{site}", site).replace(/\n{3,}/g, "\n\n").trim();
