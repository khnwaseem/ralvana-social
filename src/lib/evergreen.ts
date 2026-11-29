// Evergreen queue (ralvana-backend services/evergreen.js): good posts that repost themselves into
// weekly time slots, so the calendar never runs empty. Each repost is a normal post: it shows in
// the Calendar and Queue, and is charged per post from the wallet when it goes out.
import { api } from "./api";
import type { Network, Post, Prices } from "./social";
import { money, type Currency } from "./money";

export type Slot = { day: number; time: string };
export type EvergreenSettings = {
  on: boolean; slots: Slot[]; timeZone: string; aheadDays: number; onlyEmptyDays: boolean;
  /** "ok", or why reposts are paused: "wallet", "cap", "contract", "suspended". */
  state: string; stateNote: string; stateAt: string | null; lastFillAt: string | null;
};
export type EvergreenItem = {
  id: string; versions: { n: number; text: string; texts: Partial<Record<Network, string>> | null }[]; mediaIds: string[]; accountIds: string[];
  intervalDays: number; maxRepeats: number; paused: boolean; repeats: number; lastAt: string | null; nextVersion: number;
  sourcePostId: string; note: string; noteAt: string | null; createdAt: string; createdByName: string; done: boolean;
};
export type EvergreenView = {
  settings: EvergreenSettings; items: EvergreenItem[]; upcoming: Post[]; sent: number; openSlots: string[];
  limits: { maxItems: number; maxVersions: number; intervals: { min: number; max: number; default: number }; maxRepeats: number; ahead: { min: number; max: number; default: number }; strict: Network[]; notEvergreen: Partial<Record<Network, string>> };
  removed?: number;
};

const base = (ws: string) => `/social/${ws}/evergreen`;
export const getEvergreen = (ws: string) => api<EvergreenView>(base(ws));
export const saveEvergreenSettings = (ws: string, body: Partial<Pick<EvergreenSettings, "on" | "slots" | "timeZone" | "aheadDays" | "onlyEmptyDays">>) =>
  api<EvergreenView>(`${base(ws)}/settings`, { method: "PUT", body });
export const fillEvergreen = (ws: string) => api<EvergreenView & { fill: { made: number; state: string; note: string } }>(`${base(ws)}/fill`, { method: "POST", body: {} });
export const addEvergreen = (ws: string, body: { postId?: string; versions?: string[]; mediaIds?: string[]; accountIds?: string[]; intervalDays?: number; maxRepeats?: number }) =>
  api<EvergreenView & { item: EvergreenItem }>(base(ws), { body });
export const updateEvergreen = (ws: string, id: string, body: { versions?: (string | { text: string; texts?: Partial<Record<Network, string>> | null })[]; accountIds?: string[]; intervalDays?: number; maxRepeats?: number; paused?: boolean }) =>
  api<EvergreenView & { item: EvergreenItem }>(`${base(ws)}/${encodeURIComponent(id)}`, { method: "PATCH", body });
export const removeEvergreen = (ws: string, id: string) => api<EvergreenView>(`${base(ws)}/${encodeURIComponent(id)}`, { method: "DELETE" });

export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Monday first, the way people plan a week. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0];

// Some browsers still call India's zone by its old name.
export const browserZone = () => { try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; return z === "Asia/Calcutta" ? "Asia/Kolkata" : z; } catch { return "UTC"; } };
/** "10:00" → "10:00 AM" in the person's own style. */
export const fmtSlotTime = (t: string) => new Date(`2000-01-01T${t}:00`).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/**
 * About what one repost to these accounts costs, from the live prices (the post price plus each
 * platform's own extra; X more with a link). Accounts with free posts left pay only the extra.
 */
export function repostRate(accountIds: string[], networks: Record<string, Network>, prices: Prices | null, xLink = false) {
  if (!prices) return null;
  let rate = 0;
  for (const id of accountIds) {
    const pl = prices.platforms.find((x) => x.network === networks[id]);
    if (!pl) continue;
    const link = networks[id] === "x" && xLink;
    const full = link && pl.linkPostRate != null ? pl.linkPostRate : pl.postRate;
    const extra = link && pl.extraLinkPost != null ? pl.extraLinkPost : pl.extraPost;
    rate += (prices.accountsFree?.[id] ?? 0) > 0 ? extra : full;
  }
  return rate;
}
export const rateMoney = (rate: number, prices: Prices) => money(Math.round(rate / 100), prices.currency as Currency);
