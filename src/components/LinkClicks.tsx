"use client";
// Clicks on tracked links for a period: totals, clicks per day, where they came from, top links.
// Used in Analytics and on the Links page. Numbers come from ralvana-backend (/links/stats).
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Count, LinkStats } from "@/lib/links";

const fmtDay = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
let regions: Intl.DisplayNames | null = null;
const country = (c: string) => { try { regions ??= new Intl.DisplayNames(undefined, { type: "region" }); return /^[A-Z]{2}$/.test(c) ? regions.of(c) ?? c : c; } catch { return c; } };

function ClickChart({ series }: { series: LinkStats["series"] }) {
  const max = Math.max(1, ...series.map((s) => s.clicks));
  const W = 720, H = 150, pad = 24, bw = (W - pad) / Math.max(1, series.length);
  const tick = Math.max(1, Math.round(series.length / 6));
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label="Clicks per day">
      <line x1={pad} x2={W} y1={H} y2={H} className="axis" />
      <text x={0} y={12} className="tick">{max.toLocaleString()}</text>
      <text x={0} y={H} className="tick">0</text>
      {series.map((s, i) => {
        const h = s.clicks ? Math.max(2, (s.clicks / max) * (H - 16)) : 0;
        return (
          <g key={s.date}>
            <rect x={pad + i * bw + bw * 0.15} y={H - h} width={Math.max(1, bw * 0.7)} height={h} className="bar teal-bar"><title>{`${fmtDay(s.date)}: ${s.clicks.toLocaleString()} clicks, ${s.unique.toLocaleString()} people`}</title></rect>
            {i % tick === 0 && <text x={pad + i * bw + bw / 2} y={H + 16} textAnchor="middle" className="tick">{fmtDay(s.date)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

function Shares({ title, list, total, name = (s: string) => s }: { title: string; list: Count[]; total: number; name?: (s: string) => string }) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="label">{title}</span>
      {!list.length ? <span className="muted" style={{ fontSize: 14 }}>Nothing yet</span> : list.slice(0, 5).map((c) => {
        const pct = Math.round((c.clicks / Math.max(1, total)) * 100);
        return (
          <div key={c.name} className="share-row">
            <span className="row between" style={{ fontSize: 14 }}><span>{name(c.name)}</span><span className="mono">{c.clicks.toLocaleString()} · {pct}%</span></span>
            <span className="share-bar"><span style={{ width: `${pct}%` }} /></span>
          </div>
        );
      })}
    </div>
  );
}

export function LinkClicks({ workspaceId, days, portfolioId = "", compact = false }: { workspaceId: string; days: number; portfolioId?: string; compact?: boolean }) {
  const [s, setS] = useState<LinkStats | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    setS(null); setErr("");
    api<LinkStats>(`/social/${workspaceId}/links/stats?days=${days}${portfolioId ? `&portfolioId=${encodeURIComponent(portfolioId)}` : ""}`)
      .then((r) => { if (live) setS(r); }).catch((e) => { if (live) setErr((e as Error).message); });
    return () => { live = false; };
  }, [workspaceId, days, portfolioId]);

  if (err) return <section className="card stack"><h2>Link clicks</h2><p className="error">{err}</p></section>;
  if (!s) return <section className="card stack"><h2>Link clicks</h2><p className="muted">Loading clicks…</p></section>;
  if (!s.links) {
    return compact ? (
      <section className="card flat stack">
        <h2>Link clicks</h2>
        <p className="muted" style={{ margin: 0 }}>Want to know who clicks the links in your posts? Turn a link into a tracked short link in Compose, or on the <Link className="link" href="/dashboard/links">Links page</Link>. It&apos;s paid from your wallet, and the price shows before you make one.</p>
      </section>
    ) : null;
  }
  return (
    <section className="card stack" aria-label="Link clicks">
      <div className="row between"><h2>Link clicks</h2>{compact && <Link className="btn sm" href="/dashboard/links">All links →</Link>}</div>
      {s.error && <p className="notice" style={{ margin: 0 }}>Couldn&apos;t load the newest clicks: {s.error}</p>}
      <div className="grid">
        <div className="card stat"><span className="muted">Clicks</span><div className="value">{s.clicks.toLocaleString()}</div><span className="muted" style={{ fontSize: 13 }}>Last {days} days, on {s.links} tracked link{s.links === 1 ? "" : "s"}</span></div>
        <div className="card stat"><span className="muted">People</span><div className="value">{s.unique.toLocaleString()}</div><span className="muted" style={{ fontSize: 13 }}>Different people who clicked</span></div>
        <div className="card stat"><span className="muted">Top source</span><div className="value">{s.sources[0]?.name ?? "–"}</div><span className="muted" style={{ fontSize: 13 }}>{s.sources[0] ? `${Math.round((s.sources[0].clicks / Math.max(1, s.clicks)) * 100)}% of clicks` : "No clicks yet"}</span></div>
      </div>
      <ClickChart series={s.series} />
      <div className="grid">
        <Shares title="Where clicks came from" list={s.sources} total={s.clicks} />
        <Shares title="Countries" list={s.countries} total={s.clicks} name={country} />
        <Shares title="Devices" list={s.devices} total={s.clicks} />
        {s.apps.length > 0 && <Shares title="Opened inside an app" list={s.apps} total={s.clicks} />}
      </div>
      {s.top.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="label">Top links</span>
          {s.top.slice(0, compact ? 5 : 10).map((l) => (
            <div key={l.code} className="row between link-top">
              <span style={{ minWidth: 0 }}><b>{l.title || l.host}</b><br /><span className="mono muted" style={{ fontSize: 12.5 }}>{l.shortUrl} → {l.url}</span></span>
              <span className="mono" style={{ fontWeight: 700 }}>{l.periodClicks.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
      <small className="muted">Clicks from people only: link previews and bots aren&apos;t counted. Numbers update every few minutes.</small>
    </section>
  );
}
