// Best time to post: per-account hour-of-week scores from the API (worked out from each account's
// last 90 days of posts, blended with typical times for its network), combined here for the
// accounts picked in Compose or the Calendar, in the browser's time zone.
import { useEffect, useState } from "react";
import { api } from "./api";
import type { Network } from "./social";

export type BestSlot = { day: number; hour: number; score: number };
export type AccountBest = {
  accountId: string; network: Network; name: string;
  /** posts: 10+ of its own posts with results; mixed: 3-9; typical: fewer, so typical times for its network. */
  source: "posts" | "mixed" | "typical"; posts: number;
  /** 168 scores 0-100, index day * 24 + hour, day 0 = Sunday. */
  grid: number[]; top: BestSlot[];
};
export type BestTimes = { tz: string; days: number; accounts: AccountBest[] };

const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };

// One read per workspace, portfolio and time zone for 10 minutes, shared by Compose and the Calendar.
const memo = new Map<string, { at: number; p: Promise<BestTimes> }>();
function load(workspaceId: string, portfolioId?: string) {
  const zone = tz();
  const key = `${workspaceId}|${portfolioId ?? ""}|${zone}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.p;
  const q = new URLSearchParams({ tz: zone, ...(portfolioId ? { portfolioId } : {}) });
  const p = api<BestTimes>(`/social/${workspaceId}/best-times?${q}`);
  memo.set(key, { at: Date.now(), p });
  p.catch(() => memo.delete(key));
  return p;
}

export function useBestTimes(workspaceId?: string, portfolioId?: string) {
  const [data, setData] = useState<BestTimes | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!workspaceId) return;
    let live = true;
    load(workspaceId, portfolioId).then((d) => { if (live) { setData(d); setError(""); } }).catch((e) => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [workspaceId, portfolioId]);
  return { data, error };
}

/** The 3 best slots of a grid: highest first, each on another day or at least 3 hours from the others. */
export function topSlots(grid: number[], n = 3): BestSlot[] {
  const order = grid.map((s, i) => [s, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const out: BestSlot[] = [];
  for (const [score, i] of order) {
    const day = Math.floor(i / 24), hour = i % 24;
    if (out.some((p) => p.day === day && Math.abs(p.hour - hour) < 3)) continue;
    out.push({ day, hour, score });
    if (out.length === n) break;
  }
  return out;
}

/** The picked accounts' scores together (every account when none are picked), rescaled to 0-100. */
export function combine(data: BestTimes | null, ids?: string[]) {
  if (!data?.accounts.length) return null;
  const pick = ids?.length ? data.accounts.filter((a) => ids.includes(a.accountId)) : data.accounts;
  if (!pick.length) return null;
  const sum = new Array(168).fill(0);
  for (const a of pick) a.grid.forEach((v, i) => { sum[i] += v; });
  const max = Math.max(...sum) || 1;
  const grid = sum.map((v) => Math.round((v / max) * 100));
  return { grid, top: topSlots(grid), accounts: pick };
}

/** The next time a slot comes round, at least 15 minutes from now. */
export function nextAt(slot: { day: number; hour: number }, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), slot.hour, 0, 0, 0);
  d.setDate(d.getDate() + ((slot.day - d.getDay() + 7) % 7));
  if (d.getTime() < now.getTime() + 15 * 60_000) d.setDate(d.getDate() + 7);
  return d;
}

/** Where the suggestions come from, in a sentence. */
export function explain(pick: AccountBest[]) {
  const posts = pick.reduce((n, a) => n + a.posts, 0);
  const own = pick.filter((a) => a.source !== "typical").length;
  if (!own) return `Typical good times for ${pick.length === 1 ? "this network" : "these networks"}. Ralvana learns your own best times after about 10 posts per account.`;
  if (own === pick.length && pick.every((a) => a.source === "posts")) return `From how your ${posts} post${posts === 1 ? "" : "s"} did over the last 90 days.`;
  return `From how your ${posts} post${posts === 1 ? "" : "s"} did over the last 90 days, mixed with typical good times where there are few posts yet.`;
}
