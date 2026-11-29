"use client";
// "Best times" chips for Compose and the Calendar's quick post: the next 3 best times for the picked
// accounts (all accounts when none are picked yet). Picking one sets the post's time.
import { useMemo } from "react";
import { combine, explain, nextAt, useBestTimes } from "@/lib/bestTimes";

type Props = {
  workspaceId: string; accountIds: string[]; portfolioId?: string;
  /** The time now set on the post, so the matching chip shows as picked. */
  value?: Date | null;
  onPick: (at: Date) => void;
};

const fmt = (d: Date) => {
  const day = d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  return `${day}, ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
};

export function BestTimes({ workspaceId, accountIds, portfolioId, value, onPick }: Props) {
  const { data } = useBestTimes(workspaceId, portfolioId);
  const c = useMemo(() => combine(data, accountIds), [data, accountIds]);
  if (!c) return null;
  const times = c.top.map((s) => nextAt(s)).sort((a, b) => a.getTime() - b.getTime());
  const on = (d: Date) => !!value && Math.abs(value.getTime() - d.getTime()) < 60_000;
  return (
    <div className="best-times" role="group" aria-label="Best times to post">
      <span className="label">Best times {accountIds.length ? (accountIds.length === 1 ? "for this account" : `for these ${accountIds.length} accounts`) : "for your accounts"}</span>
      <div className="row" style={{ gap: 6 }}>
        {times.map((d) => (
          <button key={d.toISOString()} type="button" className="best-chip" aria-pressed={on(d)} onClick={() => onPick(d)}>
            <span aria-hidden="true">★</span> {fmt(d)}
          </button>
        ))}
      </div>
      <small className="muted">{explain(c.accounts)}</small>
    </div>
  );
}
