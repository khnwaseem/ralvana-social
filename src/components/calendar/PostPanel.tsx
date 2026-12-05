"use client";
// The Calendar's detail panel for one post: everything about it, and what can be done with it.
// A post that hasn't started going out can be moved, its text changed, or cancelled; a failed one
// can be retried (only on the accounts where it failed). Any post can be copied into Compose.
import { CarouselPreview, DocumentPreview } from "@/components/MediaStrip";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { refreshAlerts, retryPost } from "@/lib/notifications";
import { canRetry, fmtDayLong, fmtTime, isWaiting, localInput, postCost, saveDraft, composeUrl } from "@/lib/calendar";
import { NETWORK_LABEL, STATUS_BADGE, STATUS_LABEL, TEXT_LIMIT, firstCommentProblem, netLabel, retryFirstComment, textLength, type Network, type Post, type Prices, type SocialAccount } from "@/lib/social";
import { FirstCommentField } from "@/components/FirstComment";
import { PlatformLogo } from "@/components/PlatformLogo";
import { postTitle } from "./PostBits";
import { ApprovalBox } from "@/components/ApprovalBox";
import { addEvergreen } from "@/lib/evergreen";

type Props = {
  post: Post; workspaceId: string; canEdit: boolean; prices: Prices | null;
  /** The workspace's accounts (for the first comment's limits) and the networks that take one now. */
  accounts?: SocialAccount[]; firstCommentOn?: Network[];
  /** The person's role in the workspace (approvers approve, editors send posts again). */
  role?: string;
  onClose: () => void;
  /** The saved post (or null when it was cancelled), and a message to show. */
  onChanged: (p: Post | null, msg: string, undo?: { id: string; at: string }) => void;
};

