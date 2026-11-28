"use client";
// Settings → Connected social accounts. Facebook Pages and the Instagram professional accounts
// linked to them connect in one Facebook login. Other networks follow.
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { NETWORK_LABEL, canPost, connectFacebookUrl, useAccounts } from "@/lib/social";

const LATER = ["LinkedIn", "X", "YouTube", "TikTok", "Pinterest", "Threads"];

function Result() {
  const p = useSearchParams();
  const c = p.get("connect");
  if (c === "ok") {
    const pages = Number(p.get("pages") ?? 0), ig = Number(p.get("instagram") ?? 0);
    return <p className="notice ok" role="status">Connected {pages} Facebook Page{pages === 1 ? "" : "s"}{ig ? ` and ${ig} Instagram account${ig === 1 ? "" : "s"}` : ""}.{!ig && " To post to Instagram, link a Business or Creator account to your Page and connect again."}</p>;
  }
  if (c === "cancelled") return <p className="notice" role="status">Facebook connection cancelled. Nothing was changed.</p>;
  if (c === "error") return <p className="notice" role="alert">Couldn&apos;t connect: {p.get("reason") ?? "please try again."}</p>;
  return null;
}

export function ConnectedAccounts() {
  const { current, user } = useAuth();
  const w = current!;
  const allowed = canPost(w.role);
  const verified = !!user?.emailVerified;
  const { accounts, error, reload } = useAccounts(w.id);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  const disconnect = async (id: string, name: string) => {
    if (!window.confirm(`Disconnect ${name}? Scheduled posts to it won't go out.`)) return;
    setBusy(id); setMsg("");
    try { await api(`/social/${w.id}/accounts/${encodeURIComponent(id)}`, { method: "DELETE" }); setMsg(`${name} disconnected, and its access was deleted.`); await reload(); }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(""); }
  };

  return (
    <section id="accounts" className="card stack">
      <h2>Connected social accounts</h2>
      <Result />
      {msg && <p className="notice ok" role="status">{msg}</p>}
      {error && <p className="error">{error}</p>}
      <p className="muted" style={{ fontSize: 13 }}>You sign in on Facebook&apos;s own page and choose which Pages to share. Instagram Business and Creator accounts linked to those Pages connect too. Ralvana never sees your passwords.</p>

      {accounts && accounts.length > 0 && (
        <ul className="acct-list">
          {accounts.map((a) => (
            <li key={a.id}>
              <Avatar src={a.pictureUrl} name={a.name} />
              <span className="stack" style={{ gap: 0, minWidth: 0 }}>
                <b>{a.network === "instagram" && a.username ? `@${a.username}` : a.name}</b>
                <span className="muted" style={{ fontSize: 13 }}>{NETWORK_LABEL[a.network]}{a.network === "facebook" ? " Page" : ""} · connected by {a.connectedByName}</span>
                {a.status === "needs_reconnect" && <span className="error" style={{ fontSize: 13 }}>Needs reconnecting. {a.lastError}</span>}
              </span>
              <span className="row" style={{ gap: 8, marginLeft: "auto" }}>
                {a.status === "needs_reconnect" && allowed && verified && <a className="btn sm primary" href={connectFacebookUrl(w.id)}>Reconnect</a>}
                {allowed && <button className="btn sm" disabled={busy === a.id} onClick={() => disconnect(a.id, a.name)}>Disconnect</button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {accounts && !accounts.length && <p className="muted">No accounts connected yet.</p>}

      {allowed && !verified ? (
        <div className="stack" style={{ gap: 8, alignItems: "flex-start" }}>
          <button className="btn primary" disabled title="Confirm your email first">Connect Facebook &amp; Instagram</button>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>Confirm your email address to connect accounts. The link is in your inbox; you can resend it from the bar at the top.</p>
        </div>
      ) : allowed ? (
        <div className="row">
          <a className="btn primary" href={connectFacebookUrl(w.id)}>{accounts?.length ? "Connect more Pages" : "Connect Facebook & Instagram"}</a>
          {LATER.map((n) => <button key={n} className="btn" disabled title="Coming soon">{n}</button>)}
        </div>
      ) : <p className="muted" style={{ fontSize: 13 }}>Only owners, admins and editors can connect accounts.</p>}
    </section>
  );
}
