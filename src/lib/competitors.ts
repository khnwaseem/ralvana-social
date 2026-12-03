// Competitor tracking (ralvana-backend services/competitors.js). Ralvana reads Instagram (business and
// creator accounts), YouTube, Bluesky and Mastodon once a day through their official APIs; Facebook,
// LinkedIn and the rest have no official way to read someone else's account, so their numbers are
// typed in by hand and charted the same way.
import { api } from "./api";

export type AutoNetwork = "instagram" | "youtube" | "bluesky" | "mastodon";
export type ManualNetwork = "youtube" | "facebook" | "linkedin" | "x" | "tiktok" | "threads" | "pinterest" | "other";
export type RivalNetwork = AutoNetwork | ManualNetwork;

export type RivalPost = { id: string; text: string; at: string; url: string; imageUrl: string; likes: number | null; comments: number | null; shares: number | null; views?: number | null; engagement: number };
export type RivalTotals = { posts: number; likes: number | null; comments: number | null; shares: number | null; views: number | null; engagement: number; perPost: number; rate: number | null };
export type RivalDay = { date: string; followers: number | null; mediaCount: number | null; note: string; byName: string; source: "auto" | "manual" };
export type Competitor = {
  id: string; network: RivalNetwork; networkLabel: string; mode: "auto" | "manual"; portfolioId: string | null;
  name: string; username: string; pictureUrl: string; url: string; status: "active" | "paused"; pauseReason: "" | "user" | "wallet" | "youtube";
  lastError: string; checkedAt: string | null; createdAt: string; createdByName: string;
  followers: number | null; following: number | null; mediaCount: number | null; followerChange: number | null; followerChangePct: number | null;
  history: RivalDay[]; totals: RivalTotals | null; postsPerWeek: number | null; postsInPeriod: number | null; topPosts: RivalPost[];
};
export type CompetitorList = {
  period: number; competitors: Competitor[];
  prices: { currency: string; auto: number; manual: number; contract: boolean };
  networks: { auto: { id: AutoNetwork; label: string; hint: string }[]; manual: { id: ManualNetwork; label: string; why: string }[] };
  ready: Record<AutoNetwork, { ready: boolean; need: string }>;
  limits: { max: number; total: number };
};
export type Lookup = { network: AutoNetwork; ref: string; name: string; username: string; pictureUrl: string; url: string; followers: number | null; mediaCount: number | null; recentPosts: number };

const base = (ws: string) => `/social/${ws}/competitors`;
const qs = (o: Record<string, string | number | undefined>) => {
  const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&");
  return p ? `?${p}` : "";
};

export const listCompetitors = (ws: string, days: number, portfolioId?: string) => api<CompetitorList>(`${base(ws)}${qs({ days, portfolioId })}`);
export const lookupCompetitor = (ws: string, network: AutoNetwork, handle: string, portfolioId?: string) =>
  api<{ account: Lookup }>(`${base(ws)}/lookup`, { body: { network, handle, portfolioId: portfolioId || undefined } }).then((r) => r.account);
export const addCompetitor = (ws: string, body: Record<string, unknown>, days: number) => api<{ competitor: Competitor }>(`${base(ws)}${qs({ days })}`, { body }).then((r) => r.competitor);
export const updateCompetitor = (ws: string, id: string, body: Record<string, unknown>, days: number) =>
  api<{ competitor: Competitor }>(`${base(ws)}/${id}${qs({ days })}`, { method: "PATCH", body }).then((r) => r.competitor);
export const removeCompetitor = (ws: string, id: string) => api<{ ok: true }>(`${base(ws)}/${id}`, { method: "DELETE" });
export const refreshCompetitor = (ws: string, id: string, days: number) => api<{ competitor: Competitor }>(`${base(ws)}/${id}/refresh${qs({ days })}`, { method: "POST" }).then((r) => r.competitor);
export const addEntry = (ws: string, id: string, body: { followers: string; mediaCount?: string; date?: string; note?: string }, days: number) =>
  api<{ competitor: Competitor }>(`${base(ws)}/${id}/entries${qs({ days })}`, { body }).then((r) => r.competitor);
export const removeEntry = (ws: string, id: string, date: string, days: number) =>
  api<{ competitor: Competitor }>(`${base(ws)}/${id}/entries/${date}${qs({ days })}`, { method: "DELETE" }).then((r) => r.competitor);

/** Short "12.5K", "1.2M" for big counts in tight spots; full numbers elsewhere. */
export function compact(n: number | null | undefined) {
  if (n == null) return "–";
  if (Math.abs(n) < 10_000) return n.toLocaleString();
  return new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
