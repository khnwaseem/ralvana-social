"use client";
// Where a post stands on approval, what people said, and the buttons for it: approvers approve or
// send it back with a comment; the author sends it again after changes. Used in Queue, Approvals
// and the Calendar's detail panel.
import { useState } from "react";
import Link from "next/link";
import { ApiError } from "@/lib/api";
import { refreshAlerts } from "@/lib/notifications";
import { dayKey, localInput } from "@/lib/calendar";
import { approvePost, canApprove, canPost, commentOnPost, isUnapproved, requestChanges, resubmitPost, type Approval, type Post } from "@/lib/social";

const ACTION: Record<Approval["history"][number]["action"], string> = {
  submitted: "sent it for approval", approved: "approved it", changes_requested: "asked for changes", resubmitted: "sent it again",
  edited: "changed the text after approval", overdue: "held it: its time came before anyone approved it", commented: "commented",
};
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const who = (h: { byName: string; via: string }) => (h.via === "client" ? `${h.byName} (client)` : h.byName || "Someone");

/** A one-line summary of where the post stands, for lists. */
export function approvalLine(p: Post) {
  const a = p.approval;
  if (!a) return "";
  if (p.status === "changes_requested") return `${who({ byName: a.decidedByName, via: a.via })} asked for changes${a.comment ? `: "${a.comment}"` : ""}`;
  if (p.status === "pending_approval") return a.overdue ? "Held: its time came before anyone approved it" : a.asap ? "Goes out as soon as it's approved" : `Waiting for approval since ${when(a.requestedAt)}`;
  if (a.state === "approved" && a.decidedByName) return `Approved by ${who({ byName: a.decidedByName, via: a.via })}`;
  return "";
}

type Props = {
  post: Post; workspaceId: string; role?: string;
  /** The saved post, and a message to show. */
  onChange: (p: Post, msg: string) => void;
  /** Lists: smaller, with the history folded away. */
  compact?: boolean;
};

