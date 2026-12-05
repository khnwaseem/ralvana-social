"use client";
// A list of posts with their status per account, Cancel for scheduled ones, and Retry for failed
// ones (sends again only to the accounts where it failed). Each failed account says how to fix it.
// Posts that need approval show where they stand, with Approve / Request changes for approvers.
import { useState } from "react";
import { api } from "@/lib/api";
import { refreshAlerts, retryPost } from "@/lib/notifications";
import { GBP_ACTION_LABEL, GBP_TYPE_LABEL, NETWORK_LABEL, STATUS_BADGE, STATUS_LABEL, deleteFromGbp, fmtWhen, imageCount, isUnapproved, netLabel, retryFirstComment, type Post } from "@/lib/social";
import { ApprovalBox } from "./ApprovalBox";
import { MediaBadge } from "./calendar/PostBits";
import { ThreadsManage } from "./ThreadsManage";

export function PostList({ posts, workspaceId, canEdit, role, onChange, onMessage, empty }: {
  posts: Post[]; workspaceId: string; canEdit: boolean; role?: string; onChange: () => void; onMessage?: (msg: string) => void; empty: React.ReactNode;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  // The Threads post open for replies and numbers: "<postId>:<accountId>".
  const [open, setOpen] = useState("");
  if (!posts.length) return <>{empty}</>;
  const retry = async (p: Post) => {
    setError(""); setBusy(p.id);
    try { await retryPost(workspaceId, p.id); refreshAlerts(); onChange(); } catch (e) { setError((e as Error).message); }
    setBusy("");
  };
  // A first comment that failed on a published post: try it again on that account.
  const retryComment = async (p: Post, accountId: string) => {
    setError(""); setBusy(`${p.id}:${accountId}:comment`);
    try { await retryFirstComment(workspaceId, p.id, accountId); onMessage?.("First comment added."); refreshAlerts(); onChange(); } catch (e) { setError((e as Error).message); onChange(); }
    setBusy("");
  };
  // Google Business Profile: delete a published post from the profile (it stays here as a record).
  const removeGbp = async (p: Post, accountId: string) => {
    if (!window.confirm("Delete this post from the Google Business Profile? It stays in Ralvana as a record.")) return;
    setError(""); setBusy(`${p.id}:${accountId}`);
    try { await deleteFromGbp(workspaceId, p.id, accountId); onMessage?.("Deleted from Google."); onChange(); } catch (e) { setError((e as Error).message); }
    setBusy("");
  };
  const cancel = async (p: Post) => {
    if (!window.confirm("Cancel this post? It won't go out.")) return;
    setError("");
    try { await api(`/social/${workspaceId}/posts/${p.id}`, { method: "DELETE" }); onChange(); } catch (e) { setError((e as Error).message); }
  };
  return (
    <div>
      {error && <p className="error" role="alert">{error}</p>}
      {posts.map((p) => (
        <article key={p.id} className="post-row">
          {p.mediaUrls[0] ? (imageCount(p) > 1 && !p.video ? <span className="thumb-wrap" title={`Carousel of ${imageCount(p)} images`}><img className="thumb" src={p.mediaUrls[0]} alt="" /><span className="stack-n">{imageCount(p)}</span></span> : <img className="thumb" src={p.mediaUrls[0]} alt="" />)
            : <span className="thumb" aria-hidden="true" style={p.video || p.document ? { display: "grid", placeItems: "center", fontSize: p.document ? 13 : 22, fontFamily: p.document ? "var(--mono)" : undefined, fontWeight: 700 } : undefined}>{p.video ? "▶" : p.document ? "PDF" : null}</span>}
          <div className="stack" style={{ gap: 6, minWidth: 0 }}>
            <span className="row" style={{ gap: 8 }}><span className={`badge ${STATUS_BADGE[p.status]}`}>{STATUS_LABEL[p.status]}</span><span className="mono muted" style={{ fontSize: 12 }}>{fmtWhen(p.scheduledAt)}</span>{p.evergreen && <span className="badge ever">Evergreen repost</span>}<MediaBadge post={p} /></span>
            {p.pinterest?.title && <p className="text"><b>{p.pinterest.title}</b> <span className="muted" style={{ fontSize: 13 }}>· Pin</span></p>}
            {p.tiktok && p.targets.some((t) => t.network === "tiktok") && <p className="text"><span className="muted" style={{ fontSize: 13 }}>TikTok · {p.tiktok.mode === "draft" ? "sent as a draft" : "direct post"}{p.tiktok.title ? ` · ${p.tiktok.title}` : ""}</span></p>}
            {p.youtube && <p className="text"><b>{p.youtube.title}</b> <span className="muted" style={{ fontSize: 13 }}>· {p.youtube.short ? "Short · " : ""}{p.youtube.privacy}</span></p>}
            {p.gbp && p.targets.some((t) => t.network === "gbp") && (
              <p className="text"><span className="muted" style={{ fontSize: 13 }}>Google · {GBP_TYPE_LABEL[p.gbp.type]}{p.gbp.event?.title ? ` · ${p.gbp.event.title}` : ""}{p.gbp.event ? ` · ${p.gbp.event.startDate}${p.gbp.event.endDate !== p.gbp.event.startDate ? ` to ${p.gbp.event.endDate}` : ""}` : ""}{p.gbp.offer?.couponCode ? ` · code ${p.gbp.offer.couponCode}` : ""}{p.gbp.cta ? ` · ${GBP_ACTION_LABEL[p.gbp.cta.type]} button` : ""}</span></p>
            )}
            {p.text && <p className="text">{p.text}</p>}
            {p.firstComment && <p className="text first-comment-line"><span className="muted" style={{ fontSize: 13 }}>First comment:</span> {p.firstComment}</p>}
            {p.approval && (isUnapproved(p) || p.status === "scheduled") && <ApprovalBox post={p} workspaceId={workspaceId} role={role} compact onChange={(_np, msg) => { onMessage?.(msg); onChange(); }} />}
            <ul style={{ listStyle: "none", margin: 0, padding: 0, fontSize: 13 }}>
              {p.targets.map((t) => (
                <li key={t.accountId}>
                  {netLabel(p, t.network)} · {t.name}{p.pinterest?.boards?.[t.accountId] ? ` → ${p.pinterest.boards[t.accountId].name}` : ""}:{" "}
                  {t.status === "published" ? <>{t.url ? <a className="link" href={t.url} target="_blank" rel="noopener noreferrer">published ↗</a> : "published"}{t.free ? <span className="muted"> · free post</span> : null}</>
                    : t.status === "scheduled" && t.stage === "processing" && !t.error ? <span className="muted">{NETWORK_LABEL[t.network]} is preparing the {p.video ? "video" : "post"}</span>
                    : t.status === "scheduled" && t.progress != null && !t.error ? <span className="muted">uploading to {NETWORK_LABEL[t.network]}, {Math.round(t.progress * 100)}% sent</span>
                    : <span className={t.status === "failed" ? "error" : "muted"}>{STATUS_LABEL[t.status].toLowerCase()}{t.error ? `. ${t.error}` : ""}</span>}
                  {t.note && <span className="muted"> {t.note}</span>}
                  {t.status === "failed" && t.fix && <span className="fix" style={{ display: "block" }}>How to fix it: {t.fix} Nothing was charged for this failed post.</span>}
                  {t.comment?.status === "posted" && <span className="muted"> · {t.comment.url && t.comment.url !== t.url ? <a className="link" href={t.comment.url} target="_blank" rel="noopener noreferrer">first comment added ↗</a> : "first comment added"}</span>}
                  {t.comment?.status === "failed" && (
                    <span style={{ display: "block" }}>
                      <span className="error">First comment not added. {t.comment.error}</span>
                      {canEdit && <> <button type="button" className="btn sm" disabled={busy === `${p.id}:${t.accountId}:comment`} onClick={() => retryComment(p, t.accountId)}>{busy === `${p.id}:${t.accountId}:comment` ? "Trying…" : "Retry comment"}</button></>}
                    </span>
                  )}
                  {t.network === "gbp" && t.status === "published" && !t.deletedAt && t.externalId && canEdit && (
                    <> <button type="button" className="btn sm" disabled={busy === `${p.id}:${t.accountId}`} onClick={() => removeGbp(p, t.accountId)}>Delete from Google</button></>
                  )}
                  {t.network === "threads" && t.status === "published" && !t.deletedAt && t.externalId && (
                    <> <button type="button" className="btn sm" aria-expanded={open === `${p.id}:${t.accountId}`} onClick={() => setOpen(open === `${p.id}:${t.accountId}` ? "" : `${p.id}:${t.accountId}`)}>{open === `${p.id}:${t.accountId}` ? "Close" : "Replies & numbers"}</button>
                      {open === `${p.id}:${t.accountId}` && <ThreadsManage workspaceId={workspaceId} post={p} accountId={t.accountId} canEdit={canEdit} onChange={(msg) => { setOpen(""); onMessage?.(msg); onChange(); }} />}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
          {canEdit && (p.status === "scheduled" || isUnapproved(p)) && !p.targets.some((t) => t.status === "published") ? <button className="btn sm" onClick={() => cancel(p)}>Cancel</button>
            : canEdit && (p.status === "failed" || p.status === "partial") && p.targets.some((t) => t.status === "failed") && !p.video?.deleted
              ? <button className="btn sm primary" disabled={busy === p.id} onClick={() => retry(p)}>{busy === p.id ? "Retrying…" : "Retry"}</button>
              : <span />}
        </article>
      ))}
    </div>
  );
}
