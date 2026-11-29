"use client";
// The client review page (social.ralvana.com/review#<secret>): someone outside the team, usually
// the client, sees one portfolio's posts that wait for approval and approves them or asks for
// changes, without a Ralvana account. The secret stays after the #, so it never reaches a server
// log; it is sent to the API in the X-Review-Token header.
import { useCallback, useEffect, useState } from "react";
import { Mark } from "@/components/Logo";
import { PlatformLogo } from "@/components/PlatformLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { API_BASE } from "@/lib/api";
import { NETWORK_LABEL, fmtWhen, type Approval, type Network, type PostStatus } from "@/lib/social";

type ReviewPost = {
  id: string; text: string; mediaUrls: string[]; video: { name: string } | null; scheduledAt: string; status: PostStatus;
  youtube: { title: string } | null; pinterest: { title: string } | null;
  targets: { network: Network; name: string; status: PostStatus; url: string }[];
  approval: Approval | null; createdByName: string;
};
type Review = { workspace: { name: string }; portfolio: { name: string; color: string }; posts: ReviewPost[] };
const NAME_KEY = "ralvana-review-name";

async function call<T>(token: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}/social/review${path}`, {
    method: body ? "POST" : "GET", credentials: "omit",
    headers: { "X-Review-Token": token, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Something went wrong (${res.status}). Try again.`);
  return data as T;
}

const who = (h: { byName: string; via: string }) => (h.via === "client" ? h.byName : h.via === "system" ? "Ralvana" : `${h.byName} (team)`);
const ACTION: Record<string, string> = { submitted: "sent it for approval", approved: "approved it", changes_requested: "asked for changes", resubmitted: "sent it again", edited: "changed it after approval", overdue: "held it: its time passed", commented: "commented" };

export default function ReviewPage() {
  const [token, setToken] = useState<string | null>(null);
  const [data, setData] = useState<Review | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    setToken(window.location.hash.replace(/^#/, ""));
    try { setName(localStorage.getItem(NAME_KEY) ?? ""); } catch { /* private mode */ }
  }, []);
  const load = useCallback(async () => {
    if (!token) return;
    try { setData(await call<Review>(token, "")); setError(""); } catch (e) { setError((e as Error).message); }
  }, [token]);
  useEffect(() => { load(); }, [load]);
  const rememberName = (v: string) => { setName(v); try { localStorage.setItem(NAME_KEY, v); } catch { /* ignore */ } };

  const waiting = (data?.posts ?? []).filter((p) => p.status === "pending_approval").sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : 1));
  const rest = (data?.posts ?? []).filter((p) => p.status !== "pending_approval");

  return (
    <div className="review-shell">
      <header className="row between">
        <span className="row" style={{ gap: 10, fontWeight: 700 }}><Mark size={30} /> Ralvana Social</span>
        <ThemeToggle />
      </header>
      {token === "" ? <p className="notice">This page needs the full review link. Open the link you were sent again.</p>
        : error && !data ? <section className="card stack"><h1 style={{ fontSize: 28 }}>Link not working</h1><p>{error}</p></section>
        : !data ? <p className="muted">Loading…</p> : (
          <>
            <section className="stack" style={{ gap: 6 }}>
              <span className="label">{data.workspace.name}</span>
              <h1 style={{ fontSize: "clamp(28px, 6vw, 44px)", textTransform: "uppercase", fontStretch: "125%" }}>Review posts for <span className="accent">{data.portfolio.name}</span></h1>
              <p className="muted" style={{ maxWidth: 640 }}>Nothing here is published until it&apos;s approved. Approve a post to let it go out at its time, ask for changes, or just leave a comment if you have a question. The team sees your name and comments.</p>
            </section>
            <label className="field" style={{ maxWidth: 360 }}>Your name
              <input className="input" value={name} maxLength={60} onChange={(e) => rememberName(e.target.value)} placeholder="So the team knows who decided" autoComplete="name" />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <h2 style={{ fontSize: 20 }}>Waiting for you ({waiting.length})</h2>
            {waiting.length ? waiting.map((p) => <ReviewCard key={p.id} post={p} token={token!} name={name} onSaved={load} />)
              : <p className="notice ok">You&apos;re all caught up. Nothing is waiting for approval.</p>}
            {rest.length > 0 && (
              <>
                <h2 style={{ fontSize: 20, marginTop: 12 }}>Recently decided</h2>
                {rest.map((p) => <ReviewCard key={p.id} post={p} token={token!} name={name} onSaved={load} />)}
              </>
            )}
            <p className="muted" style={{ fontSize: 13 }}>Questions about this page? Ask the team who sent you the link, or write to support@ralvana.com.</p>
          </>
        )}
    </div>
  );
}

