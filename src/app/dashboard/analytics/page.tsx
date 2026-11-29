"use client";
// Analytics: followers, engagement and per-post counts for every connected Facebook Page,
// Instagram account and LinkedIn Page, read from each network with the permissions the app already
// has. LinkedIn personal profiles have no numbers (LinkedIn doesn't share them); the account says
// so. Reach and impressions need extra permissions and are listed at the bottom as coming later.
// Google Business Profile locations have no followers or per-post numbers; their own numbers (views on
// Search and Maps, calls, website clicks, directions, rating) are in a section of their own.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePortfolios } from "@/lib/portfolios";
import { LinkClicks } from "@/components/LinkClicks";
import { AnalyticsAi } from "@/components/AiTools";
import { PortfolioNote } from "@/components/PortfolioSwitch";
import { NETWORK_LABEL, accountKind, type Network, type SocialAccount } from "@/lib/social";

type APost = { id: string; text: string; at: string; url: string; imageUrl: string; likes: number | null; comments: number | null; shares: number | null; views?: number | null; saves?: number | null; clicks?: number | null; engagement: number; viaRalvana: boolean };
type Totals = { posts: number; likes: number | null; comments: number | null; shares: number | null; views?: number | null; saves?: number | null; clicks?: number | null; engagement: number; perPost: number; rate: number | null };
type AAccount = {
  accountId: string; network: Network; kind?: SocialAccount["kind"]; name: string; username: string; pictureUrl: string; status: string; error: string; note?: string; fetchedAt: string | null; missing?: string[];
  followers: number | null; following: number | null; mediaCount: number | null; followerChange?: number | null;
  history: { date: string; followers: number }[]; totals: Totals | null; posts: APost[];
  business?: { searchViews: number; mapsViews: number; views: number; calls: number; websiteClicks: number; directions: number; messages: number; bookings: number; rating: number | null; reviews: number | null };
};
type Analytics = { days: number; accounts: AAccount[]; later: { metric: string; permission: string }[] };

const PERIODS = [7, 30, 90];
const n = (v: number | null | undefined) => (v == null ? "–" : v.toLocaleString());
const signed = (v: number) => (v > 0 ? `+${v.toLocaleString()}` : v.toLocaleString());
const day = (iso: string) => iso.slice(0, 10);
const fmtDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function lastDays(days: number) {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) out.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  return out;
}

