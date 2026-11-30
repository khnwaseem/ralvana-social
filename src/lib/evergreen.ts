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
  /** Added by smart reposting: how it did, whether by itself, and whether it has an AI version. */
  smart: { score: number | null; engagement: number | null; auto: boolean; ai: boolean; at: string } | null;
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

// ---------- Smart reposting (ralvana-backend services/smartRepost.js) ----------
// The best old posts, found from their engagement against each account's average, suggested for the
// evergreen queue or added by themselves (auto, up to a few a week).
export type SmartSettings = {
  on: boolean; mode: "suggest" | "auto"; minAgeDays: number; minScore: number; gapDays: number; maxRepeats: number; maxPerWeek: number;
  excludeDated: boolean; aiReword: boolean; accountIds: string[]; lastScanAt: string | null; nextScanAt: string | null;
};
export type SmartAccountNumbers = { accountId: string; name: string; network: Network; engagement: number; likes: number | null; comments: number | null; shares: number | null; views: number | null; score: number; url: string };
export type SmartRow = { postId: string; score: number; engagement: number; accounts: SmartAccountNumbers[]; postedAt: string; reason?: string; post: Post };
export type SmartView = {
  settings: SmartSettings; evergreenOn: boolean; ai: { rewrite: boolean };
  scan: null | {
    at: string; tooNew: number; suggestions: SmartRow[]; leftOut: SmartRow[];
    counted: { accountId: string; name: string; network: Network; posts: number; average: number }[];
    noData: { accountId: string; name: string; network: Network; why: string }[];
  };
  dismissed: number; addedThisWeek: number;
  limits: { ages: number[]; scores: number[]; gaps: number[]; repeats: number[]; perWeek: { min: number; max: number }; minEngagement: number };
  result?: { added: number; suggestions: number; leftOut: number } | null;
};
const smartBase = (ws: string) => `${base(ws)}/smart`;
export const getSmart = (ws: string) => api<SmartView>(smartBase(ws));
export const saveSmart = (ws: string, body: Partial<Omit<SmartSettings, "lastScanAt" | "nextScanAt">>) => api<SmartView>(`${smartBase(ws)}/settings`, { method: "PUT", body });
export const scanSmart = (ws: string) => api<SmartView>(`${smartBase(ws)}/scan`, { method: "POST", body: {} });
export const addSmart = (ws: string, postId: string, body: { aiReword?: boolean }) =>
  api<SmartView & { item: EvergreenItem; aiVersion: { made: boolean; note: string } }>(`${smartBase(ws)}/${encodeURIComponent(postId)}/add`, { body });
export const dismissSmart = (ws: string, postId: string, dismiss = true) =>
  api<SmartView>(`${smartBase(ws)}/${encodeURIComponent(postId)}/dismiss`, { method: dismiss ? "POST" : "DELETE", ...(dismiss ? { body: {} } : {}) });
/** "2.4×" — how a post did against its account's average. */
export const fmtScore = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}×`;
export const monthsLabel = (days: number) => (days >= 365 ? "12 months" : days < 60 ? "1 month" : `${Math.round(days / 30)} months`);
