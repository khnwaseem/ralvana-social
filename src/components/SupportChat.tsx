"use client";
// Contact us: the signed-in customer's support conversations with the Ralvana team. Start one with a
// subject and a message, read the team's answers (also sent by email) and write back. Writing in a
// closed conversation opens it again. ?c=<id> opens one conversation. Up to 3 small images (JPG, PNG
// or WebP, 2 MB) per message: bigger photos are shrunk in the browser first. Only this customer and
// the Ralvana team can open them.
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { API_BASE, api } from "@/lib/api";

type Att = { id: string; type: string; bytes: number };
type Msg = { id: string; from: "customer" | "team"; name: string; body: string; at: string; attachments?: Att[] };
type Row = { id: string; ref: string; subject: string; status: "open" | "closed"; updatedAt: string; createdAt: string; lastFrom: "customer" | "team"; preview: string; unread: boolean; workspaceName: string };
type Conversation = Row & { messages: Msg[]; full: boolean };
// A blocked account (admin → Blocked accounts) can send a few messages in total; the API says how many are left.
type Blocked = { limit: number; used: number; left: number };
type WithBlock<T> = T & { blocked?: Blocked };

export const SUPPORT_EVENT = "support-changed";
const changed = () => window.dispatchEvent(new Event(SUPPORT_EVENT));
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

