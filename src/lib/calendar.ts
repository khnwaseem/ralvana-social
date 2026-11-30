// Calendar helpers: dates in the browser's time zone, what a post costs, and handing a draft to Compose.
import { API_BASE } from "./api";
import { money, type Currency } from "./money";
import type { Network, Post, Prices } from "./social";

export type View = "month" | "week" | "day";
export const VIEWS: View[] = ["month", "week", "day"];
export const VIEW_LABEL: Record<View, string> = { month: "Month", week: "Week", day: "Day" };

/** "2026-10-31": a day in the browser's time zone. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromDayKey = (k: string) => { const [y, m, d] = k.split("-").map(Number); return y && m && d ? new Date(y, m - 1, d) : null; };
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
/** The Monday on or before the day. */
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
export const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);
export const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
/** The same day at a time of day (minutes after midnight). */
export const atMinutes = (day: Date, mins: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(mins / 60), mins % 60);

/** What the calendar shows for a view and a day: [from, to) and the days in it. */
export function rangeFor(view: View, anchor: Date) {
  if (view === "day") { const from = startOfDay(anchor); return { from, to: addDays(from, 1), days: [from] }; }
  if (view === "week") { const from = startOfWeek(anchor); return { from, to: addDays(from, 7), days: Array.from({ length: 7 }, (_, i) => addDays(from, i)) }; }
  // Month: from the Monday on or before the 1st, six weeks.
  const from = startOfWeek(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  return { from, to: addDays(from, 42), days: Array.from({ length: 42 }, (_, i) => addDays(from, i)) };
}

export const fmtTime = (d: Date | string) => new Date(d).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
export const fmtHour = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: "numeric" });
export const fmtDayLong = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
export function titleFor(view: View, anchor: Date) {
  if (view === "month") return anchor.toLocaleString(undefined, { month: "long", year: "numeric" });
  if (view === "day") return anchor.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const { from } = rangeFor("week", anchor);
  const to = addDays(from, 6);
  const sameMonth = from.getMonth() === to.getMonth();
  return `${from.toLocaleDateString(undefined, { day: "numeric", ...(sameMonth ? {} : { month: "short" }) })} – ${to.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
}

/** "2026-11-28T18:30" for <input type="datetime-local">, in the browser's time zone. */
export const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** A post that hasn't started going out (or still waits for approval) can be moved, edited or cancelled. */
export const isWaiting = (p: Post) =>
  p.status === "draft" || p.status === "pending_approval" || p.status === "changes_requested" || (p.status === "scheduled" && p.targets.every((t) => t.status === "scheduled" && t.progress == null && !t.stage));
export const canRetry = (p: Post) => (p.status === "failed" || p.status === "partial") && p.targets.some((t) => t.status === "failed") && !p.video?.deleted;
/** The first problem worth showing on a post (a failed account, or a temporary error while retrying). */
export const problemOf = (p: Post) => p.targets.find((t) => t.status === "failed")?.error || p.targets.find((t) => t.status === "scheduled" && t.error)?.error || "";

/**
 * About what a post costs, from the live prices: each account's post price (X: with or without a
 * link). An account with free posts left pays only the platform's own extra. Failed and cancelled
 * accounts aren't charged. Before the monthly free allowance and volume discounts, so "about".
 */
export function postCost(p: Post, prices: Prices | null) {
  if (!prices) return null;
  const cur = prices.currency as Currency;
  let rate = 0, free = 0;
  for (const t of p.targets) {
    if (t.status === "failed" || t.status === "cancelled") continue;
    const pl = prices.platforms.find((x) => x.network === t.network);
    if (!pl) continue;
    const link = t.network === "x" && !!p.x?.link;
    const full = link && pl.linkPostRate != null ? pl.linkPostRate : pl.postRate;
    const extra = link && pl.extraLinkPost != null ? pl.extraLinkPost : pl.extraPost;
    const isFree = t.status === "published" ? !!t.free : (prices.accountsFree?.[t.accountId] ?? 0) > 0;
    if (isFree) free++;
    rate += isFree ? extra : full;
  }
  return { amount: money(Math.round(rate / 100), cur), zero: rate === 0, free };
}

/** Where an uploaded image can be seen (the API serves it). */
export const mediaPreview = (id: string) => `${API_BASE}/social/media/${encodeURIComponent(id)}`;

/** A post started in the Calendar, carried over to Compose for the options the Calendar doesn't have. */
/** feedItem: the RSS article it came from (Feeds → Write post), marked as posted once the post is made. */
/** aiBrief: start Compose with "Write with AI" open and this brief filled in (from a special day).
 * plan: an AI month planner draft (lib/planner.ts), removed once the post is made. */
export type Draft = { text: string; accountIds: string[]; imageId?: string; imageIds?: string[]; at?: string; feedItem?: { id: string; title: string }; aiBrief?: string; plan?: { id: string; texts: Partial<Record<Network, string>>; title: string; imageIdea: string } };
const DRAFT_KEY = "ralvana_calendar_draft";
export function saveDraft(d: Draft) { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* private mode: Compose starts empty but gets ?at= */ } }
export function takeDraft(): Draft | null {
  try { const s = sessionStorage.getItem(DRAFT_KEY); sessionStorage.removeItem(DRAFT_KEY); return s ? (JSON.parse(s) as Draft) : null; } catch { return null; }
}
export const composeUrl = (at?: Date, portfolioId?: string, draft = false) => {
  const q = new URLSearchParams({ ...(at ? { at: at.toISOString() } : {}), ...(portfolioId ? { portfolio: portfolioId } : {}), ...(draft ? { draft: "1" } : {}) });
  return `/dashboard/compose${q.size ? `?${q}` : ""}`;
};

/**
 * Lays out posts in a day's timeline: posts closer together than `span` minutes sit side by side.
 * Returns each post's column and how many columns its group has.
 */
export function layoutDay(list: Post[], span: number) {
  const sorted = [...list].sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : 1));
  const out = new Map<string, { col: number; cols: number }>();
  let group: { id: string; end: number; col: number }[] = [];
  let groupEnd = -1;
  const flush = () => { const cols = Math.max(1, ...group.map((g) => g.col + 1)); for (const g of group) out.set(g.id, { col: g.col, cols }); group = []; };
  for (const p of sorted) {
    const m = minutesOf(new Date(p.scheduledAt));
    if (m >= groupEnd) { flush(); groupEnd = -1; }
    const used = new Set(group.filter((g) => g.end > m).map((g) => g.col));
    let col = 0; while (used.has(col)) col++;
    group.push({ id: p.id, end: m + span, col });
    groupEnd = Math.max(groupEnd, m + span);
  }
  flush();
  return out;
}
