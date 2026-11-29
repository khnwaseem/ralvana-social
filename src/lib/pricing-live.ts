// Prices for the public pages' own text (FAQ answers, page copy, llms.txt, JSON-LD), read on the
// server from the live price book (GET /pricing/social), which the team edits in the admin panel.
// Nothing about prices is hard-coded on the site: if the API can't be reached, the copy simply
// points to the pricing page, and the page is built again a few minutes later (ISR).
// Amounts shown to people (₹, $, AED, €) come from the client components, in the visitor's currency.
import { API_BASE } from "./api";
import type { Pricing } from "./types";

/** How often the public pages read prices again, in seconds. */
export const PRICES_REVALIDATE = 600;

export async function getPricing(currency = "USD"): Promise<Pricing | null> {
  try {
    const r = await fetch(`${API_BASE}/pricing/social?currency=${currency}`, { next: { revalidate: PRICES_REVALIDATE } });
    return r.ok ? ((await r.json()) as Pricing) : null;
  } catch {
    return null;
  }
}

/** The pricing rules, in words, from the self-serve (Business) prices. No amounts, no currency. */
export type PriceFacts = {
  freeAccounts: boolean; freeSeats: boolean;
  /** Free posts each connected social account gets once (pay per post). */
  welcomePosts: number;
  /** Free posts every month (the older monthly allowance), 0 when there is none. */
  monthlyFreePosts: number;
  aiPaid: boolean; videoPaid: boolean;
  /** Videos up to this size cost nothing extra (video size bands), or null when videos are priced per GB only. */
  videoFreeMb: number | null;
  /** X has its own price on top, charged from the first post. */
  xExtra: boolean;
  /** Posts get cheaper with volume. */
  tiers: boolean;
  /** The cheapest post price in the currency the prices were read in (rate units), for JSON-LD. */
  lowPostRate: number | null; currency: string;
  /** AI tools customers can use somewhere (switched on and with a working model). Empty: AI isn't shown. */
  aiTasks: string[];
};

export function priceFacts(p: Pricing | null): PriceFacts | null {
  const t = p?.accountTypes?.business;
  if (!p || !t?.rates) return null;
  const plats = t.platforms ?? [];
  const postRates = (plats.length ? plats.map((x) => x.postRate) : [t.rates.post]).filter((n) => n > 0);
  return {
    freeAccounts: !t.rates.account && plats.every((x) => !x.accountRate),
    freeSeats: !t.rates.seat,
    welcomePosts: t.welcomePosts ?? 0,
    monthlyFreePosts: t.allowance?.post ?? 0,
    aiPaid: (t.rates.ai_credit ?? 0) > 0,
    videoPaid: (t.rates.video_m ?? 0) > 0 || (t.rates.video_l ?? 0) > 0 || (t.rates.video_gb ?? 0) > 0,
    videoFreeMb: t.videoBands ? t.videoBands.freeMb : null,
    xExtra: plats.some((x) => x.network === "x" && (x.extraPost > 0 || (x.extraLinkPost ?? 0) > 0)),
    tiers: (t.tiers ?? []).some((x) => x.pct < 100),
    lowPostRate: postRates.length ? Math.min(...postRates) : null,
    currency: p.currency,
    aiTasks: p.ai?.tasks ?? [],
  };
}

/** The pricing answer used in the FAQ, llms.txt and page copy, written from the live rules. */
export function pricingSummary(f: PriceFacts | null): string {
  if (!f) return "There are no fixed plans: you top up a prepaid wallet and pay only for what you use. The current prices, in INR, USD, AED or EUR, are on the pricing page.";
  const free = [f.freeAccounts && "connecting social accounts", f.freeSeats && "adding your team"].filter(Boolean) as string[];
  const parts = [
    "There are no plans or monthly fees.",
    free.length ? `${cap(free.join(" and "))} ${free.length > 1 ? "are" : "is"} free.` : "",
    "You pay for each post that goes live, from a prepaid wallet you top up.",
    f.welcomePosts ? `Every social account you connect gets its first ${f.welcomePosts} post${f.welcomePosts === 1 ? "" : "s"} free, once${f.xExtra ? " (X posts are charged from the first one, because X charges for each)" : ""}. Reconnecting an account doesn't reset them.` : "",
    f.videoFreeMb != null ? `Videos up to ${f.videoFreeMb} MB cost nothing extra; bigger ones are priced by size.` : f.videoPaid ? "Videos add a small charge by size." : "",
    f.aiPaid && f.aiTasks.length ? "AI tools are paid in AI credits from the same wallet; you see the price before anything runs." : "",
    f.monthlyFreePosts ? `${f.monthlyFreePosts.toLocaleString("en-US")} posts each month are free.` : "",
    f.tiers ? "Posts get cheaper as you post more." : "",
    "Failed or cancelled posts are never charged.",
  ];
  return parts.filter(Boolean).join(" ");
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
