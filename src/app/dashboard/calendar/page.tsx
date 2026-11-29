"use client";
// Calendar: every post in the month, in the browser's time zone.
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { STATUS_LABEL, canPost, usePosts, type Post } from "@/lib/social";
import { usePortfolios } from "@/lib/portfolios";
import { PortfolioNote } from "@/components/PortfolioSwitch";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function Calendar() {
  const { current } = useAuth();
  const w = current!;
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  // The grid starts on the Monday on or before the 1st and shows 6 weeks.
  const start = useMemo(() => { const d = new Date(month); d.setDate(1 - ((d.getDay() + 6) % 7)); return d; }, [month]);
  const end = useMemo(() => { const d = new Date(start); d.setDate(d.getDate() + 42); return d; }, [start]);
  const { selected } = usePortfolios();
  const { posts, error } = usePosts(w.id, { from: start.toISOString(), to: end.toISOString(), portfolioId: selected?.id });

  const byDay = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of posts ?? []) { if (p.status === "cancelled") continue; const k = key(new Date(p.scheduledAt)); m.set(k, [...(m.get(k) ?? []), p]); }
    for (const list of m.values()) list.sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : 1));
    return m;
  }, [posts]);
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
  const today = key(new Date());
  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{selected ? `${w.name} · ${selected.name}` : w.name}</span><h1>{month.toLocaleString(undefined, { month: "long", year: "numeric" })}</h1></div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm" onClick={() => shift(-1)} aria-label="Previous month">←</button>
          <button className="btn sm" onClick={() => setMonth(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })}>Today</button>
          <button className="btn sm" onClick={() => shift(1)} aria-label="Next month">→</button>
          {canPost(w.role) && <Link className="btn primary" href={selected ? `/dashboard/compose?portfolio=${encodeURIComponent(selected.id)}` : "/dashboard/compose"}>New post →</Link>}
        </div>
      </div>
      <PortfolioNote what="the calendar" />
      {error && <p className="error">{error}</p>}
      <div className="cal" role="grid" aria-label="Posts this month">
        {DOW.map((d) => <div key={d} className="dow" role="columnheader">{d}</div>)}
        {days.map((d) => {
          const list = byDay.get(key(d)) ?? [];
          const cls = [d.getMonth() !== month.getMonth() ? "out" : "", key(d) === today ? "today" : ""].join(" ");
          return (
            <div key={key(d)} className={cls} role="gridcell" aria-label={`${d.toDateString()}: ${list.length} post${list.length === 1 ? "" : "s"}`}>
              <span className="d">{d.getDate()}</span>
              {list.slice(0, 3).map((p) => (
                <Link key={p.id} href="/dashboard/queue" className={`chip s-${p.status}`} title={`${STATUS_LABEL[p.status]} · ${new Date(p.scheduledAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} · ${p.text}`}>
                  {new Date(p.scheduledAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} {p.text || "Image"}
                </Link>
              ))}
              {list.length > 3 && <span className="muted" style={{ fontSize: 12 }}>+{list.length - 3} more</span>}
            </div>
          );
        })}
      </div>
    </>
  );
}