/** Engagement per day as bars (one series, so one colour). Hover or focus a bar for the numbers. */
function EngagementChart({ posts, days }: { posts: APost[]; days: number }) {
  const series = useMemo(() => {
    const byDay = new Map<string, { e: number; p: number }>();
    for (const p of posts) { const k = day(p.at); const v = byDay.get(k) ?? { e: 0, p: 0 }; v.e += p.engagement; v.p += 1; byDay.set(k, v); }
    return lastDays(days).map((d) => ({ d, ...(byDay.get(d) ?? { e: 0, p: 0 }) }));
  }, [posts, days]);
  const max = Math.max(1, ...series.map((s) => s.e));
  const W = 720, H = 180, pad = 24, bw = (W - pad) / series.length;
  const tick = Math.max(1, Math.round(series.length / 6));
  if (!posts.length) return <p className="muted">No posts in this period yet, so there&apos;s no engagement to chart.</p>;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label={`Engagement per day over the last ${days} days`}>
      <line x1={pad} x2={W} y1={H} y2={H} className="axis" />
      <text x={0} y={12} className="tick">{max.toLocaleString()}</text>
      <text x={0} y={H} className="tick">0</text>
      {series.map((s, i) => {
        const h = s.e ? Math.max(2, (s.e / max) * (H - 16)) : 0;
        return (
          <g key={s.d}>
            <rect x={pad + i * bw + bw * 0.15} y={H - h} width={Math.max(1, bw * 0.7)} height={h} className="bar" tabIndex={s.p ? 0 : -1}>
              <title>{`${fmtDay(s.d)}: ${s.e.toLocaleString()} engagements from ${s.p} post${s.p === 1 ? "" : "s"}`}</title>
            </rect>
            {i % tick === 0 && <text x={pad + i * bw + bw / 2} y={H + 16} textAnchor="middle" className="tick">{fmtDay(s.d)}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** Followers over time from the daily counts Ralvana keeps. */
function FollowerChart({ history }: { history: { date: string; followers: number }[] }) {
  if (history.length < 2) return <p className="muted">Follower growth fills in from here: Ralvana saves each account&apos;s follower count once a day, so the line appears after the second day.</p>;
  const W = 720, H = 160, pad = 8;
  const vals = history.map((h) => h.followers);
  const lo = Math.min(...vals), hi = Math.max(...vals), span = Math.max(1, hi - lo);
  const x = (i: number) => pad + (i / (history.length - 1)) * (W - pad * 2);
  const y = (v: number) => H - 10 - ((v - lo) / span) * (H - 30);
  const d = history.map((h, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(h.followers).toFixed(1)}`).join(" ");
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label={`Followers from ${hi.toLocaleString()} high to ${lo.toLocaleString()} low`}>
      <line x1={0} x2={W} y1={H} y2={H} className="axis" />
      <path d={d} className="line" />
      {history.map((h, i) => <circle key={h.date} cx={x(i)} cy={y(h.followers)} r={3.5} className="pt"><title>{`${fmtDay(h.date)}: ${h.followers.toLocaleString()} followers`}</title></circle>)}
      <text x={0} y={H + 16} className="tick">{fmtDay(history[0].date)}</text>
      <text x={W} y={H + 16} textAnchor="end" className="tick">{fmtDay(history[history.length - 1].date)}</text>
    </svg>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="card stat"><span className="muted">{label}</span><div className="value">{value}</div>{note && <span className="muted" style={{ fontSize: 13 }}>{note}</span>}</div>;
}

export default function AnalyticsPage() {
  const { current } = useAuth();
  const w = current!;
  const [days, setDays] = useState(30);
  const [only, setOnly] = useState("all");
  const [sort, setSort] = useState<"top" | "new">("top");
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const { selected } = usePortfolios();
  const portfolioId = selected?.id ?? "";
  useEffect(() => { setOnly("all"); }, [portfolioId]);

  const load = useCallback(async (refresh = false) => {
    setBusy(true); setError("");
    try { setData(await api<Analytics>(`/social/${w.id}/analytics?days=${days}${refresh ? "&refresh=1" : ""}${portfolioId ? `&portfolioId=${encodeURIComponent(portfolioId)}` : ""}`)); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }, [w.id, days, portfolioId]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => (data?.accounts ?? []).filter((a) => only === "all" || a.accountId === only), [data, only]);
  const ok = shown.filter((a) => a.totals);
  const posts = useMemo(() => {
    const all = ok.flatMap((a) => a.posts.map((p) => ({ ...p, acct: a })));
    return all.sort((a, b) => (sort === "top" ? b.engagement - a.engagement : a.at < b.at ? 1 : -1));
  }, [ok, sort]);
  const sum = (k: keyof Totals) => ok.reduce((s, a) => s + ((a.totals?.[k] as number | null) ?? 0), 0);
  const followers = ok.reduce((s, a) => s + (a.followers ?? 0), 0);
  const change = ok.some((a) => a.followerChange != null) ? ok.reduce((s, a) => s + (a.followerChange ?? 0), 0) : null;
  const postCount = sum("posts"), engagement = sum("engagement");
  const hasFb = ok.some((a) => a.network === "facebook");
  const hasYT = ok.some((a) => a.network === "youtube");
  const hasTT = ok.some((a) => a.network === "tiktok");
  // Video views: YouTube and TikTok.
  const videoNames = [hasYT && "YouTube", hasTT && "TikTok"].filter(Boolean).join(" and ");
  // Views: YouTube video views and Pinterest impressions. Saves and clicks: Pinterest business accounts.
  const hasViews = ok.some((a) => a.totals?.views != null);
  const hasSaves = ok.some((a) => a.totals?.saves != null);
  const views = ok.reduce((s, a) => s + (a.totals?.views ?? 0), 0);
  const saves = ok.reduce((s, a) => s + (a.totals?.saves ?? 0), 0);
  const clicks = ok.reduce((s, a) => s + (a.totals?.clicks ?? 0), 0);
  // Follower history: one account → its line; all accounts → the sum on the days every account has a count.
  const history = useMemo(() => {
    if (ok.length === 1) return ok[0].history;
    const byDay = new Map<string, { f: number; c: number }>();
    for (const a of ok) for (const h of a.history) { const v = byDay.get(h.date) ?? { f: 0, c: 0 }; v.f += h.followers; v.c += 1; byDay.set(h.date, v); }
    return [...byDay].filter(([, v]) => v.c === ok.length).sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, v]) => ({ date, followers: v.f }));
  }, [ok]);
  const updated = ok.map((a) => a.fetchedAt).filter(Boolean).sort()[0];

  if (data && !data.accounts.length && selected) {
    return (
      <>
        <div className="page-h"><h1>Analytics</h1></div>
        <PortfolioNote what="analytics" />
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <h2>{selected.name} has no accounts yet</h2>
          <p className="muted">Add its Pages and profiles to the portfolio to see their followers and engagement here.</p>
          <Link className="btn primary" href="/dashboard/portfolios">Edit portfolios →</Link>
        </div>
      </>
    );
  }
  if (data && !data.accounts.length) {
    return (
      <>
        <div className="page-h"><h1>Analytics</h1></div>
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <h2>No accounts connected yet</h2>
          <p className="muted">Connect a Facebook Page, an Instagram professional account, your LinkedIn profile, a YouTube channel, a Pinterest account, Bluesky, X, Threads, a Telegram channel, Mastodon or Tumblr to see followers, engagement and how each post is doing.</p>
          <Link className="btn primary" href="/dashboard/settings#accounts">Connect accounts →</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="page-h">
        <h1>Analytics</h1>
        <div className="row">
          <div className="seg" role="group" aria-label="Period" style={{ margin: 0 }}>
            {PERIODS.map((p) => <button key={p} aria-pressed={days === p} onClick={() => setDays(p)}>{p} days</button>)}
          </div>
          <button className="btn sm" onClick={() => load(true)} disabled={busy}>{busy ? "Loading…" : "Refresh"}</button>
          <Link className="btn sm" href="/dashboard/reports">PDF report</Link>
        </div>
      </div>
      <PortfolioNote what="analytics" />
      {error && <p className="error" role="alert">{error}</p>}
      {!data ? <p className="muted">Loading…</p> : (
        <>
          <div className="row">
            <label className="field" style={{ margin: 0, minWidth: 260 }}>
              <span className="label">Account</span>
              <select value={only} onChange={(e) => setOnly(e.target.value)}>
                <option value="all">{selected ? `All of ${selected.name}` : "All accounts"} ({data.accounts.length})</option>
                {data.accounts.map((a) => <option key={a.accountId} value={a.accountId}>{NETWORK_LABEL[a.network]} · {a.name}</option>)}
              </select>
            </label>
            {updated && <span className="muted" style={{ fontSize: 13, alignSelf: "flex-end" }}>Numbers from the networks, updated {new Date(updated).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}. They refresh every 15 minutes.</span>}
          </div>

          {shown.filter((a) => a.note).map((a) => (
            <p key={a.accountId} className="notice" role="status"><b>{a.name}</b> <span className="muted">({accountKind({ network: a.network, kind: a.kind ?? "profile" })})</span>: {a.note}</p>
          ))}
          {shown.filter((a) => a.error).map((a) => (
            <p key={a.accountId} className="notice" role="status"><b>{a.name}:</b> {a.error}{" "}
              {a.status !== "active" || /reconnect/i.test(a.error) ? <Link className="link" href="/dashboard/settings#accounts">Reconnect in Settings</Link> : null}</p>
          ))}

          {!ok.length && shown.length > 0 && shown.every((a) => a.note) ? (
            <div className="card stack" style={{ alignItems: "flex-start" }}>
              <h2>No numbers for these accounts</h2>
              <p className="muted">Posts you publish to them are still listed in the Queue and Calendar. Connect a Facebook Page, an Instagram professional account, your LinkedIn profile, a YouTube channel, a Pinterest account, Bluesky, X, Threads, a Telegram channel, Mastodon or Tumblr to see followers and engagement here.</p>
              <div className="row"><Link className="btn" href="/dashboard/queue">Open the Queue</Link><Link className="btn" href="/dashboard/settings#accounts">Connect accounts</Link></div>
            </div>
          ) : (<>
          <section className="grid">
            <Stat label={hasYT && ok.every((a) => a.network === "youtube") ? "Subscribers" : "Followers"} value={n(followers)} note={change != null ? `${signed(change)} in this period` : hasYT ? "YouTube subscribers count as followers" : "Growth shows from the second day"} />
            {hasViews && <Stat label={videoNames && !hasSaves ? "Video views" : hasSaves && !videoNames ? "Impressions" : "Views"} value={n(views)}
              note={videoNames && hasSaves ? `${videoNames} video views and Pinterest impressions, last ${days} days` : hasSaves ? `How often your Pins were seen, last ${days} days` : `Views of ${videoNames} videos from the last ${days} days`} />}
            {hasSaves && <Stat label="Saves" value={n(saves)} note={`Pinterest saves; ${n(clicks)} clicks`} />}
            <Stat label="Posts" value={n(postCount)} note={`In the last ${days} days`} />
            <Stat label="Engagement" value={n(engagement)} note={[ok.every((a) => a.network === "pinterest") ? "" : hasFb ? "Reactions, likes, comments and shares" : hasTT || ok.some((a) => a.network === "bluesky") ? "Likes, comments and shares" : "Likes and comments", hasSaves ? "Pinterest saves and clicks" : ""].filter(Boolean).join("; ")} />
            <Stat label="Per post" value={postCount ? (Math.round((engagement / postCount) * 10) / 10).toLocaleString() : "–"}
              note={followers && postCount ? `${(Math.round((engagement / postCount / followers) * 10000) / 100).toLocaleString()}% of followers engage per post` : "Average engagement"} />
          </section>

          <AnalyticsAi workspaceId={w.id} days={days} accountIds={only !== "all" ? [only] : portfolioId ? data.accounts.map((a) => a.accountId) : null} />

          <section className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
            <div className="card stack"><h2>Engagement per day</h2><EngagementChart posts={posts} days={days} /></div>
            <div className="card stack"><h2>Followers</h2><FollowerChart history={history} /></div>
          </section>

          <section className="card stack">
            <h2>By account</h2>
            <div className="table-box">
              <table className="t">
                <thead><tr><th>Account</th><th className="num">Followers</th><th className="num">Change</th><th className="num">Posts</th><th className="num">Likes</th><th className="num">Comments</th><th className="num">Shares</th>{hasSaves && <th className="num">Saves</th>}{hasViews && <th className="num">Views</th>}<th className="num">Per post</th><th className="num">Rate</th></tr></thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.accountId}>
                      <td><span className="row" style={{ gap: 10, flexWrap: "nowrap" }}><Avatar src={a.pictureUrl} name={a.name} size={32} /><span className="stack" style={{ gap: 0 }}><b>{a.name}</b><span className="muted" style={{ fontSize: 12.5 }}>{accountKind({ network: a.network, kind: a.kind ?? "profile" })}{a.username ? ` · @${a.username}` : ""}</span></span></span></td>
                      <td className="num">{n(a.followers)}</td>
                      <td className="num">{a.followerChange != null ? <span className={a.followerChange > 0 ? "gain" : a.followerChange < 0 ? "loss" : ""}>{signed(a.followerChange)}</span> : "–"}</td>
                      <td className="num">{n(a.totals?.posts)}</td>
                      <td className="num">{n(a.totals?.likes)}</td>
                      <td className="num">{n(a.totals?.comments)}</td>
                      <td className="num">{a.network !== "facebook" && a.network !== "tiktok" && a.network !== "bluesky" && a.network !== "threads" && a.network !== "mastodon" ? <span className="muted" title={`${NETWORK_LABEL[a.network]} doesn't share post shares with the permissions Ralvana has`}>n/a</span> : n(a.totals?.shares)}</td>
                      {hasSaves && <td className="num">{a.totals?.saves != null ? n(a.totals.saves) : <span className="muted">n/a</span>}</td>}
                      {hasViews && <td className="num">{a.totals?.views != null ? n(a.totals.views) : <span className="muted">n/a</span>}</td>}
                      <td className="num">{a.totals ? a.totals.perPost.toLocaleString() : "–"}</td>
                      <td className="num">{a.totals?.rate != null ? `${a.totals.rate}%` : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ fontSize: 13 }}>Rate is the average engagement per post as a share of followers. Facebook likes include every reaction.</p>
            {shown.some((a) => a.missing?.length && a.network !== "x") && (
              <p className="muted" style={{ fontSize: 13 }}>A dash means Meta doesn&apos;t share that count for {shown.filter((a) => a.missing?.length && a.network !== "x").map((a) => a.name).join(", ")} with the permissions Ralvana has today. It will show once the extra permission is added.</p>
            )}
            {shown.some((a) => a.network === "x") && (
              <p className="muted" style={{ fontSize: 13 }}>X charges for every read, so for X accounts Ralvana shows followers (updated twice a day) and not the numbers of each post. Your X posts are in the Queue.</p>
            )}
          </section>

          {shown.some((a) => a.business) && (
            <section className="card stack">
              <h2>Google Business Profile</h2>
              <div className="table-box">
                <table className="t">
                  <thead><tr><th>Location</th><th className="num">Search views</th><th className="num">Maps views</th><th className="num">Calls</th><th className="num">Website clicks</th><th className="num">Directions</th><th className="num">Rating</th><th></th></tr></thead>
                  <tbody>
                    {shown.filter((a) => a.business).map((a) => (
                      <tr key={a.accountId}>
                        <td><b>{a.name}</b></td>
                        <td className="num">{n(a.business!.searchViews)}</td>
                        <td className="num">{n(a.business!.mapsViews)}</td>
                        <td className="num">{n(a.business!.calls)}</td>
                        <td className="num">{n(a.business!.websiteClicks)}</td>
                        <td className="num">{n(a.business!.directions)}</td>
                        <td className="num">{a.business!.rating != null ? `${a.business!.rating} ★ (${n(a.business!.reviews)})` : "–"}</td>
                        <td><Link className="link" href={`/dashboard/reviews?account=${encodeURIComponent(a.accountId)}`}>Reviews</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted" style={{ fontSize: 13 }}>From Google, for the last {days} days. Google&apos;s numbers arrive a few days late, so the newest days may still be empty.</p>
            </section>
          )}

          <section className="card stack">
            <div className="row between">
              <h2>Posts ({posts.length})</h2>
              <div className="seg" role="group" aria-label="Sort posts" style={{ margin: 0 }}>
                <button aria-pressed={sort === "top"} onClick={() => setSort("top")}>Most engagement</button>
                <button aria-pressed={sort === "new"} onClick={() => setSort("new")}>Newest</button>
              </div>
            </div>
            {!posts.length ? <p className="muted">No posts in the last {days} days. <Link className="link" href="/dashboard/compose">Write one →</Link></p> : (
              <div>
                {posts.slice(0, more ? 100 : 10).map((p) => (
                  <article key={`${p.acct.accountId}:${p.id}`} className="post-row">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {p.imageUrl ? <img className="thumb" src={p.imageUrl} alt="" /> : <span className="thumb" aria-hidden="true" />}
                    <div className="stack" style={{ gap: 6, minWidth: 0 }}>
                      <span className="row" style={{ gap: 8 }}>
                        <span className="badge">{NETWORK_LABEL[p.acct.network]} · {p.acct.name}</span>
                        {p.viaRalvana && <span className="badge blue">Posted with Ralvana</span>}
                        <span className="mono muted" style={{ fontSize: 12 }}>{new Date(p.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                      </span>
                      {p.text ? <p className="text">{p.text}</p> : <p className="muted">No caption</p>}
                      <span className="row mono" style={{ gap: 14, fontSize: 13 }}>
                        {p.views != null && <span><b>{n(p.views)}</b> {p.acct.network === "pinterest" ? "impressions" : "views"}</span>}
                        {p.saves != null && <span><b>{n(p.saves)}</b> saves</span>}
                        {p.clicks != null && <span><b>{n(p.clicks)}</b> clicks</span>}
                        {p.likes != null && <span><b>{n(p.likes)}</b> {p.acct.network === "facebook" ? "reactions" : "likes"}</span>}
                        {p.comments != null && <span><b>{n(p.comments)}</b> comments</span>}
                        {p.shares != null && <span><b>{n(p.shares)}</b> shares</span>}
                        {p.url && <a className="link" href={p.url} target="_blank" rel="noopener noreferrer">Open ↗</a>}
                      </span>
                    </div>
                    <div className="stat" style={{ textAlign: "right" }}><div className="value" style={{ fontSize: 22 }}>{n(p.engagement)}</div><span className="label">engaged</span></div>
                  </article>
                ))}
                {posts.length > 10 && <button className="btn sm" style={{ marginTop: 14 }} onClick={() => setMore(!more)}>{more ? "Show top 10" : `Show all ${Math.min(posts.length, 100)}`}</button>}
              </div>
            )}
          </section>

          </>)}

          <LinkClicks workspaceId={w.id} days={days} portfolioId={portfolioId} compact />

          <section className="card flat stack">
            <h2>Coming later: reach and impressions</h2>
            <p className="muted">These need extra permissions from Meta, LinkedIn, YouTube and Pinterest that Ralvana Social will ask for in a later update. Until then, the numbers above come from the permissions you already gave.</p>
            <ul className="later">
              {data.later.map((l) => <li key={l.metric}><b>{l.metric}</b><span className="muted mono" style={{ fontSize: 12.5 }}>{l.permission}</span></li>)}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