export function PostPanel({ post: p, workspaceId, canEdit, role, prices, accounts = [], firstCommentOn, onClose, onChanged }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(p.text);
  const [editingFc, setEditingFc] = useState(false);
  const [fc, setFc] = useState(p.firstComment ?? "");
  const [at, setAt] = useState(localInput(new Date(p.scheduledAt)));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  useEffect(() => { setText(p.text); setAt(localInput(new Date(p.scheduledAt))); setEditing(false); setError(""); setConfirmCancel(false); }, [p.id, p.text, p.scheduledAt]);
  useEffect(() => { setFc(p.firstComment ?? ""); setEditingFc(false); }, [p.id, p.firstComment]);
  // Focus the panel when it opens; Escape closes it; focus goes back where it was.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); before?.focus?.(); };
  }, [onClose]);

  const waiting = canEdit && isWaiting(p);
  const when = new Date(p.scheduledAt);
  const cost = postCost(p, prices);
  const tooLong = p.targets.map((t) => t.network).find((n) => textLength(text, n) > TEXT_LIMIT[n]);
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what); setError(""); setNeedMoney(false);
    try { await fn(); }
    catch (e) { setError((e as Error).message); setNeedMoney(e instanceof ApiError && ["wallet_low", "wallet_needed", "cap_reached"].includes(e.code)); }
    finally { setBusy(""); }
  };
  // The post's accounts as the first comment sees them (Mastodon limits come from the account).
  const fcAccounts = p.targets.map((t) => accounts.find((a) => a.id === t.accountId) ?? { network: t.network, name: t.name, username: t.name });
  const fcTakers = fcAccounts.filter((a) => (firstCommentOn ?? []).includes(a.network));
  const fcProblem = firstCommentProblem(fc, fcTakers);
  const patch = (body: { scheduledAt?: string; text?: string; firstComment?: string }) => api<{ post: Post }>(`/social/${workspaceId}/posts/${p.id}`, { method: "PATCH", body });

  const move = () => run("move", async () => {
    const d = new Date(at);
    if (Number.isNaN(d.getTime())) throw new Error("Pick a date and time.");
    const r = await patch({ scheduledAt: d.toISOString() });
    onChanged(r.post, `Moved to ${fmtDayLong(d)}, ${fmtTime(d)}.`, { id: p.id, at: p.scheduledAt });
  });
  const saveText = () => run("text", async () => { const r = await patch({ text }); setEditing(false); onChanged(r.post, "Text saved."); });
  const saveFc = () => run("fc", async () => { const r = await patch({ firstComment: fc.trim() }); setEditingFc(false); onChanged(r.post, fc.trim() ? "First comment saved." : "First comment removed."); });
  const retryComment = (accountId: string) => run(`comment:${accountId}`, async () => { const np = await retryFirstComment(workspaceId, p.id, accountId); refreshAlerts(); onChanged(np, "First comment added."); });
  const retry = () => run("retry", async () => { await retryPost(workspaceId, p.id); refreshAlerts(); onChanged({ ...p, status: "scheduled" }, "Sending again to the accounts where it failed."); });
  const cancel = () => run("cancel", async () => { await api(`/social/${workspaceId}/posts/${p.id}`, { method: "DELETE" }); onChanged(null, "Post cancelled. It won't go out."); });
  // Good posts can go into the evergreen queue, to be reposted by themselves later (not videos).
  const [evergreenAdded, setEvergreenAdded] = useState(false);
  const canEvergreen = canEdit && !p.video && !p.evergreen && !evergreenAdded && ["published", "partial", "scheduled"].includes(p.status);
  const toEvergreen = () => run("evergreen", async () => { await addEvergreen(workspaceId, { postId: p.id }); setEvergreenAdded(true); });
  const copy = () => { saveDraft({ text: p.text, accountIds: p.targets.map((t) => t.accountId), imageId: p.mediaIds[0], imageIds: p.mediaIds }); window.location.assign(composeUrl(undefined, undefined, true)); };

  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer cal-drawer" role="dialog" aria-modal="true" aria-labelledby="post-panel-h">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="row" style={{ gap: 8 }}><span className={`badge ${STATUS_BADGE[p.status]}`}>{STATUS_LABEL[p.status]}</span>{p.video && <span className="badge">Video</span>}{p.evergreen && <span className="badge ever">Evergreen repost</span>}</span>
            <h2 id="post-panel-h" style={{ fontSize: 22, textTransform: "uppercase", fontStretch: "125%" }}>{fmtDayLong(when)}<br /><span className="accent">{fmtTime(when)}</span></h2>
          </div>
          <button ref={closeRef} className="btn sm" onClick={onClose}>Close <span className="mono" style={{ fontSize: 11 }}>Esc</span></button>
        </div>

        {p.approval && <ApprovalBox post={p} workspaceId={workspaceId} role={role} onChange={(np, msg) => onChanged(np, msg)} />}

        {(p.mediaUrls[0] || p.video || p.document) && (
          <div className="preview">
            {p.document ? <DocumentPreview title={p.document.title} name={p.document.name} bytes={p.document.bytes} />
              : p.mediaUrls.length > 1 && !p.video ? <CarouselPreview images={p.mediaUrls} />
              : p.mediaUrls[0] ? <img className="media" src={p.mediaUrls[0]} alt="" style={{ maxHeight: 280, objectFit: "cover" }} />
              : <p className="row" style={{ gap: 10 }}><span className="cal-thumb vid" style={{ width: 44, height: 44 }}>▶</span><span style={{ overflowWrap: "anywhere" }}>{p.video?.name || "Video"}{p.video?.deleted ? <span className="muted"> · removed after posting</span> : null}</span></p>}
          </div>
        )}
        {p.youtube && <p><b>{p.youtube.title}</b> <span className="muted" style={{ fontSize: 13 }}>· YouTube {p.youtube.short ? "Short · " : ""}{p.youtube.privacy}</span></p>}
        {p.pinterest?.title && <p><b>{p.pinterest.title}</b> <span className="muted" style={{ fontSize: 13 }}>· Pin</span></p>}

        <section className="stack" style={{ gap: 8 }}>
          <div className="row between"><span className="label">Text</span>{waiting && !editing && <button className="btn sm" onClick={() => setEditing(true)}>Edit text</button>}</div>
          {editing ? (
            <div className="field">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} aria-label="Post text" autoFocus />
              {tooLong ? <small className="error">Too long for {NETWORK_LABEL[tooLong]} ({textLength(text, tooLong)} / {TEXT_LIMIT[tooLong]}).</small>
                : <small>{text.length} characters · checked against every account this post goes to</small>}
              <div className="row" style={{ gap: 8 }}>
                <button className="btn sm primary" disabled={busy === "text" || !!tooLong || text === p.text} onClick={saveText}>{busy === "text" ? "Saving…" : "Save text"}</button>
                <button className="btn sm" onClick={() => { setEditing(false); setText(p.text); }}>Discard</button>
              </div>
            </div>
          ) : <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{p.text || <span className="muted">{postTitle(p)} without text</span>}</p>}
        </section>

        {(p.firstComment || (waiting && fcTakers.length > 0)) && (
          <section className="stack" style={{ gap: 8 }}>
            <div className="row between"><span className="label">First comment</span>{waiting && !editingFc && fcTakers.length > 0 && <button className="btn sm" onClick={() => setEditingFc(true)}>{p.firstComment ? "Edit" : "Add"}</button>}</div>
            {editingFc ? (
              <div className="stack" style={{ gap: 8 }}>
                <FirstCommentField value={fc} onChange={setFc} accounts={fcAccounts} on={firstCommentOn} compact />
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn sm primary" disabled={busy === "fc" || !!fcProblem || fc.trim() === (p.firstComment ?? "")} onClick={saveFc}>{busy === "fc" ? "Saving…" : "Save comment"}</button>
                  <button className="btn sm" onClick={() => { setEditingFc(false); setFc(p.firstComment ?? ""); }}>Discard</button>
                </div>
              </div>
            ) : p.firstComment ? <p className="preview-comment-plain">{p.firstComment}</p> : <p className="muted" style={{ margin: 0, fontSize: 14 }}>None. Add hashtags or a link to post as the first comment.</p>}
          </section>
        )}

        <section className="stack" style={{ gap: 8 }}>
          <span className="label">Goes to {p.targets.length} account{p.targets.length === 1 ? "" : "s"}</span>
          <ul className="panel-accts">
            {p.targets.map((t) => (
              <li key={t.accountId}>
                <PlatformLogo id={t.network} size={28} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <b style={{ overflowWrap: "anywhere" }}>{t.name}</b> <span className="muted" style={{ fontSize: 13 }}>· {netLabel(p, t.network)}{p.pinterest?.boards?.[t.accountId] ? ` → ${p.pinterest.boards[t.accountId].name}` : ""}</span>
                  <div style={{ fontSize: 13 }}>
                    {t.status === "published" ? <>{t.url ? <a className="link" href={t.url} target="_blank" rel="noopener noreferrer">Published, view it ↗</a> : "Published"}{t.free ? <span className="muted"> · free post</span> : null}</>
                      : t.status === "scheduled" && t.stage === "processing" ? <span className="muted">{NETWORK_LABEL[t.network]} is preparing it</span>
                      : t.status === "scheduled" && t.progress != null ? <span className="muted">Uploading, {Math.round(t.progress * 100)}% sent</span>
                      : <span className={t.status === "failed" ? "error" : "muted"}>{STATUS_LABEL[t.status]}{t.error ? `. ${t.error}` : ""}</span>}
                    {t.note && <span className="muted"> {t.note}</span>}
                    {t.status === "failed" && t.fix && <span className="fix" style={{ display: "block" }}>How to fix it: {t.fix} Nothing was charged for this failed post.</span>}
                    {t.comment?.status === "posted" && <span className="muted" style={{ display: "block" }}>First comment added{t.comment.url && t.comment.url !== t.url ? <> · <a className="link" href={t.comment.url} target="_blank" rel="noopener noreferrer">view ↗</a></> : null}</span>}
                    {t.comment?.status === "failed" && (
                      <span style={{ display: "block" }}>
                        <span className="error">First comment not added. {t.comment.error}</span>
                        {canEdit && <> <button className="btn sm" disabled={busy === `comment:${t.accountId}`} onClick={() => retryComment(t.accountId)}>{busy === `comment:${t.accountId}` ? "Trying…" : "Retry comment"}</button></>}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <dl className="panel-facts">
          {cost && <><dt>Cost</dt><dd>{cost.zero ? "Free" : `About ${cost.amount}`}{cost.free ? ` · ${cost.free} free post${cost.free === 1 ? "" : "s"}` : ""} <span className="muted">(before monthly free posts and discounts)</span></dd></>}
          <dt>Made by</dt><dd>{p.createdByName || "Someone in your team"} · {new Date(p.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</dd>
        </dl>

        {waiting && (
          <section className="stack" style={{ gap: 8 }}>
            <span className="label">Reschedule</span>
            <div className="row" style={{ gap: 8 }}>
              <input className="input" type="datetime-local" aria-label="New date and time" value={at} min={localInput(new Date())} onChange={(e) => setAt(e.target.value)} style={{ flex: "1 1 200px", width: "auto" }} />
              <button className="btn primary" disabled={busy === "move" || at === localInput(when)} onClick={move}>{busy === "move" ? "Moving…" : "Move post"}</button>
            </div>
            <small className="muted">Or drag the post to another day or time on the calendar.</small>
          </section>
        )}

        {p.evergreen && <p className="notice" style={{ margin: 0 }}>A repost from the <Link className="link" href="/dashboard/evergreen">evergreen queue</Link>. Cancelling it keeps the slot empty and doesn&apos;t count as a repeat.</p>}
        {evergreenAdded && <p className="notice ok" role="status" style={{ margin: 0 }}>Added to the <Link className="link" href="/dashboard/evergreen">evergreen queue</Link>. It goes out again by itself in your time slots.</p>}
        {error && <p className="error" role="alert">{error}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}

        <div className="row" style={{ gap: 8, marginTop: "auto", paddingTop: 8, borderTop: "1px solid var(--line)" }}>
          {canEdit && canRetry(p) && <button className="btn primary" disabled={busy === "retry"} onClick={retry}>{busy === "retry" ? "Retrying…" : "Retry failed accounts"}</button>}
          {canEdit && <button className="btn" onClick={copy}>Copy to Compose</button>}
          {canEvergreen && <button className="btn" disabled={busy === "evergreen"} onClick={toEvergreen}>{busy === "evergreen" ? "Adding…" : "Add to evergreen"}</button>}
          <Link className="btn" href="/dashboard/queue">Open Queue</Link>
          {waiting && (confirmCancel
            ? <span className="row" style={{ gap: 8 }}><span style={{ fontSize: 14 }}>Cancel this post?</span><button className="btn sm danger" disabled={busy === "cancel"} onClick={cancel}>{busy === "cancel" ? "Cancelling…" : "Yes, cancel it"}</button><button className="btn sm" onClick={() => setConfirmCancel(false)}>Keep it</button></span>
            : <button className="btn danger" onClick={() => setConfirmCancel(true)}>Cancel post</button>)}
        </div>
      </aside>
    </>
  );
}
