"use client";
// Competitors: follow other brands' public accounts and compare their followers, posting and
// engagement with your own. Instagram (business and creator accounts), YouTube, Bluesky and Mastodon
// are read by Ralvana once a day through their official APIs. Facebook, LinkedIn and the rest have no
// official way to read someone else's account, so you type their numbers in now and then and Ralvana
// charts them. Your own side comes from Analytics (same period, same portfolio).
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { InlineMsg, type Msg } from "@/components/InlineMsg";
import { PlatformLogo, type PlatformId } from "@/components/PlatformLogo";
import { PortfolioNote } from "@/components/PortfolioSwitch";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  addCompetitor, addEntry, compact, listCompetitors, lookupCompetitor, refreshCompetitor, removeCompetitor, removeEntry, updateCompetitor,
  type AutoNetwork, type Competitor, type CompetitorList, type Lookup, type RivalNetwork,
} from "@/lib/competitors";
import { money, type Currency } from "@/lib/money";
import { usePortfolios } from "@/lib/portfolios";
import { NETWORK_LABEL, canPost, type Network } from "@/lib/social";
import { askRecharge } from "@/lib/wallet";

type OwnAccount = { accountId: string; network: Network; name: string; username: string; pictureUrl: string; followers: number | null; followerChange?: number | null; history: { date: string; followers: number }[]; totals: { posts: number; perPost: number; rate: number | null; engagement: number } | null };
/** One row of the comparison: one of your accounts, or a competitor. */
type Row = { key: string; you: boolean; network: RivalNetwork | Network; name: string; handle: string; pictureUrl: string; followers: number | null; change: number | null; changePct: number | null; perWeek: number | null; perPost: number | null; rate: number | null; history: { date: string; followers: number }[]; manual: boolean; netLabel: string };

