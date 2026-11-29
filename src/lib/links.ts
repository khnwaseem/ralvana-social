// Tracked links: short links (qrfy.cc) that count clicks, made only when the customer chooses to.
// ₹1 per new link and ₹0.05 per click by default (Admin → Pricing), paid from the prepaid wallet.
import { api } from "@/lib/api";
import { money, type Currency } from "@/lib/money";

export type LinkStatus = "active" | "paused" | "paused_wallet" | "blocked";
export type TrackedLink = {
  code: string; shortUrl: string; url: string; host: string; title: string; status: LinkStatus;
  clicks: number; missed: number; postIds: string[]; accountIds: string[]; createdAt: string; createdByName: string;
  chargedMinor: number; syncedAt: string | null; inputs?: string[];
};
export type LinkPrices = { ready: boolean; currency: string; linkMinor: number; clickMinor: number; linkRate: number; clickRate: number };
export type LinkQuote = LinkPrices & { links: { url: string; host: string; inputs: string[]; existing: TrackedLink | null }[]; newCount: number; addMinor: number; allowed: boolean };
export type Made = { links: (TrackedLink | null)[]; failed: { url: string; error: string }[]; created: number; chargedMinor: number; currency: string };
export type Count = { name: string; clicks: number };
export type LinkStats = {
  from: string; to: string; ready: boolean; links: number; clicks: number; unique: number; error?: string;
  series: { date: string; clicks: number; unique: number }[]; countries: Count[]; devices: Count[]; sources: Count[]; apps: Count[];
  top: (TrackedLink & { periodClicks: number; periodUnique: number })[];
};

export const STATUS_LABEL: Record<LinkStatus, string> = { active: "Active", paused: "Paused", paused_wallet: "Paused: wallet empty", blocked: "Blocked" };

/** "₹1 per new link + ₹0.05 per click" */
export const priceLine = (p: Pick<LinkPrices, "currency" | "linkRate" | "clickRate">) =>
  `${money(p.linkRate, p.currency as Currency, "rate")} per new link + ${money(p.clickRate, p.currency as Currency, "rate")} per click`;

// Links in a post's text: http(s) or www., without trailing punctuation. Already-short links are left alone.
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
const SHORT = /^(?:https?:\/\/)?(?:www\.)?(?:qrfy\.cc|eskillsfy\.com|test\.eskillsfy\.com)\//i;
export function linksIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(URL_RE)) {
    const u = m[0].replace(/[.,!?;:)\]}>]+$/, "");
    if (u.length > 10 && !SHORT.test(u) && !out.includes(u)) out.push(u);
  }
  return out;
}
/** The text with each tracked link's typed form swapped for its short link. */
export function swapLinks(text: string, made: (TrackedLink | null)[]) {
  let t = text;
  for (const l of made) for (const i of l?.inputs ?? []) t = t.split(i).join(l!.shortUrl);
  return t;
}

export const quoteLinks = (ws: string, urls: string[], signal?: AbortSignal) => api<LinkQuote>(`/social/${ws}/links/quote`, { body: { urls }, signal });
export const makeLinks = (ws: string, urls: string[], expectMinor: number, title = "") => api<Made>(`/social/${ws}/links`, { body: { urls, expectMinor, title } });
