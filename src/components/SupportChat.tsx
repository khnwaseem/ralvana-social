"use client";
// Contact us: the signed-in customer's support conversations with the Ralvana team. Start one with a
// subject and a message, read the team's answers (also sent by email) and write back. Writing in a
// closed conversation opens it again. ?c=<id> opens one conversation.
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

type Msg = { id: string; from: "customer" | "team"; name: string; body: string; at: string };
type Row = { id: string; ref: string; subject: string; status: "open" | "closed"; updatedAt: string; createdAt: string; lastFrom: "customer" | "team"; preview: string; unread: boolean; workspaceName: string };
type Conversation = Row & { messages: Msg[]; full: boolean };

export const SUPPORT_EVENT = "support-changed";
const changed = () => window.dispatchEvent(new Event(SUPPORT_EVENT));
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

/** Unread answers from the team, for the badge in the menu. */
export function useSupportUnread(enabled: boolean, path: string) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const load = () => api<{ unread: number }>("/support/conversations/unread").then((r) => { if (live) setN(r.unread); }).catch(() => {});
    load();
    const t = setInterval(load, 120_000);
    window.addEventListener(SUPPORT_EVENT, load);
    return () => { live = false; clearInterval(t); window.removeEventListener(SUPPORT_EVENT, load); };
  }, [enabled, path]);
  return n;
}

export function SupportChat({ product, workspaceId }: { product: "social" | "account"; workspaceId?: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const selected = params.get("c") ?? "";
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [newOpen, setNewOpen] = useState(false);

  const load = useCallback(() => api<{ conversations: Row[] }>("/support/conversations").then((r) => { setRows(r.conversations); if (!r.conversations.length) setNewOpen(true); }).catch((e) => setErr((e as Error).message)), []);
  useEffect(() => { load(); }, [load]);
  const pick = (id: string) => { setNewOpen(false); router.replace(id ? `${path}?c=${id}` : path, { scroll: false }); };

  return (
    <div className="stack" style={{ gap: 18 }}>
      {err && <p className="notice" role="alert">{err}</p>}
      <div className={`chat-grid${selected || newOpen ? " has-open" : ""}`}>
        <section className="chat-list stack" aria-label="Your conversations" style={{ gap: 10 }}>
          <button className="btn primary" onClick={() => { router.replace(path, { scroll: false }); setNewOpen(true); }}>+ New message</button>
          {rows === null ? <p className="muted">Loading…</p> : rows.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>No conversations yet.</p> : (
            <ul className="chat-rows">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" className={`chat-row${r.id === selected ? " on" : ""}${r.unread ? " unread" : ""}`} onClick={() => pick(r.id)} aria-current={r.id === selected ? "true" : undefined}>
                    <b className="chat-subject">{r.unread && <span className="dot" style={{ background: "var(--amber)", marginRight: 6 }} aria-label="New answer" />}{r.subject}</b>
                    <span className="muted" style={{ fontSize: 12.5 }}>{r.ref} · {r.status === "open" ? (r.lastFrom === "team" ? "Answered" : "Waiting for us") : "Closed"} · {new Date(r.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                    <span className="chat-preview">{r.lastFrom === "team" ? "Ralvana: " : "You: "}{r.preview}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="chat-thread" aria-label="Conversation">
          {selected ? <Thread key={selected} id={selected} onBack={() => pick("")} onChange={load} />
            : newOpen ? <NewConversation product={product} workspaceId={workspaceId} canCancel={!!rows?.length} onCancel={() => setNewOpen(false)} onStarted={(c) => { load(); pick(c.id); }} />
            : <div className="card flat stack chat-empty"><h2>Pick a conversation</h2><p className="muted">Or start a new message. We answer here and by email.</p></div>}
        </section>
      </div>
    </div>
  );
}

function NewConversation({ product, workspaceId, canCancel, onCancel, onStarted }: { product: "social" | "account"; workspaceId?: string; canCancel: boolean; onCancel: () => void; onStarted: (c: Conversation) => void }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { onStarted(await api<Conversation>("/support/conversations", { body: { subject, body, product, workspaceId } })); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="card stack" style={{ gap: 14 }} onSubmit={submit}>
      <h2>New message</h2>
      <p className="muted" style={{ fontSize: 14 }}>Tell us what happened and, for a post, which account and what time. A person on the Ralvana team answers here and by email.</p>
      <label className="field">Subject
        <input className="input" required maxLength={140} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Instagram post didn't go out" />
      </label>
      <label className="field">Message
        <textarea className="input" required maxLength={4000} rows={6} value={body} onChange={(e) => setBody(e.target.value)} placeholder="My 9 AM post to @ashafoods shows Failed…" />
      </label>
      {err && <p className="notice" role="alert">{err}</p>}
      <div className="row" style={{ gap: 10 }}>
        <button className="btn primary" disabled={busy || !subject.trim() || !body.trim()}>{busy ? "Sending…" : "Send message"}</button>
        {canCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function Thread({ id, onBack, onChange }: { id: string; onBack: () => void; onChange: () => void }) {
  const [c, setC] = useState<Conversation | null>(null);
  const [err, setErr] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(() => api<Conversation>(`/support/conversations/${id}`).then((r) => { setC(r); onChange(); changed(); }).catch((e) => setErr((e as Error).message)), [id, onChange]);
  useEffect(() => { load(); }, [load]);
  // Picks up answers while the page is open.
  useEffect(() => { const t = setInterval(load, 60_000); return () => clearInterval(t); }, [load]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [c?.messages.length]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!body.trim()) return;
    setBusy(true); setErr("");
    try { setC(await api<Conversation>(`/support/conversations/${id}/messages`, { body: { body } })); setBody(""); onChange(); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  if (!c) return <div className="card">{err ? <p className="notice">{err}</p> : <p className="muted">Loading…</p>}</div>;
  return (
    <div className="card stack" style={{ gap: 16 }}>
      <div className="row between" style={{ alignItems: "flex-start", gap: 12 }}>
        <div className="stack" style={{ gap: 4, minWidth: 0, flex: 1 }}>
          <span className="label">{c.ref}{c.workspaceName ? ` · ${c.workspaceName}` : ""}</span>
          <h2 style={{ fontSize: 20 }}>{c.subject}</h2>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className={`badge ${c.status === "open" ? "teal" : ""}`}>{c.status === "open" ? "Open" : "Closed"}</span>
          <button className="btn sm chat-back" onClick={onBack}>Back</button>
        </div>
      </div>
      <div className="chat-msgs" role="log" aria-label="Messages">
        {c.messages.map((m) => (
          <div key={m.id} className={`chat-msg ${m.from}`}>
            <div className="chat-meta">{m.from === "team" ? `${m.name} · Ralvana support` : "You"} · {when(m.at)}</div>
            <div className="chat-body">{m.body}</div>
          </div>
        ))}
        {c.status === "open" && c.lastFrom === "customer" && <p className="muted" style={{ fontSize: 13, alignSelf: "flex-start" }}>We&apos;ll answer here and email you.</p>}
        <div ref={end} />
      </div>
      {err && <p className="notice" role="alert">{err}</p>}
      {c.full ? <p className="notice">This conversation is full. Please start a new message.</p> : (
        <form className="stack" style={{ gap: 10 }} onSubmit={send}>
          <label className="field">{c.status === "closed" ? "Write again to reopen it" : "Your reply"}
            <textarea className="input" rows={3} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }} />
          </label>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn primary" disabled={busy || !body.trim()}>{busy ? "Sending…" : "Send"}</button>
          </div>
        </form>
      )}
    </div>
  );
}