const PERIODS = [7, 30, 90];
const n = (v: number | null | undefined) => (v == null ? "–" : v.toLocaleString());
const signed = (v: number) => (v > 0 ? `+${v.toLocaleString()}` : v.toLocaleString());
const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const today = () => new Date().toISOString().slice(0, 10);
const logoId = (net: string): PlatformId | null => (net === "other" ? null : (net as PlatformId));
const ago = (iso: string | null) => {
  if (!iso) return "not yet";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 60) return m < 1 ? "just now" : `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};
// Series colours: you in blue, competitors in the other brand colours, dashed after the first four.
const RIVAL_STROKES = ["var(--teal)", "var(--amber)", "var(--danger)", "var(--ink-2)"];

function NetLogo({ net, size = 20 }: { net: string; size?: number }) {
  const id = logoId(net);
  return id ? <PlatformLogo id={id} size={size} /> : <span className="plat-logo" aria-hidden="true" style={{ width: size, height: size, background: "var(--soft)" }} />;
}

/** Follower growth as % change from each line's first day, so big and small accounts fit on one chart. */
function GrowthChart({ rows }: { rows: Row[] }) {
  const lines = rows.filter((r) => r.history.length > 1).slice(0, 9);
  if (!lines.length) return <p className="muted">The growth lines fill in from here: Ralvana saves follower counts once a day, so a line appears after an account&apos;s second day. By-hand competitors show once you&apos;ve typed numbers on two days.</p>;
  const dates = [...new Set(lines.flatMap((l) => l.history.map((h) => h.date)))].sort();
  const series = lines.map((l) => { const f0 = l.history[0].followers || 1; return { ...l, pts: l.history.map((h) => ({ date: h.date, pct: ((h.followers - f0) / f0) * 100, f: h.followers })) }; });
  const all = series.flatMap((s) => s.pts.map((p) => p.pct));
  const lo = Math.min(0, ...all), hi = Math.max(0, ...all), span = Math.max(0.5, hi - lo);
  const W = 720, H = 200, padL = 44, padR = 8;
  const x = (d: string) => padL + (dates.length < 2 ? 0 : (dates.indexOf(d) / (dates.length - 1)) * (W - padL - padR));
  const y = (v: number) => H - 10 - ((v - lo) / span) * (H - 24);
  let rival = 0, mine = 0;
  const styled = series.map((s) => {
    // Your accounts are all blue: solid, then dashed and dotted, so two of yours stay apart.
    if (s.you) { const i = mine++; return { ...s, stroke: "var(--blue)", dash: ["", "8 4", "2 4"][i % 3], width: 3 }; }
    const i = rival++;
    return { ...s, stroke: RIVAL_STROKES[i % RIVAL_STROKES.length], dash: i >= RIVAL_STROKES.length ? "6 4" : "", width: 2.5 };
  });
  const pct = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 10) / 10}%`;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label="Follower growth in percent for you and your competitors">
        <line x1={padL} x2={W} y1={y(0)} y2={y(0)} className="axis" />
        <text x={0} y={y(hi) + 4} className="tick">{pct(hi)}</text>
        <text x={0} y={y(0) + 4} className="tick">0%</text>
        {lo < 0 && <text x={0} y={y(lo) + 4} className="tick">{pct(lo)}</text>}
        {styled.map((s) => (
          <g key={s.key}>
            <path d={s.pts.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.pct).toFixed(1)}`).join(" ")} fill="none" stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} strokeLinejoin="round" />
            {s.pts.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.pct)} r={s.manual ? 4 : 2.5} fill="var(--paper)" stroke={s.stroke} strokeWidth={2}><title>{`${s.name}, ${fmtDay(p.date)}: ${p.f.toLocaleString()} followers (${pct(p.pct)})`}</title></circle>)}
          </g>
        ))}
        <text x={padL} y={H + 16} className="tick">{fmtDay(dates[0])}</text>
        <text x={W} y={H + 16} textAnchor="end" className="tick">{fmtDay(dates[dates.length - 1])}</text>
      </svg>
      <ul className="rv-legend">
        {styled.map((s) => (
          <li key={s.key}>
            <svg width="26" height="10" aria-hidden="true"><line x1="1" x2="25" y1="5" y2="5" stroke={s.stroke} strokeWidth={s.width} strokeDasharray={s.dash} /></svg>
            <span>{s.name}<span className="muted"> · {s.netLabel}</span>{s.you && <span className="badge blue" style={{ marginLeft: 6 }}>You</span>}</span>
            <b className={s.pts.at(-1)!.pct > 0 ? "gain" : s.pts.at(-1)!.pct < 0 ? "loss" : ""}>{pct(s.pts.at(-1)!.pct)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Posts a week, side by side. */
function PostingBars({ rows }: { rows: Row[] }) {
  const list = rows.filter((r) => r.perWeek != null).sort((a, b) => (b.perWeek ?? 0) - (a.perWeek ?? 0)).slice(0, 12);
  if (!list.length) return <p className="muted">No posting numbers yet. By-hand competitors need a post count on two days.</p>;
  const max = Math.max(1, ...list.map((r) => r.perWeek ?? 0));
  return (
    <ul className="rv-bars">
      {list.map((r) => (
        <li key={r.key}>
          <span className="rv-bar-name"><NetLogo net={r.network} size={18} /> <span>{r.name}</span>{r.you && <span className="badge blue">You</span>}</span>
          <span className="rv-bar-track" aria-hidden="true"><span className={`rv-bar ${r.you ? "you" : ""}`} style={{ width: `${Math.max(2, ((r.perWeek ?? 0) / max) * 100)}%` }} /></span>
          <b className="mono">{(r.perWeek ?? 0).toLocaleString()}</b>
        </li>
      ))}
    </ul>
  );
}

export default function CompetitorsPage() {
  const { current, user } = useAuth();
  const w = current!;
  const cur = w.currency as Currency;
  const editor = canPost(w.role);
  const { selected, portfolios } = usePortfolios();
  const portfolioId = selected?.id ?? "";
  const [days, setDays] = useState(30);
  const [net, setNet] = useState<string>("all");
  const [data, setData] = useState<CompetitorList | null>(null);
  const [own, setOwn] = useState<OwnAccount[] | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const load = useCallback(async () => {
    setError("");
    const pf = portfolioId ? `&portfolioId=${encodeURIComponent(portfolioId)}` : "";
    try {
      const [c, a] = await Promise.all([listCompetitors(w.id, days, portfolioId), api<{ accounts: OwnAccount[] }>(`/social/${w.id}/analytics?days=${days}${pf}`).catch(() => ({ accounts: [] }))]);
      setData(c); setOwn(a.accounts);
    } catch (e) { setError((e as Error).message); }
  }, [w.id, days, portfolioId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setNet("all"); }, [portfolioId]);

  const rows = useMemo<Row[]>(() => {
    const mine: Row[] = (own ?? []).filter((a) => a.totals || a.followers != null).map((a) => ({
      key: `you:${a.accountId}`, you: true, network: a.network, name: a.name, handle: a.username ? `@${a.username}` : "", pictureUrl: a.pictureUrl,
      followers: a.followers, change: a.followerChange ?? null, changePct: a.followerChange != null && a.history[0]?.followers ? Math.round((a.followerChange / a.history[0].followers) * 1000) / 10 : null,
      perWeek: a.totals ? Math.round((a.totals.posts / days) * 70) / 10 : null, perPost: a.totals?.perPost ?? null, rate: a.totals?.rate ?? null, history: a.history, manual: false, netLabel: NETWORK_LABEL[a.network],
    }));
    const theirs: Row[] = (data?.competitors ?? []).map((c) => ({
      key: c.id, you: false, network: c.network, name: c.name, handle: c.username, pictureUrl: c.pictureUrl, followers: c.followers, change: c.followerChange, changePct: c.followerChangePct,
      perWeek: c.postsPerWeek, perPost: c.totals?.perPost ?? null, rate: c.totals?.rate ?? null,
      history: c.history.filter((h) => h.followers != null).map((h) => ({ date: h.date, followers: h.followers! })), manual: c.mode === "manual", netLabel: c.networkLabel,
    }));
    return [...mine, ...theirs].filter((r) => net === "all" || r.network === net);
  }, [own, data, days, net]);
  const nets = useMemo(() => [...new Set((data?.competitors ?? []).map((c) => c.network))], [data]);

  const priceText = (mode: "auto" | "manual") => {
    if (!data) return "";
    const r = mode === "auto" ? data.prices.auto : data.prices.manual;
    if (data.prices.contract) return "Included in your contract's usage";
    return r ? `${money(r, data.prices.currency as Currency, "rate")} a month` : "Free";
  };

  return (
    <>
      <div className="page-h">
        <h1>Competitors</h1>
        <div className="row">
          <div className="seg" role="group" aria-label="Period" style={{ margin: 0 }}>
            {PERIODS.map((p) => <button key={p} aria-pressed={days === p} onClick={() => setDays(p)}>{p} days</button>)}
          </div>
          {editor && user?.emailVerified && data && data.limits.total < data.limits.max && <button className="btn primary" onClick={() => { setAdding(true); setMsg(null); }}>Add competitor</button>}
        </div>
      </div>
      <p className="muted" style={{ maxWidth: 780, marginTop: -8 }}>
        Follow other brands and see how your followers, posting and engagement compare. Ralvana reads Instagram, YouTube, Bluesky and Mastodon once a day with their official APIs. For Facebook, LinkedIn and others, you type their follower count in now and then, and Ralvana charts it.
      </p>
      <PortfolioNote what="competitors and analytics" />
      {editor && !user?.emailVerified && <NeedsVerifiedEmail what="add competitors" />}
      {error && <p className="notice bad" role="alert">{error}</p>}
      <InlineMsg msg={adding ? null : msg} />

      {adding && data && (
        <AddDrawer
          workspaceId={w.id} data={data} days={days} portfolioId={portfolioId} portfolioName={selected?.name ?? ""} priceText={priceText}
          onClose={() => setAdding(false)}
          onAdded={async (c) => { setAdding(false); setMsg({ ok: true, text: `Now tracking ${c.name}.${c.mode === "manual" ? " Type new numbers on its card now and then to see it grow." : " Ralvana reads its numbers once a day."}` }); await load(); }}
        />
      )}

      {!data ? <p className="muted">Loading…</p> : data.competitors.length === 0 ? (
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <span className="label">No competitors yet{selected ? ` for ${selected.name}` : ""}</span>
          <h2 style={{ margin: 0 }}>See how you compare</h2>
          <ol className="steps-list">
            <li>Add a competitor by its Instagram name, YouTube channel, Bluesky handle or Mastodon address. Ralvana checks it&apos;s real and shows its numbers first.</li>
            <li>For Facebook, LinkedIn and other networks, add it by name and type its follower count from its page.</li>
            <li>Compare followers, growth, posts a week and engagement per post with your own accounts, and see their best posts.</li>
          </ol>
          {editor && user?.emailVerified && <button className="btn primary" onClick={() => setAdding(true)}>Add your first competitor</button>}
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>Read every day: <b>{priceText("auto")}</b> per competitor, from your wallet. By hand: <b>{priceText("manual")}</b>.</p>
        </div>
      ) : (
        <>
          {nets.length > 1 && (
            <div className="seg" role="group" aria-label="Network" style={{ margin: 0 }}>
              <button aria-pressed={net === "all"} onClick={() => setNet("all")}>All networks</button>
              {nets.map((x) => <button key={x} aria-pressed={net === x} onClick={() => setNet(x)}>{data.competitors.find((c) => c.network === x)?.networkLabel}</button>)}
            </div>
          )}

          <section className="card stack">
            <h2>You and your competitors</h2>
            <div className="table-box">
              <table className="t rv-table">
                <thead><tr><th>Account</th><th className="num">Followers</th><th className="num">Growth</th><th className="num">Posts a week</th><th className="num">Engagement per post</th><th className="num">Rate</th></tr></thead>
                <tbody>
                  {[...rows].sort((a, b) => (b.followers ?? -1) - (a.followers ?? -1)).map((r) => (
                    <tr key={r.key} className={r.you ? "you" : ""}>
                      <td>
                        <span className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                          <Avatar src={r.pictureUrl} name={r.name} size={32} />
                          <span className="stack" style={{ gap: 0, minWidth: 0 }}>
                            <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}><b className="rv-name">{r.name}</b>{r.you && <span className="badge blue">You</span>}{r.manual && <span className="badge">By hand</span>}</span>
                            <span className="muted row" style={{ fontSize: 12.5, gap: 6, flexWrap: "nowrap" }}><NetLogo net={r.network} size={14} />{(NETWORK_LABEL as Record<string, string>)[r.network] ?? data.competitors.find((c) => c.id === r.key)?.networkLabel}{r.handle ? ` · ${r.handle}` : ""}</span>
                          </span>
                        </span>
                      </td>
                      <td className="num">{n(r.followers)}</td>
                      <td className="num">{r.change != null ? <span className={r.change > 0 ? "gain" : r.change < 0 ? "loss" : ""}>{signed(r.change)}{r.changePct != null ? ` (${r.changePct > 0 ? "+" : ""}${r.changePct}%)` : ""}</span> : "–"}</td>
                      <td className="num">{r.perWeek != null ? r.perWeek.toLocaleString() : "–"}</td>
                      <td className="num">{r.perPost != null ? r.perPost.toLocaleString() : r.manual ? <span className="muted" title="Not shared for this network">n/a</span> : "–"}</td>
                      <td className="num">{r.rate != null ? `${r.rate}%` : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ fontSize: 13, margin: 0 }}>Growth is over the last {days} days. Rate is the average engagement per post as a share of followers. Competitors tracked by hand have followers and posts a week only, from the numbers you type.{(own ?? []).length === 0 && <> <Link className="link" href="/dashboard/settings#accounts">Connect your accounts</Link> to see yourself here.</>}</p>
          </section>

          <section className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
            <div className="card stack"><h2>Follower growth</h2><GrowthChart rows={rows} /></div>
            <div className="card stack"><h2>Posts a week</h2><PostingBars rows={rows} /></div>
          </section>

          <h2 style={{ marginTop: 8 }}>Tracked competitors <span className="muted-num">{data.competitors.length} of {data.limits.max}</span></h2>
          <div className="rv-cards">
            {data.competitors.filter((c) => net === "all" || c.network === net).map((c) => (
              <CompetitorCard key={c.id} workspaceId={w.id} c={c} days={days} editor={editor} portfolios={portfolios ?? []} cur={cur} onChanged={load} />
            ))}
          </div>
        </>
      )}

      <div className="card stack" style={{ marginTop: 24 }}>
        <span className="label">What it costs</span>
        {data && <p style={{ margin: 0 }}>A competitor Ralvana reads every day costs <b>{priceText("auto")}</b>, counted by the days you track it and taken from your wallet. A competitor you track by hand costs <b>{priceText("manual")}</b>. Paused competitors are free. Looking an account up before you add it is free.</p>}
        <p className="muted" style={{ margin: 0 }}>If the wallet runs out, Ralvana pauses the competitors it reads by itself and starts them again after you recharge. <Link className="link" href="/dashboard/billing">Usage &amp; billing</Link></p>
      </div>
      <section className="card flat stack">
        <h2>How Ralvana reads competitors</h2>
        <ul className="later">
          <li><b>Instagram</b><span className="muted">Through your own connected Instagram business account, with Instagram&apos;s Business Discovery. Works for business and creator accounts, not personal ones.</span></li>
          <li><b>YouTube</b><span className="muted">Any channel&apos;s subscribers and public videos, from the YouTube Data API.</span></li>
          <li><b>Bluesky and Mastodon</b><span className="muted">Both share public accounts openly. A few Mastodon servers don&apos;t; add those by hand.</span></li>
          <li><b>Facebook and LinkedIn</b><span className="muted">No official way to read someone else&apos;s Page yet (Meta&apos;s Page Public Content Access is reviewed separately; LinkedIn shows only Pages you manage). Type their numbers in instead.</span></li>
        </ul>
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>Ralvana never scrapes websites: that breaks the networks&apos; rules and can get accounts blocked.</p>
      </section>
    </>
  );
}

/** A post's picture. Instagram's picture links expire after a few days, so a broken one becomes a plain tile. */
function Thumb({ src }: { src: string }) {
  const [broken, setBroken] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element
  return src && !broken ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : <span className="rv-noimg" aria-hidden="true" />;
}

// ---------- One competitor ----------
function CompetitorCard({ workspaceId, c, days, editor, portfolios, cur, onChanged }: {
  workspaceId: string; c: Competitor; days: number; editor: boolean; portfolios: { id: string; name: string }[]; cur: Currency; onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [needMoney, setNeedMoney] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [entry, setEntry] = useState({ followers: "", mediaCount: "", date: today(), note: "" });
  const [showEntries, setShowEntries] = useState(false);
  void cur;
  const run = async (label: string, fn: () => Promise<string | void>) => {
    setBusy(label); setMsg(null); setNeedMoney(false);
    try { const t = await fn(); await onChanged(); if (t) setMsg({ ok: true, text: t }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); setNeedMoney(e instanceof ApiError && e.code === "wallet_low"); }
    finally { setBusy(""); }
  };
  const entries = [...c.history].filter((h) => h.source === "manual").reverse();

  return (
    <section className="card stack rv-card" aria-label={c.name}>
      <div className="rv-head">
        <Avatar src={c.pictureUrl} name={c.name} size={48} />
        <div className="stack" style={{ gap: 2, minWidth: 0 }}>
          <span className="row" style={{ gap: 6 }}>
            <b className="rv-name">{c.name}</b>
            {c.status === "paused" && <span className="badge amber">{c.pauseReason === "wallet" ? "Paused: wallet empty" : c.pauseReason === "youtube" ? "Stopped: YouTube rules" : "Paused"}</span>}
          </span>
          <span className="muted row" style={{ gap: 6, fontSize: 13 }}>
            <NetLogo net={c.network} size={16} /> {c.networkLabel}{c.username ? ` · ${c.username}` : ""}
            {c.url && <a className="link" href={c.url} target="_blank" rel="noopener noreferrer">Open ↗</a>}
          </span>
          <span className="muted" style={{ fontSize: 12.5 }}>{c.mode === "auto" ? `Read daily · updated ${ago(c.checkedAt)}` : `By hand · last numbers ${c.checkedAt ? ago(c.checkedAt) : "not typed yet"}`}</span>
        </div>
      </div>

      <div className="rv-stats">
        <div><span className="label">{c.network === "youtube" ? "Subscribers" : "Followers"}</span><b>{compact(c.followers)}</b></div>
        <div><span className="label">Growth</span><b className={c.followerChange != null && c.followerChange > 0 ? "gain" : c.followerChange != null && c.followerChange < 0 ? "loss" : ""}>{c.followerChange != null ? signed(c.followerChange) : "–"}</b></div>
        <div><span className="label">Posts a week</span><b>{c.postsPerWeek != null ? c.postsPerWeek.toLocaleString() : "–"}</b></div>
        {c.mode === "auto" && <div><span className="label">Per post</span><b>{c.totals ? c.totals.perPost.toLocaleString() : "–"}</b></div>}
      </div>

      {c.lastError && <p className="notice" role="status" style={{ margin: 0 }}>{c.lastError}</p>}
      {c.status === "paused" && c.pauseReason === "youtube" && <p className="notice" role="status" style={{ margin: 0 }}>YouTube&apos;s API rules don&apos;t let Ralvana keep reading other channels every day, so this competitor is no longer read or charged, and numbers older than 30 days are deleted. Remove it and add the channel again by hand to keep tracking it.</p>}
      {c.status === "paused" && c.pauseReason === "wallet" && <p className="notice" role="status" style={{ margin: 0 }}>Your wallet ran out, so Ralvana stopped reading this competitor. It starts again by itself the day after you recharge. <Link className="link" href="/dashboard/settings#wallet" onClick={askRecharge}>Recharge</Link></p>}

      {c.mode === "auto" && c.topPosts.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">Best posts, last {days} days</span>
          <ul className="rv-posts">
            {c.topPosts.slice(0, 3).map((p) => (
              <li key={p.id}>
                <Thumb src={p.imageUrl} />
                <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                  <span className="rv-post-text">{p.text || <span className="muted">No caption</span>}</span>
                  <span className="mono muted" style={{ fontSize: 12 }}>
                    {new Date(p.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                    {p.views != null && ` · ${compact(p.views)} views`}{p.likes != null && ` · ${compact(p.likes)} likes`}{p.comments != null && ` · ${compact(p.comments)} comments`}{p.shares != null && ` · ${compact(p.shares)} shares`}
                    {p.url && <> · <a className="link" href={p.url} target="_blank" rel="noopener noreferrer">Open ↗</a></>}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {c.mode === "auto" && c.topPosts.length === 0 && !c.lastError && <p className="muted" style={{ margin: 0, fontSize: 14 }}>No posts in the last {days} days.</p>}

      {c.mode === "manual" && editor && (
        <form className="stack rv-entry" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); run("entry", async () => { await addEntry(workspaceId, c.id, entry, days); setEntry({ followers: "", mediaCount: "", date: today(), note: "" }); return "Saved. The chart and growth use it now."; }); }}>
          <span className="label">Type today&apos;s numbers</span>
          <div className="rv-entry-row">
            <label className="field">Followers<input className="input" inputMode="numeric" value={entry.followers} onChange={(e) => setEntry({ ...entry, followers: e.target.value })} placeholder="12,400" required /></label>
            <label className="field">Posts (total)<input className="input" inputMode="numeric" value={entry.mediaCount} onChange={(e) => setEntry({ ...entry, mediaCount: e.target.value })} placeholder="Optional" /></label>
            <label className="field">Date<input className="input" type="date" value={entry.date} max={today()} onChange={(e) => setEntry({ ...entry, date: e.target.value })} /></label>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm primary" disabled={!!busy || !entry.followers.trim()}>{busy === "entry" ? "Saving…" : "Save numbers"}</button>
            {entries.length > 0 && <button type="button" className="btn sm" onClick={() => setShowEntries(!showEntries)}>{showEntries ? "Hide" : `Numbers typed (${entries.length})`}</button>}
          </div>
          <small className="muted">The follower count is on their {c.networkLabel === "Other" ? "profile" : `${c.networkLabel} page`}, under the name. A post count on two days gives posts a week.</small>
          {showEntries && (
            <ul className="rv-entries">
              {entries.map((h) => (
                <li key={h.date}><span className="mono">{fmtDay(h.date)}</span><span>{n(h.followers)} followers{h.mediaCount != null ? `, ${n(h.mediaCount)} posts` : ""}</span><span className="muted">{h.byName}</span>
                  <button type="button" className="btn sm" disabled={!!busy} onClick={() => run("del", async () => { await removeEntry(workspaceId, c.id, h.date, days); return "Removed."; })}>Remove</button></li>
              ))}
            </ul>
          )}
        </form>
      )}

      <InlineMsg msg={msg}>{needMoney && <> <Link className="link" href="/dashboard/settings#wallet" onClick={askRecharge}>Recharge</Link></>}</InlineMsg>

      {editor && (
        <div className="row rv-actions">
          {c.mode === "auto" && c.status === "active" && <button className="btn sm" disabled={!!busy} onClick={() => run("refresh", async () => { await refreshCompetitor(workspaceId, c.id, days); return "Updated."; })}>{busy === "refresh" ? "Reading…" : "Refresh"}</button>}
          {c.pauseReason === "youtube" ? null : c.status === "active"
            ? <button className="btn sm" disabled={!!busy} onClick={() => run("pause", async () => { await updateCompetitor(workspaceId, c.id, { paused: true }, days); return "Paused. It isn't read or charged until you resume it."; })}>Pause</button>
            : <button className="btn sm" disabled={!!busy} onClick={() => run("resume", async () => { await updateCompetitor(workspaceId, c.id, { paused: false }, days); return "Tracking again."; })}>Resume</button>}
          {portfolios.length > 0 && (
            <label className="rv-move"><span className="sr-only">Client</span>
              <select value={c.portfolioId ?? ""} disabled={!!busy} onChange={(e) => run("move", async () => { await updateCompetitor(workspaceId, c.id, { portfolioId: e.target.value || null }, days); return e.target.value ? "Moved to that client." : "Shown for the whole workspace now."; })}>
                <option value="">Whole workspace</option>
                {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
          {confirmRemove
            ? <><button className="btn sm danger" disabled={!!busy} onClick={() => run("remove", async () => { await removeCompetitor(workspaceId, c.id); })}>Remove and delete its history</button><button className="btn sm" onClick={() => setConfirmRemove(false)}>Keep</button></>
            : <button className="btn sm" onClick={() => setConfirmRemove(true)}>Remove</button>}
        </div>
      )}
    </section>
  );
}

// ---------- Adding ----------
function AddDrawer({ workspaceId, data, days, portfolioId, portfolioName, priceText, onClose, onAdded }: {
  workspaceId: string; data: CompetitorList; days: number; portfolioId: string; portfolioName: string; priceText: (m: "auto" | "manual") => string; onClose: () => void; onAdded: (c: Competitor) => Promise<void>;
}) {
  const [network, setNetwork] = useState<RivalNetwork>("instagram");
  const [handle, setHandle] = useState("");
  const [found, setFound] = useState<Lookup | null>(null);
  const [form, setForm] = useState({ name: "", url: "", username: "", followers: "", mediaCount: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const auto = data.networks.auto.find((x) => x.id === network);
  const manual = data.networks.manual.find((x) => x.id === network);
  const ready = auto ? data.ready[auto.id as AutoNetwork] : null;
  useEffect(() => { setFound(null); setErr(""); setNeedMoney(false); }, [network, handle]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);

  const fail = (e: unknown) => { setErr((e as Error).message); setNeedMoney(e instanceof ApiError && e.code === "wallet_low"); };
  const look = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auto) return;
    setBusy(true); setErr("");
    try { setFound(await lookupCompetitor(workspaceId, auto.id, handle, portfolioId)); } catch (x) { fail(x); } finally { setBusy(false); }
  };
  const add = async (body: Record<string, unknown>) => {
    setBusy(true); setErr("");
    try { await onAdded(await addCompetitor(workspaceId, { ...body, network, portfolioId: portfolioId || undefined }, days)); } catch (x) { fail(x); } finally { setBusy(false); }
  };

  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="rv-add-h">
        <div className="row between"><h2 id="rv-add-h" style={{ margin: 0 }}>Add a competitor</h2><button className="btn sm" onClick={onClose}>Close</button></div>
        {portfolioName && <p className="muted" style={{ margin: 0 }}>It will be listed under <b>{portfolioName}</b>.</p>}

        <div className="stack" style={{ gap: 8 }}>
          <span className="label">Read every day · {priceText("auto")}</span>
          <div className="rv-nets">
            {data.networks.auto.map((x) => <button key={x.id} type="button" aria-pressed={network === x.id} onClick={() => setNetwork(x.id)}><NetLogo net={x.id} size={22} /> {x.label}</button>)}
          </div>
          <span className="label" style={{ marginTop: 6 }}>Typed in by you · {priceText("manual")}</span>
          <div className="rv-nets">
            {data.networks.manual.map((x) => <button key={x.id} type="button" aria-pressed={network === x.id} onClick={() => setNetwork(x.id)}><NetLogo net={x.id} size={22} /> {x.label}</button>)}
          </div>
        </div>

        {auto && ready && !ready.ready ? (
          <p className="notice" role="status">{ready.need} <Link className="link" href="/dashboard/settings#accounts">Connect accounts</Link></p>
        ) : auto ? (
          <form className="stack" style={{ gap: 12 }} onSubmit={look}>
            <label className="field">{auto.label} account
              <input className="input" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder={auto.hint.replace(/^.*?like /, "")} required autoFocus />
              <small>{auto.hint}</small>
            </label>
            {!found && <button className="btn" disabled={busy || !handle.trim()}>{busy ? "Looking it up…" : "Look it up"}</button>}
            {found && (
              <div className="card stack" style={{ gap: 10 }}>
                <div className="rv-head">
                  <Avatar src={found.pictureUrl} name={found.name} size={48} />
                  <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                    <b>{found.name}</b>
                    <span className="muted" style={{ fontSize: 13 }}>{found.username}{found.url && <> · <a className="link" href={found.url} target="_blank" rel="noopener noreferrer">Open ↗</a></>}</span>
                  </div>
                </div>
                <div className="rv-stats">
                  <div><span className="label">{network === "youtube" ? "Subscribers" : "Followers"}</span><b>{compact(found.followers)}</b></div>
                  <div><span className="label">Posts</span><b>{compact(found.mediaCount)}</b></div>
                  <div><span className="label">Last 90 days</span><b>{found.recentPosts}</b></div>
                </div>
                <button type="button" className="btn primary" disabled={busy} onClick={() => add({ handle })}>{busy ? "Adding…" : `Track it · ${priceText("auto")}`}</button>
              </div>
            )}
          </form>
        ) : manual ? (
          <form className="stack" style={{ gap: 12 }} onSubmit={(e) => { e.preventDefault(); add(form); }}>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>{manual.why} Type the numbers from their page; add new ones whenever you like.</p>
            <label className="field">Name<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rival Bakery" maxLength={80} required autoFocus /></label>
            <label className="field">Page address (optional)<input className="input" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder={network === "linkedin" ? "linkedin.com/company/rival" : network === "facebook" ? "facebook.com/rivalbakery" : "https://"} /></label>
            <div className="rv-entry-row">
              <label className="field">Followers today<input className="input" inputMode="numeric" value={form.followers} onChange={(e) => setForm({ ...form, followers: e.target.value })} placeholder="Optional" /></label>
              <label className="field">Posts (total)<input className="input" inputMode="numeric" value={form.mediaCount} onChange={(e) => setForm({ ...form, mediaCount: e.target.value })} placeholder="Optional" /></label>
            </div>
            <button className="btn primary" disabled={busy || !form.name.trim()}>{busy ? "Adding…" : `Add it · ${priceText("manual")}`}</button>
          </form>
        ) : null}
        {err && <p className="notice bad" role="alert" style={{ margin: 0 }}>{err}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet" onClick={askRecharge}>Recharge</Link></>}</p>}
      </aside>
    </>
  );
}
