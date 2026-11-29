"use client";
// Reviews: Google Business Profile locations' reviews and numbers. Pick a location; see its rating,
// its views on Search and Maps, calls, website clicks and direction requests for 7, 30 or 90 days,
// and its reviews, newest first. Owners, admins and editors answer a review (or change or remove the
// answer); everyone else can read. AI reply suggestions come from the AI tools when switched on.
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { AiReplyButton } from "@/components/AiTools";
import { canPost, deleteGbpReply, fmtWhen, gbpInsights, gbpReviews, replyToGbpReview, useAccounts, type GbpInsights, type GbpReview, type GbpReviews } from "@/lib/social";

const PERIODS = [7, 30, 90];
const REPLY_MAX = 4096;
const n = (v: number | null | undefined) => (v == null ? "–" : v.toLocaleString());
const stars = (k: number | null) => (k ? "★".repeat(k) + "☆".repeat(5 - k) : "");

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="card stat"><span className="label">{label}</span><div className="value">{value}</div>{note && <span className="muted" style={{ fontSize: 13 }}>{note}</span>}</div>;
}

function ReviewItem({ r, workspaceId, accountId, canEdit, onSaved }: { r: GbpReview; workspaceId: string; accountId: string; canEdit: boolean; onSaved: (r: GbpReview) => void }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(r.reply?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { const reply = await replyToGbpReview(workspaceId, accountId, r.id, text.trim()); onSaved({ ...r, reply }); setEditing(false); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    if (!window.confirm("Remove your answer to this review? It's taken off Google.")) return;
    setBusy(true); setError("");
    try { await deleteGbpReply(workspaceId, accountId, r.id); onSaved({ ...r, reply: null }); setText(""); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <li className="stack" style={{ gap: 6, paddingBottom: 14, borderBottom: "1px solid var(--rule)" }}>
      <span className="row" style={{ gap: 8 }}>
        <b>{r.name}</b>
        {r.stars && <span aria-label={`${r.stars} out of 5 stars`} style={{ color: "var(--amber, #d98e04)", letterSpacing: 1 }}>{stars(r.stars)}</span>}
        {r.at && <span className="muted mono" style={{ fontSize: 12 }}>{fmtWhen(r.at)}</span>}
        {!r.reply && <span className="badge amber">Not answered</span>}
      </span>
      {r.text ? <p className="text" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{r.text}</p> : <p className="muted" style={{ margin: 0 }}>A rating without a written review.</p>}
      {r.reply && !editing && (
        <div className="card flat stack" style={{ gap: 4, padding: 10 }}>
          <span className="muted" style={{ fontSize: 13 }}>Your answer{r.reply.at ? ` · ${fmtWhen(r.reply.at)}` : ""}</span>
          <span style={{ whiteSpace: "pre-wrap" }}>{r.reply.text}</span>
        </div>
      )}
      {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
      {canEdit && (editing ? (
        <form className="stack" style={{ gap: 6 }} onSubmit={save}>
          <label className="field" style={{ margin: 0 }}>{r.reply ? "Change your answer" : `Answer ${r.name}`}
            <textarea rows={3} value={text} maxLength={REPLY_MAX} onChange={(e) => setText(e.target.value)} placeholder="Thank them, and keep it short and personal" autoFocus />
            <small className="muted">Everyone on Google can see your answer. {text.length.toLocaleString()} / {REPLY_MAX.toLocaleString()}</small>
          </label>
          <AiReplyButton workspaceId={workspaceId} comment={`${r.stars ? `${r.stars} stars. ` : ""}${r.text}`} network="gbp" onUse={setText} />
          <span className="row">
            <button className="btn sm primary" disabled={!text.trim() || busy}>{busy ? "Saving…" : r.reply ? "Save answer" : "Post answer"}</button>
            <button type="button" className="btn sm" onClick={() => { setEditing(false); setText(r.reply?.text ?? ""); }}>Cancel</button>
          </span>
        </form>
      ) : (
        <span className="row" style={{ gap: 6 }}>
          <button type="button" className="btn sm" onClick={() => setEditing(true)}>{r.reply ? "Change answer" : "Answer"}</button>
          {r.reply && <button type="button" className="btn sm" disabled={busy} onClick={remove}>Remove answer</button>}
        </span>
      ))}
    </li>
  );
}

function Reviews() {
  const { current } = useAuth();
  const w = current!;
  const params = useSearchParams();
  const { accounts } = useAccounts(w.id);
  const locations = (accounts ?? []).filter((a) => a.network === "gbp");
  const [chosen, setChosen] = useState(params.get("account") ?? "");
  const id = locations.some((l) => l.id === chosen) ? chosen : locations[0]?.id ?? "";
  const loc = locations.find((l) => l.id === id);
  const [days, setDays] = useState(30);
  const [data, setData] = useState<GbpReviews | null>(null);
  const [ins, setIns] = useState<GbpInsights | null>(null);
  const [filter, setFilter] = useState<"all" | "open">("all");
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const canEdit = canPost(w.role);

  const load = useCallback(async () => {
    if (!id) return;
    setError(""); setData(null);
    try { setData(await gbpReviews(w.id, id)); } catch (e) { setError((e as Error).message); }
  }, [w.id, id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!id) return;
    setIns(null);
    gbpInsights(w.id, id, days).then(setIns).catch((e) => setError((e as Error).message));
  }, [w.id, id, days]);

  const more = async () => {
    if (!data?.nextPageToken) return;
    setLoadingMore(true);
    try { const next = await gbpReviews(w.id, id, data.nextPageToken); setData({ ...next, reviews: [...data.reviews, ...next.reviews] }); }
    catch (e) { setError((e as Error).message); }
    finally { setLoadingMore(false); }
  };
  const saved = (r: GbpReview) => setData((d) => (d ? { ...d, reviews: d.reviews.map((x) => (x.id === r.id ? r : x)) } : d));

  if (accounts && !locations.length) {
    return (
      <>
        <div className="page-h"><h1>Reviews</h1></div>
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <h2>No Google Business Profile connected</h2>
          <p className="muted">Connect your business&apos;s Google Business Profile to read and answer its Google reviews here, and see how often people find it on Search and Maps, call it, visit its website or ask for directions.</p>
          <Link className="btn primary" href="/dashboard/settings#accounts">Connect accounts</Link>
        </div>
      </>
    );
  }
  const list = (data?.reviews ?? []).filter((r) => filter === "all" || !r.reply);
  return (
    <>
      <div className="page-h"><h1>Reviews</h1></div>
      <div className="row" style={{ alignItems: "flex-end" }}>
        {locations.length > 1 && (
          <label className="field" style={{ margin: 0, minWidth: 260 }}>
            <span className="label">Location</span>
            <select value={id} onChange={(e) => setChosen(e.target.value)}>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}{l.address ? ` · ${l.address}` : ""}</option>)}
            </select>
          </label>
        )}
        <div className="seg" role="group" aria-label="Period" style={{ margin: 0 }}>
          {PERIODS.map((d) => <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{d} days</button>)}
        </div>
        {loc?.mapsUri && <a className="link" href={loc.mapsUri} target="_blank" rel="noopener noreferrer">Open on Google Maps ↗</a>}
      </div>
      {loc?.status === "needs_reconnect" && <p className="notice" role="status">{loc.name} needs reconnecting. <Link className="link" href="/dashboard/settings#accounts">Reconnect in Settings</Link></p>}
      {error && <p className="error" role="alert">{error}</p>}

      <section className="grid">
        <Stat label="Rating" value={data?.averageRating != null ? `${data.averageRating} ★` : "–"} note={data?.totalReviewCount != null ? `${n(data.totalReviewCount)} reviews on Google` : undefined} />
        <Stat label="Views" value={n(ins?.totals.views)} note={ins ? `${n(ins.totals.searchViews)} on Search, ${n(ins.totals.mapsViews)} on Maps` : "Loading…"} />
        <Stat label="Calls" value={n(ins?.totals.calls)} note="From the Call button on Google" />
        <Stat label="Website clicks" value={n(ins?.totals.websiteClicks)} />
        <Stat label="Directions" value={n(ins?.totals.directions)} note="Requests for directions" />
      </section>
      <p className="muted" style={{ fontSize: 13 }}>Numbers from Google for the last {days} days. They arrive a few days late, so the newest days may still be empty.</p>

      <section className="card stack">
        <div className="row between">
          <h2>Reviews{data ? ` (${data.reviews.length}${data.nextPageToken ? "+" : ""})` : ""}</h2>
          <div className="seg" role="group" aria-label="Show" style={{ margin: 0 }}>
            <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All</button>
            <button aria-pressed={filter === "open"} onClick={() => setFilter("open")}>Not answered</button>
          </div>
        </div>
        {data?.reviewUri && <p className="muted" style={{ fontSize: 13, margin: 0 }}>Ask happy customers for a review with this link: <a className="link" href={data.reviewUri} target="_blank" rel="noopener noreferrer">{data.reviewUri}</a></p>}
        {!data ? <p className="muted">Loading reviews…</p>
          : !list.length ? <p className="muted">{filter === "open" ? "Every review here has an answer." : "No reviews yet."}</p>
          : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 14 }}>
              {list.map((r) => <ReviewItem key={r.id} r={r} workspaceId={w.id} accountId={id} canEdit={canEdit} onSaved={saved} />)}
            </ul>
          )}
        {data?.nextPageToken && <button className="btn sm" style={{ alignSelf: "flex-start" }} disabled={loadingMore} onClick={more}>{loadingMore ? "Loading…" : "Show older reviews"}</button>}
      </section>
    </>
  );
}

export default function ReviewsPage() {
  return <Suspense fallback={<p className="muted">Loading…</p>}><Reviews /></Suspense>;
}
