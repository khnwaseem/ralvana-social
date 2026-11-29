"use client";
// One published Threads post, managed from Ralvana: its numbers (views, likes, replies, reposts,
// quotes, shares), its replies (answer the post or a reply, hide or show a reply), and Delete from
// Threads. Reading is open to everyone in the workspace; answering, hiding and deleting need an
// editor seat (canEdit). AI reply suggestions come from the AI tools when they're switched on.
import { useCallback, useEffect, useState } from "react";
import { answerThreads, deleteFromThreads, fmtWhen, hideThreadsReply, textLength, threadsInsights, threadsReplies, TEXT_LIMIT, type Post, type ThreadsInsights, type ThreadsReply } from "@/lib/social";

const NUMBERS: [keyof ThreadsInsights, string][] = [["views", "Views"], ["likes", "Likes"], ["replies", "Replies"], ["reposts", "Reposts"], ["quotes", "Quotes"], ["shares", "Shares"]];

export function ThreadsManage({ workspaceId, post, accountId, canEdit, onChange }: {
  workspaceId: string; post: Post; accountId: string; canEdit: boolean; onChange: (msg: string) => void;
}) {
  const [numbers, setNumbers] = useState<ThreadsInsights | null>(null);
  const [replies, setReplies] = useState<ThreadsReply[] | null>(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [to, setTo] = useState<ThreadsReply | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    setError("");
    const [n, r] = await Promise.allSettled([threadsInsights(workspaceId, post.id, accountId), threadsReplies(workspaceId, post.id, accountId)]);
    if (n.status === "fulfilled") setNumbers(n.value);
    if (r.status === "fulfilled") setReplies(r.value); else setReplies([]);
    const failed = [n, r].find((x) => x.status === "rejected") as PromiseRejectedResult | undefined;
    if (failed) setError((failed.reason as Error).message);
  }, [workspaceId, post.id, accountId]);
  useEffect(() => { load(); }, [load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("send"); setError("");
    try { await answerThreads(workspaceId, post.id, accountId, text.trim(), to?.id); setText(""); setTo(null); await load(); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  };
  const hide = async (r: ThreadsReply) => {
    setBusy(r.id); setError("");
    try { await hideThreadsReply(workspaceId, post.id, accountId, r.id, !r.hidden); setReplies((list) => (list ?? []).map((x) => (x.id === r.id ? { ...x, hidden: !r.hidden } : x))); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  };
  const remove = async () => {
    if (!window.confirm("Delete this post from Threads? It's removed from Threads for good, with its replies. It stays in Ralvana as a record.")) return;
    setBusy("delete"); setError("");
    try { await deleteFromThreads(workspaceId, post.id, accountId); onChange("Deleted from Threads."); }
    catch (err) { setError((err as Error).message); setBusy(""); }
  };
  const over = textLength(text, "threads") > TEXT_LIMIT.threads;
  const root = post.targets.find((t) => t.accountId === accountId)?.externalId ?? "";
  const topLevel = (r: ThreadsReply) => !r.repliedTo || r.repliedTo === root;

  return (
    <div className="card stack" style={{ gap: 10, padding: 12, marginTop: 6 }}>
      {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
      <div className="row" style={{ gap: 14, fontSize: 13 }}>
        {numbers ? NUMBERS.map(([k, label]) => <span key={k}><b className="mono">{numbers[k].toLocaleString()}</b> <span className="muted">{label}</span></span>) : <span className="muted">Loading numbers…</span>}
        <button type="button" className="btn sm" onClick={load}>Refresh</button>
      </div>
      <b style={{ fontSize: 14 }}>Replies{replies ? ` (${replies.length})` : ""}</b>
      {!replies ? <p className="muted" style={{ margin: 0 }}>Loading replies…</p>
        : !replies.length ? <p className="muted" style={{ margin: 0 }}>No replies yet.</p>
        : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {replies.map((r) => (
              <li key={r.id} className="stack" style={{ gap: 2, paddingLeft: topLevel(r) ? 0 : 18, opacity: r.hidden ? 0.6 : 1 }}>
                <span style={{ fontSize: 13 }}><b>@{r.username}</b>{r.mine ? <span className="muted"> · you</span> : null}{r.at ? <span className="muted"> · {fmtWhen(r.at)}</span> : null}{r.hidden ? <span className="badge" style={{ marginLeft: 6 }}>Hidden</span> : null}</span>
                <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.text}</span>
                {canEdit && (
                  <span className="row" style={{ gap: 6 }}>
                    <button type="button" className="btn sm" onClick={() => setTo(r)}>Reply</button>
                    {!r.mine && topLevel(r) && <button type="button" className="btn sm" disabled={busy === r.id} onClick={() => hide(r)}>{r.hidden ? "Show" : "Hide"}</button>}
                    {r.url && <a className="link" style={{ fontSize: 13 }} href={r.url} target="_blank" rel="noopener noreferrer">Open ↗</a>}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      {canEdit && (
        <form className="stack" style={{ gap: 6 }} onSubmit={send}>
          <label className="field" style={{ margin: 0 }}>{to ? <>Reply to @{to.username} <button type="button" className="btn sm" onClick={() => setTo(null)}>Reply to the post instead</button></> : "Reply to the post"}
            <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" />
            <small className={over ? "error" : undefined}>{textLength(text, "threads")} / {TEXT_LIMIT.threads}{over ? ". Too long for Threads." : ""}</small>
          </label>
          <div className="row between">
            <button className="btn sm primary" disabled={!text.trim() || over || busy === "send"}>{busy === "send" ? "Sending…" : "Send reply"}</button>
            <button type="button" className="btn sm" disabled={busy === "delete"} onClick={remove}>{busy === "delete" ? "Deleting…" : "Delete from Threads"}</button>
          </div>
          <small className="muted">Hiding works on replies directly under the post (Threads&apos; rule). Hidden replies stay visible to the person who wrote them.</small>
        </form>
      )}
    </div>
  );
}
