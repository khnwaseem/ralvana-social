"use client";
// Email confirmation. Until a new account opens the link we emailed, it can look around but can't
// connect accounts, upload, post or add people (the API refuses with code "email_unverified").
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

/** Sends a new link. Returns [send, message, busy]. */
function useResend() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { refresh } = useAuth();
  const send = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ sentTo?: string; alreadyVerified?: boolean }>("/auth/verify-email/resend", { body: { product: "social" } });
      if (r.alreadyVerified) { await refresh(); return; }
      setMsg({ ok: true, text: `Sent. Check ${r.sentTo} (and the spam folder).` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? e.message : "Couldn't send the email. Please try again." });
    } finally { setBusy(false); }
  };
  return [send, msg, busy] as const;
}

/** The bar at the top of every dashboard page while the email isn't confirmed. */
export function VerifyBanner() {
  const { user, refresh } = useAuth();
  const [send, msg, busy] = useResend();
  // Coming back from the email tab: check again, so the bar goes away on its own.
  useEffect(() => {
    const on = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [refresh]);
  if (!user || user.emailVerified) return null;
  return (
    <div className="verify-bar" role="status">
      <div className="stack" style={{ gap: 4 }}>
        <b>Confirm your email to start posting</b>
        <span>We sent a link to <b>{user.email}</b>. Open it to connect accounts, compose and publish.</span>
        {msg && <span className={msg.ok ? "" : "error"} style={{ fontSize: 13 }}>{msg.text}</span>}
      </div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn sm primary" onClick={send} disabled={busy}>{busy ? "Sending…" : "Resend email"}</button>
        <button className="btn sm" onClick={() => refresh()}>I&apos;ve confirmed</button>
      </div>
    </div>
  );
}

/** Stands in for a feature that needs a confirmed email. */
export function NeedsVerifiedEmail({ what }: { what: string }) {
  const { user } = useAuth();
  const [send, msg, busy] = useResend();
  return (
    <div className="card stack" style={{ alignItems: "flex-start" }}>
      <h2>Confirm your email first</h2>
      <p className="muted">To {what}, open the link we sent to <b>{user?.email}</b>. It only takes a moment, and it keeps your accounts safe.</p>
      {msg && <p className={msg.ok ? "notice ok" : "error"} style={{ margin: 0 }}>{msg.text}</p>}
      <button className="btn primary" onClick={send} disabled={busy}>{busy ? "Sending…" : "Resend email"}</button>
    </div>
  );
}
