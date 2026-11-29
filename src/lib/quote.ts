// The pricing page calculator. Same maths as ralvana-backend's services/billing.js, run in the
// browser so the sliders feel instant. Prices themselves always come from the API.
import type { Unit } from "./types";

const RATE_TO_MINOR = 100; // rate units (1/10,000) → minor units (1/100)

export function postTiers(n: number, free: number, tiers: { from: number; pct: number }[]) {
  return tiers.map((t, i) => {
    const hi = Math.min(n, (tiers[i + 1]?.from ?? Infinity) - 1);
    const lo = Math.max(t.from, free + 1);
    return { from: lo, to: hi, count: Math.max(0, hi - lo + 1), pct: t.pct };
  }).filter((t) => t.count > 0);
}

/** A full month at these levels → minor units per unit and in total. */
export function estimate(q: Record<Unit, number>, allowance: Record<Unit, number>, rates: Record<Unit, number>, tiers: { from: number; pct: number }[]) {
  const line = (u: Unit) => {
    const over = Math.max(0, (q[u] ?? 0) - (allowance[u] ?? 0));
    if (u === "post") return postTiers(q.post, allowance.post, tiers).reduce((a, t) => a + (t.count * rates.post * t.pct) / 100, 0) / RATE_TO_MINOR;
    return (over * rates[u]) / RATE_TO_MINOR;
  };
  const lines = (["account", "post", "ai_credit", "seat", "video_m"] as Unit[]).map((u) => ({ unit: u, over: Math.max(0, (q[u] ?? 0) - (allowance[u] ?? 0)), amountMinor: Math.round(line(u)) }));
  return { lines, totalMinor: lines.reduce((a, l) => a + l.amountMinor, 0) };
}