export function ApprovalBox({ post: p, workspaceId, role, onChange, compact = false }: Props) {
  const a = p.approval;
  const [comment, setComment] = useState("");
  const [at, setAt] = useState(() => localInput(new Date(Math.max(Date.now() + 15 * 60_000, new Date(p.scheduledAt).getTime()))));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const [sendingBack, setSendingBack] = useState(false);
  if (!a) return null;

  const approver = canApprove(role);
  const author = canPost(role);
  const waiting = isUnapproved(p);
  const late = waiting && (a.overdue || new Date(p.scheduledAt).getTime() < Date.now());
  const approvedWaiting = p.status === "scheduled" && a.state === "approved" && p.targets.every((t) => t.status === "scheduled" && t.progress == null);

  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what); setError(""); setNeedMoney(false);
    try { await fn(); setComment(""); setSendingBack(false); refreshAlerts(); }
    catch (e) { setError((e as Error).message); setNeedMoney(e instanceof ApiError && ["wallet_low", "wallet_needed", "cap_reached"].includes(e.code)); }
    finally { setBusy(""); }
  };
  const approve = (newTime?: boolean) => run("approve", async () => {
    const r = await approvePost(workspaceId, p.id, { comment: comment.trim(), ...(newTime ? { scheduledAt: new Date(at).toISOString() } : {}) });
    onChange(r, r.status === "scheduled" && new Date(r.scheduledAt).getTime() > Date.now() + 60_000 ? `Approved. It goes out ${when(r.scheduledAt)}.` : "Approved and sent.");
  });
  const sendBack = () => run("back", async () => onChange(await requestChanges(workspaceId, p.id, comment.trim()), "Sent back to the author with your comment."));
  const addComment = () => run("comment", async () => onChange(await commentOnPost(workspaceId, p.id, comment.trim()), "Comment added. Approvers and the client can see it."));
  const resubmit = () => run("submit", async () => onChange(await resubmitPost(workspaceId, p.id, comment.trim()), "Sent for approval again."));

  const tone = p.status === "changes_requested" ? "back" : late ? "late" : waiting ? "wait" : "ok";
  const history = (
    <ol className="appr-history">
      {a.history.map((h, i) => (
        <li key={i}><b>{h.via === "system" ? "Ralvana" : who(h)}</b> {ACTION[h.action]} <span className="muted mono" style={{ fontSize: 11 }}>{when(h.at)}</span>{h.comment && h.via !== "system" && <q>{h.comment}</q>}</li>
      ))}
    </ol>
  );

  return (
    <section className={`appr appr-${tone}${compact ? " compact" : ""}`} aria-label="Approval">
      <p className="appr-head">
        {p.status === "changes_requested" ? <>Changes requested by <b>{who({ byName: a.decidedByName, via: a.via })}</b></>
          : late ? <><b>On hold.</b> Its time ({when(p.scheduledAt)}) came before anyone approved it, so it wasn&apos;t sent.</>
          : waiting ? <>Waiting for approval{a.requestedByName ? <> · sent by <b>{a.requestedByName}</b></> : null}{a.asap ? " · goes out as soon as it's approved" : null}</>
          : a.state === "approved" ? <>Approved by <b>{who({ byName: a.decidedByName, via: a.via })}</b>{a.decidedAt ? <span className="muted"> · {when(a.decidedAt)}</span> : null}</>
          : null}
      </p>
      {p.status === "changes_requested" && a.comment && <blockquote className="appr-comment">{a.comment}</blockquote>}
      {compact ? (a.history.length > 1 && <details><summary>History ({a.history.length})</summary>{history}</details>) : history}

      {waiting && approver && (
        <div className="stack" style={{ gap: 8 }}>
          <label className="field" style={{ margin: 0 }}>
            <span className="sr-only">Comment</span>
            <textarea rows={compact ? 1 : 3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={sendingBack ? "What should change? (the author sees this)" : "Comment (optional; the author and client see it)"} />
          </label>
          {late && !sendingBack && (
            <div className="row" style={{ gap: 8 }}>
              <input className="input" type="datetime-local" aria-label="New date and time" value={at} min={localInput(new Date())} onChange={(e) => setAt(e.target.value)} style={{ flex: "1 1 200px", width: "auto" }} />
              <button className="btn sm" disabled={!!busy} onClick={() => approve(true)}>Approve for this time</button>
            </div>
          )}
          <div className="row" style={{ gap: 8 }}>
            {sendingBack ? (
              <>
                <button className="btn sm danger" disabled={!!busy || !comment.trim()} onClick={sendBack}>{busy === "back" ? "Sending…" : "Send back to author"}</button>
                <button className="btn sm" onClick={() => setSendingBack(false)}>Keep it</button>
              </>
            ) : (
              <>
                <button className="btn sm primary" disabled={!!busy} onClick={() => approve()}>{busy === "approve" ? "Approving…" : late || a.asap ? "Approve and post now" : "Approve"}</button>
                {p.status === "pending_approval" && <button className="btn sm" onClick={() => setSendingBack(true)}>Request changes</button>}
                <button className="btn sm" disabled={!!busy || !comment.trim()} onClick={addComment} title="Add a comment without deciding">{busy === "comment" ? "Sending…" : "Comment only"}</button>
              </>
            )}
          </div>
        </div>
      )}

      {p.status === "pending_approval" && author && !approver && (
        <div className="row" style={{ gap: 8 }}>
          <input className="input" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder="Reply or add a note (approvers and the client see it)" aria-label="Comment" style={{ flex: "1 1 200px", width: "auto" }} />
          <button className="btn sm" disabled={!!busy || !comment.trim()} onClick={addComment}>{busy === "comment" ? "Sending…" : "Comment"}</button>
        </div>
      )}

      {p.status === "changes_requested" && author && (
        <div className="stack" style={{ gap: 8 }}>
          <small className="muted">Change the post{compact ? <> in the <Link className="link" href={`/dashboard/calendar?view=day&date=${dayKey(new Date(p.scheduledAt))}`}>Calendar</Link></> : " above"}, then send it again.</small>
          <div className="row" style={{ gap: 8 }}>
            <input className="input" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder="Note for the approver (optional)" aria-label="Note for the approver" style={{ flex: "1 1 200px", width: "auto" }} />
            <button className="btn sm primary" disabled={!!busy} onClick={resubmit}>{busy === "submit" ? "Sending…" : "Send for approval again"}</button>
          </div>
        </div>
      )}

      {approvedWaiting && approver && !compact && (
        sendingBack ? (
          <div className="stack" style={{ gap: 8 }}>
            <textarea className="input" rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What should change? (the author sees this)" aria-label="What should change" />
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm danger" disabled={!!busy || !comment.trim()} onClick={sendBack}>{busy === "back" ? "Sending…" : "Take back approval"}</button>
              <button className="btn sm" onClick={() => setSendingBack(false)}>Keep it approved</button>
            </div>
          </div>
        ) : <div><button className="btn sm" onClick={() => setSendingBack(true)}>Take back approval</button></div>
      )}

      {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}
    </section>
  );
}

/** In Compose: this post will wait for approval. Owners and admins may approve it as they post it. */
export function ApprovalNotice({ need, role, approveNow, onApproveNow }: {
  need: { needed: boolean; workspace: boolean; portfolios: string[]; member?: boolean }; role?: string; approveNow: boolean; onApproveNow: (v: boolean) => void;
}) {
  if (!need.needed) return null;
  const why = need.workspace ? "This workspace asks for approval on every post"
    : need.portfolios.length ? `${need.portfolios.join(", ")} ${need.portfolios.length === 1 ? "asks" : "ask"} for approval`
    : "Your posts need approval in this workspace (an owner or admin set this in Settings → Team)";
  const self = role === "owner" || role === "admin";
  return (
    <div className="notice stack" style={{ gap: 8 }}>
      <span>{why}. {approveNow ? "You're approving it yourself, so it goes out as planned." : "It won't go out until an owner, admin or approver approves it; they get an alert now."}</span>
      {self && (
        <label className="switch-row" style={{ fontSize: 14 }}>
          <input type="checkbox" checked={approveNow} onChange={(e) => onApproveNow(e.target.checked)} />
          <span>Approve it myself and skip the review</span>
        </label>
      )}
    </div>
  );
}