function ReviewCard({ post: p, token, name, onSaved }: { post: ReviewPost; token: string; name: string; onSaved: () => void }) {
  const [comment, setComment] = useState("");
  const [back, setBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const waiting = p.status === "pending_approval";
  const late = waiting && new Date(p.scheduledAt).getTime() < Date.now();
  const nameOk = name.trim().length >= 2;
  const [noted, setNoted] = useState("");
  const act = async (path: "approve" | "request-changes" | "comment") => {
    setBusy(true); setError(""); setNoted("");
    try {
      await call(token, `/posts/${p.id}/${path}`, { name: name.trim(), comment: comment.trim() });
      if (path === "comment") { setNoted("Comment sent. The team has been told."); setComment(""); }
      else setDone(path === "approve" ? "Approved. Thank you." : "Sent back to the team with your comment.");
      onSaved();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const nets = [...new Set(p.targets.map((t) => t.network))];
  const title = p.youtube?.title || p.pinterest?.title || "";
  return (
    <article className="review-post">
      {p.mediaUrls[0] ? <img className="media" src={p.mediaUrls[0]} alt="" /> : <span className="media ph cal-thumb vid" style={{ display: "grid", placeItems: "center", fontSize: 26 }} aria-hidden="true">{p.video ? "▶" : "Aa"}</span>}
      <div className="stack" style={{ gap: 10, minWidth: 0 }}>
        <div className="row between" style={{ gap: 8 }}>
          <span className="row" style={{ gap: 6 }}>{nets.map((n) => <PlatformLogo key={n} id={n} size={20} />)}</span>
          <span className={`badge ${waiting ? "amber" : p.status === "changes_requested" ? "amber" : "teal"}`}>
            {waiting ? (late ? "Waiting · time passed" : "Waiting for approval") : p.status === "changes_requested" ? "Changes requested" : p.status === "published" ? "Published" : p.status === "cancelled" ? "Cancelled" : "Approved"}
          </span>
        </div>
        <span className="mono muted" style={{ fontSize: 12 }}>{late ? "Was due" : "Goes out"} {fmtWhen(p.scheduledAt)} · to {p.targets.map((t) => `${t.name} (${NETWORK_LABEL[t.network]})`).join(", ")}</span>
        {title && <b>{title}</b>}
        {p.video && <span className="muted" style={{ fontSize: 13 }}>Video: {p.video.name}</span>}
        <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0 }}>{p.text || <span className="muted">No text</span>}</p>
        {p.approval && p.approval.history.length > 0 && (
          <details>
            <summary style={{ cursor: "pointer", fontSize: 13 }}>History ({p.approval.history.length})</summary>
            <ol className="appr-history" style={{ marginTop: 8 }}>
              {p.approval.history.map((h, i) => <li key={i}><b>{who(h)}</b> {ACTION[h.action] ?? h.action} <span className="muted mono" style={{ fontSize: 11 }}>{new Date(h.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>{h.comment && h.via !== "system" && <q>{h.comment}</q>}</li>)}
            </ol>
          </details>
        )}
        {done ? <p className="notice ok" role="status" style={{ margin: 0 }}>{done}</p> : waiting && (
          <div className="stack" style={{ gap: 8 }}>
            {late && <small className="muted">Its time has passed, so it was held. If you approve it, it goes out right away.</small>}
            <textarea className="input" rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} aria-label="Comment" placeholder={back ? "What should change?" : "Comment (optional)"} />
            {!nameOk && <small className="muted">Type your name above first.</small>}
            <div className="row" style={{ gap: 8 }}>
              {back ? (
                <>
                  <button className="btn danger" disabled={busy || !nameOk || !comment.trim()} onClick={() => act("request-changes")}>{busy ? "Sending…" : "Send back to the team"}</button>
                  <button className="btn" onClick={() => setBack(false)}>Cancel</button>
                </>
              ) : (
                <>
                  <button className="btn primary" disabled={busy || !nameOk} onClick={() => act("approve")}>{busy ? "Approving…" : late ? "Approve and post now" : "Approve"}</button>
                  <button className="btn" onClick={() => setBack(true)}>Request changes</button>
                  <button className="btn" disabled={busy || !nameOk || !comment.trim()} onClick={() => act("comment")} title="Ask a question or suggest something without deciding yet">Comment only</button>
                </>
              )}
            </div>
            {noted && <p className="notice ok" role="status" style={{ margin: 0 }}>{noted}</p>}
            {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
          </div>
        )}
      </div>
    </article>
  );
}
