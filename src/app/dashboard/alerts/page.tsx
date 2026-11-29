"use client";
// Alerts: what happened to your posts and accounts. Failed posts show each account's reason, how to
// fix it, and Retry. Which alerts come here or by email is chosen in Settings.
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { ago, markRead, retryPost, useAlerts, type Alert } from "@/lib/notifications";
import { NETWORK_LABEL, canPost } from "@/lib/social";

const KIND_BADGE: Record<string, [string, string]> = {
  post_failed: ["amber", "Not published"],
  post_published: ["teal", "Published"],
  account_disconnected: ["amber", "Reconnect"],
  account_expiring: ["blue", "Expiring soon"],
  usage_cap_reached: ["amber", "Spending cap"],
  wallet_empty: ["amber", "Add money"],
  invoice_ready: ["", "Invoice"],
};

export default function AlertsPage() {
  const { current } = useAuth();
  const w = current!;
  const { alerts, unread, error, reload } = useAlerts(w.id);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  // Opening the page marks what's on it as seen, a moment later so the unread dots show first.
  useEffect(() => {
    if (!unread) return;
    const t = window.setTimeout(() => { markRead(undefined, w.id).catch(() => {}); }, 4000);
    return () => window.clearTimeout(t);
  }, [unread, w.id]);

  const retry = async (a: Alert) => {
    setBusy(a.id); setMsg(null);
    try {
      const r = await retryPost(w.id, a.postId);
      setMsg({ ok: true, text: r.post.status === "published" ? "Sent again, and it went out." : r.post.status === "scheduled" ? "Sending again. It goes out within a minute." : "Tried again, but it didn't go out. The new reason is below." });
      await markRead([a.id], w.id).catch(() => {});
      reload();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy("");
  };

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Alerts</h1></div>
        <div className="row" style={{ gap: 8 }}>
          {unread > 0 && <button className="btn sm" onClick={() => markRead(undefined, w.id)}>Mark all read</button>}
          <Link className="btn sm" href="/dashboard/settings#alerts">Choose alerts</Link>
        </div>
      </div>
      {msg && <p className={msg.ok ? "notice ok" : "notice"} role="status">{msg.text}</p>}
      {error && <p className="error" role="alert">Couldn&apos;t load alerts. {error}</p>}
      <section className="card">
        {!alerts ? <p className="muted">Loading…</p> : !alerts.length ? (
          <div className="stack" style={{ gap: 8 }}>
            <p><b>No alerts yet.</b></p>
            <p className="muted">When a post fails, an account needs reconnecting or the spending cap is reached, it shows up here, and by email if you want. <Link className="link" href="/dashboard/settings#alerts">Choose your alerts</Link>.</p>
          </div>
        ) : (
          <ul className="alerts">
            {alerts.map((a) => {
              const [tone, tag] = KIND_BADGE[a.kind] ?? ["", "Alert"];
              return (
                <li key={a.id} className={a.read ? "" : "unread"}>
                  <div className="row between" style={{ gap: 8 }}>
                    <span className="row" style={{ gap: 8 }}>
                      {!a.read && <span className="dot" aria-label="Unread" />}
                      <span className={`badge ${tone}`}>{tag}</span>
                      <span className="mono muted" style={{ fontSize: 12 }}>{ago(a.createdAt)}</span>
                    </span>
                  </div>
                  <p className="alert-title">{a.title}</p>
                  {a.body && <p className="muted alert-body">{a.kind.startsWith("post_") ? <i>&ldquo;{a.body}&rdquo;</i> : a.body}</p>}
                  {a.kind === "post_failed" && a.items.length > 0 && (
                    <dl className="why">
                      {a.items.map((it, i) => (
                        <div key={i}>
                          <dt>{it.account} · {NETWORK_LABEL[it.network] ?? it.network}</dt>
                          <dd><span className="label">What happened</span> {it.reason}</dd>
                          <dd><span className="label">How to fix it</span> {it.fix}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {a.kind === "post_published" && a.items.some((it) => it.url) && (
                    <p style={{ fontSize: 14 }}>{a.items.filter((it) => it.url).map((it, i) => <span key={i}>{i ? " · " : ""}<a className="link" href={it.url} target="_blank" rel="noopener noreferrer">{NETWORK_LABEL[it.network] ?? it.network} ↗</a></span>)}</p>
                  )}
                  <div className="row" style={{ gap: 8 }}>
                    {a.kind === "post_failed" && a.postId && canPost(w.role) && <button className="btn sm primary" disabled={busy === a.id} onClick={() => retry(a)}>{busy === a.id ? "Retrying…" : "Retry"}</button>}
                    {a.link && <Link className="btn sm" href={a.link}>{a.link.includes("settings") ? "Open Settings" : "Open Queue"}</Link>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