const MAX_IMAGES = 3;
const MAX_BYTES = 2 * 1024 * 1024;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Shrinks a photo that is too big (or in another format) to a JPEG under 2 MB. */
export async function prepareImage(file: File): Promise<Blob> {
  if (OK_TYPES.includes(file.type) && file.size <= MAX_BYTES) return file;
  if (!file.type.startsWith("image/")) throw new Error("Attach an image (JPG, PNG or WebP).");
  const bmp = await createImageBitmap(file).catch(() => { throw new Error("This image can't be read here. Try a JPG or PNG screenshot."); });
  for (const max of [2000, 1600, 1200, 900]) {
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("This image is too big. Try a smaller screenshot.");
}

/** Uploads one image; returns its id for the message. */
export async function uploadImage(path: string, blob: Blob): Promise<string> {
  const res = await fetch(`${API_BASE}${path}`, { method: "POST", credentials: "include", headers: { "Content-Type": blob.type || "image/jpeg" }, body: blob });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(res.status === 413 ? "Images can be up to 2 MB." : data.error ?? `Upload failed (${res.status})`);
  return data.attachment.id as string;
}

type Pending = { key: string; url: string; id?: string; error?: string };

/** The "Attach image" button and the thumbnails waiting to be sent. */
export function useAttachments(uploadPath: string) {
  const [items, setItems] = useState<Pending[]>([]);
  const busy = items.some((i) => !i.id && !i.error);
  const add = async (files: FileList | null) => {
    if (!files) return;
    const room = MAX_IMAGES - items.length;
    for (const file of Array.from(files).slice(0, Math.max(0, room))) {
      const key = Math.random().toString(36).slice(2);
      const url = URL.createObjectURL(file);
      setItems((x) => [...x, { key, url }]);
      try {
        const id = await uploadImage(uploadPath, await prepareImage(file));
        setItems((x) => x.map((i) => (i.key === key ? { ...i, id } : i)));
      } catch (e) { setItems((x) => x.map((i) => (i.key === key ? { ...i, error: (e as Error).message } : i))); }
    }
  };
  const remove = (key: string) => setItems((x) => x.filter((i) => { if (i.key === key) URL.revokeObjectURL(i.url); return i.key !== key; }));
  const clear = () => setItems((x) => { x.forEach((i) => URL.revokeObjectURL(i.url)); return []; });
  const ids = items.filter((i) => i.id).map((i) => i.id!);
  return { items, busy, add, remove, clear, ids, full: items.length >= MAX_IMAGES };
}

export function AttachBar({ a }: { a: ReturnType<typeof useAttachments> }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="attach-bar">
      {a.items.map((i) => (
        <span key={i.key} className={`attach-chip${i.error ? " bad" : ""}`} title={i.error ?? ""}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={i.url} alt="" />
          {!i.id && !i.error && <span className="attach-wait">…</span>}
          {i.error && <span className="attach-err">{i.error}</span>}
          <button type="button" aria-label="Remove image" onClick={() => a.remove(i.key)}>×</button>
        </span>
      ))}
      {!a.full && (
        <button type="button" className="btn sm" onClick={() => input.current?.click()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" /><circle cx="9" cy="10" r="2" /><path d="m21 17-5-5-9 8" /></svg>
          Attach image
        </button>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/*" multiple hidden onChange={(e) => { a.add(e.target.files); e.target.value = ""; }} />
      <span className="muted" style={{ fontSize: 12 }}>Up to 3 · JPG, PNG or WebP · 2 MB</span>
    </div>
  );
}

/** Thumbnails in a sent message; each opens full size in a new tab. */
export function MessageImages({ base, list }: { base: string; list?: Att[] }) {
  if (!list?.length) return null;
  return (
    <div className="msg-images">
      {list.map((x) => (
        <a key={x.id} href={`${API_BASE}${base}/${x.id}`} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${API_BASE}${base}/${x.id}`} alt="Attached image" loading="lazy" />
        </a>
      ))}
    </div>
  );
}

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
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const seen = useCallback((r: { blocked?: Blocked }) => setBlocked(r.blocked ?? null), []);

  const load = useCallback(() => api<WithBlock<{ conversations: Row[] }>>("/support/conversations").then((r) => { setRows(r.conversations); seen(r); if (!r.conversations.length) setNewOpen(true); }).catch((e) => setErr((e as Error).message)), [seen]);
  useEffect(() => { load(); }, [load]);
  const pick = (id: string) => { setNewOpen(false); router.replace(id ? `${path}?c=${id}` : path, { scroll: false }); };

  return (
    <div className="stack" style={{ gap: 18 }}>
      {err && <p className="notice" role="alert">{err}</p>}
      {blocked && (
        <p className="notice" role="status">
          {blocked.left
            ? `While your account is blocked you can send ${blocked.left} more message${blocked.left === 1 ? "" : "s"} (${blocked.limit} in total). Tell us who you are and what you use Ralvana for.`
            : `You've sent the ${blocked.limit} messages allowed while your account is blocked. Our team will read them and answer here and by email.`}
        </p>
      )}
      <div className={`chat-grid${selected || newOpen ? " has-open" : ""}`}>
        <section className="chat-list stack" aria-label="Your conversations" style={{ gap: 10 }}>
          <button className="btn primary" disabled={blocked?.left === 0} onClick={() => { router.replace(path, { scroll: false }); setNewOpen(true); }}>+ New message</button>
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
          {selected ? <Thread key={selected} id={selected} onBack={() => pick("")} onChange={load} onBlocked={seen} canWrite={blocked?.left !== 0} />
            : newOpen && blocked?.left !== 0 ? <NewConversation product={product} workspaceId={workspaceId} canCancel={!!rows?.length} onCancel={() => setNewOpen(false)} onStarted={(c) => { seen(c); load(); pick(c.id); }} />
            : <div className="card flat stack chat-empty"><h2>Pick a conversation</h2><p className="muted">Or start a new message. We answer here and by email.</p></div>}
        </section>
      </div>
    </div>
  );
}

function NewConversation({ product, workspaceId, canCancel, onCancel, onStarted }: { product: "social" | "account"; workspaceId?: string; canCancel: boolean; onCancel: () => void; onStarted: (c: WithBlock<Conversation>) => void }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const att = useAttachments("/support/attachments");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { onStarted(await api<WithBlock<Conversation>>("/support/conversations", { body: { subject, body, product, workspaceId, attachments: att.ids } })); att.clear(); }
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
        <textarea className="input" required={!att.ids.length} maxLength={4000} rows={6} value={body} onChange={(e) => setBody(e.target.value)} placeholder="My 9 AM post to @ashafoods shows Failed…" />
      </label>
      <AttachBar a={att} />
      {err && <p className="notice" role="alert">{err}</p>}
      <div className="row" style={{ gap: 10 }}>
        <button className="btn primary" disabled={busy || att.busy || !subject.trim() || (!body.trim() && !att.ids.length)}>{busy ? "Sending…" : att.busy ? "Uploading…" : "Send message"}</button>
        {canCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function Thread({ id, onBack, onChange, onBlocked, canWrite }: { id: string; onBack: () => void; onChange: () => void; onBlocked: (r: { blocked?: Blocked }) => void; canWrite: boolean }) {
  const [c, setC] = useState<Conversation | null>(null);
  const [err, setErr] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const att = useAttachments("/support/attachments");

  const load = useCallback(() => api<Conversation>(`/support/conversations/${id}`).then((r) => { setC(r); onChange(); changed(); }).catch((e) => setErr((e as Error).message)), [id, onChange]);
  useEffect(() => { load(); }, [load]);
  // Picks up answers while the page is open.
  useEffect(() => { const t = setInterval(load, 60_000); return () => clearInterval(t); }, [load]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [c?.messages.length]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!body.trim() && !att.ids.length) || att.busy) return;
    setBusy(true); setErr("");
    try { const r = await api<WithBlock<Conversation>>(`/support/conversations/${id}/messages`, { body: { body, attachments: att.ids } }); setC(r); onBlocked(r); setBody(""); att.clear(); onChange(); }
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
            {m.body && <div className="chat-body">{m.body}</div>}
            <MessageImages base={`/support/conversations/${c.id}/attachments`} list={m.attachments} />
          </div>
        ))}
        {c.status === "open" && c.lastFrom === "customer" && <p className="muted" style={{ fontSize: 13, alignSelf: "flex-start" }}>We&apos;ll answer here and email you.</p>}
        <div ref={end} />
      </div>
      {err && <p className="notice" role="alert">{err}</p>}
      {!canWrite ? null : c.full ? <p className="notice">This conversation is full. Please start a new message.</p> : (
        <form className="stack" style={{ gap: 10 }} onSubmit={send}>
          <label className="field">{c.status === "closed" ? "Write again to reopen it" : "Your reply"}
            <textarea className="input" rows={3} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(); } }} />
          </label>
          <AttachBar a={att} />
          <div className="row" style={{ gap: 10 }}>
            <button className="btn primary" disabled={busy || att.busy || (!body.trim() && !att.ids.length)}>{busy ? "Sending…" : att.busy ? "Uploading…" : "Send"}</button>
          </div>
        </form>
      )}
    </div>
  );
}
