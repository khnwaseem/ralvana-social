"use client";
// Refer & earn: the workspace's invite link, share buttons, the rewards, and every friend who signed
// up with it and where they stand. A friend's first recharge of at least the minimum pays both
// wallets (bonus credit, not refundable). The amounts are set in the admin panel (Pricing).
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, type Currency } from "@/lib/money";
import { PlatformLogo } from "@/components/PlatformLogo";

type Row = { id: string; name: string; email: string; status: string; statusText: string; signedUpAt: string; expiresAt: string; rewardedAt: string | null; rewardMinor: number; rewardCurrency: Currency };
type Data = {
  on: boolean; eligible: boolean; code: string; link: string; currency: Currency;
  terms: { referrerMinor: number; friendMinor: number; minRechargeMinor: number; windowDays: number; maxRewards: number };
  stats: { invited: number; waiting: number; rewarded: number; earnedMinor: number; left: number };
  referrals: Row[];
  joinedWith?: { from: string; status: string; statusText: string; rewardMinor: number; minRechargeMinor: number; expiresAt: string };
};
const BADGE: Record<string, string> = { signed_up: "blue", review: "amber", rewarded: "teal", blocked: "dark", rejected: "dark", expired: "" };
const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function WhatsAppIcon() {
  return <span aria-hidden="true" className="plat-logo" style={{ width: 28, height: 28, background: "#25D366" }}><svg viewBox="0 0 24 24" width="15" height="15" fill="#fff"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 0 1-4.79-1.31l-.34-.2-3.56.93.95-3.47-.22-.36a9.4 9.4 0 0 1-1.44-5.01c0-5.2 4.23-9.43 9.43-9.43a9.37 9.37 0 0 1 9.42 9.43c0 5.2-4.23 9.43-9.43 9.43zm8.02-17.45A11.27 11.27 0 0 0 12.05.75C5.8.75.72 5.83.72 12.08c0 2 .52 3.95 1.52 5.66L.62 23.25l5.64-1.48a11.3 11.3 0 0 0 5.79 1.47h.01c6.25 0 11.33-5.08 11.33-11.33 0-3.03-1.18-5.87-3.32-8.01z" /></svg></span>;
}
function MailIcon() {
  return <span aria-hidden="true" className="plat-logo" style={{ width: 28, height: 28, background: "var(--midnight)" }}><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round"><path d="M3 5h18v14H3zM3 6l9 7 9-7" /></svg></span>;
}

export default function ReferralsPage() {
  const { current } = useAuth();
  const w = current!;
  const manager = w.role === "owner" || w.role === "admin";
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!manager) return;
    setD(null);
    api<Data>(`/workspaces/${w.id}/referrals`).then(setD).catch((e) => setError((e as Error).message));
  }, [w.id, manager]);

  const head = (
    <div className="page-h">
      <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Refer &amp; earn</h1></div>
    </div>
  );
  if (!manager) return <>{head}<p className="notice">Only the workspace owner or an admin can share the invite link, because rewards go to the workspace wallet.</p></>;
  if (error) return <>{head}<p className="error" role="alert">{error}</p></>;
  if (!d) return <>{head}<p className="muted">Loading…</p></>;

  const cur = d.currency, t = d.terms;
  const message = `I plan and post my social media with Ralvana Social. Sign up with my link and get ${money(t.friendMinor, cur)} free credit after your first recharge of ${money(t.minRechargeMinor, cur)}:`;
  const enc = encodeURIComponent;
  const shares = [
    { key: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${enc(`${message} ${d.link}`)}`, icon: <WhatsAppIcon /> },
    { key: "x", label: "X", href: `https://x.com/intent/post?text=${enc(message)}&url=${enc(d.link)}`, icon: <PlatformLogo id="x" size={28} /> },
    { key: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(d.link)}`, icon: <PlatformLogo id="linkedin" size={28} /> },
    { key: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(d.link)}`, icon: <PlatformLogo id="facebook" size={28} /> },
    { key: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${enc(d.link)}&text=${enc(message)}`, icon: <PlatformLogo id="telegram" size={28} /> },
    { key: "email", label: "Email", href: `mailto:?subject=${enc("Try Ralvana Social")}&body=${enc(`${message}\n\n${d.link}`)}`, icon: <MailIcon /> },
  ];
  const copy = async () => { try { await navigator.clipboard.writeText(d.link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* no clipboard */ } };
  const nativeShare = async () => { try { await navigator.share({ title: "Ralvana Social", text: message, url: d.link }); } catch { /* closed */ } };
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <>
      {head}
      {d.joinedWith && (
        <p className={d.joinedWith.status === "rewarded" ? "notice ok" : "notice"} role="status">
          {d.joinedWith.status === "rewarded"
            ? <>You joined with {d.joinedWith.from}&apos;s invite, and your <b>{money(d.joinedWith.rewardMinor, cur)}</b> welcome bonus is in your wallet.</>
            : d.joinedWith.status === "signed_up"
              ? <>You joined with {d.joinedWith.from}&apos;s invite. Recharge <b>{money(d.joinedWith.minRechargeMinor, cur)}</b> or more by {fmt(d.joinedWith.expiresAt)} and get <b>{money(d.joinedWith.rewardMinor, cur)}</b> bonus credit. <Link className="link" href="/dashboard/settings#wallet">Recharge now</Link></>
              : <>You joined with {d.joinedWith.from}&apos;s invite. Welcome bonus: {d.joinedWith.statusText.toLowerCase()}.</>}
        </p>
      )}
      {!d.on && <p className="notice">The referral program is paused for now. Friends who already signed up with your link still count when they recharge.</p>}
      {!d.eligible && <p className="notice">Enterprise workspaces aren&apos;t part of the referral program. Your account manager can help with introductions.</p>}

      {d.eligible && (
        <section className="ref-hero card">
          <div className="ref-offer">
            <span className="kicker">Give {money(t.friendMinor, cur)}, get {money(t.referrerMinor, cur)}</span>
            <h2>Invite a friend to Ralvana Social</h2>
            <ol className="ref-steps">
              <li><b>Share your link.</b> Your friend signs up with it on ralvana.com.</li>
              <li><b>They recharge {money(t.minRechargeMinor, cur)} or more</b> within {t.windowDays} days of signing up.</li>
              <li><b>You both get bonus credit:</b> {money(t.referrerMinor, cur)} in your wallet, {money(t.friendMinor, cur)} in theirs.</li>
            </ol>
          </div>
          <div className="ref-share stack">
            <label className="field" htmlFor="ref-link">Your invite link</label>
            <div className="ref-link">
              <input id="ref-link" className="input mono" readOnly value={d.link} onFocus={(e) => e.currentTarget.select()} />
              <button type="button" className="btn primary" onClick={copy} aria-live="polite">{copied ? "Copied ✓" : "Copy link"}</button>
            </div>
            <div className="ref-buttons" role="group" aria-label="Share your link">
              {canShare && <button type="button" className="btn sm" onClick={nativeShare}>Share…</button>}
              {shares.map((s) => <a key={s.key} className="btn sm ref-net" href={s.href} target="_blank" rel="noopener noreferrer">{s.icon}{s.label}</a>)}
            </div>
            <small className="muted">Code <span className="mono">{d.code}</span>. Friends from any country get the bonus in their own currency.</small>
          </div>
        </section>
      )}

      <div className="glance ref-stats">
        <div className="card glance-tile"><span className="label">Signed up</span><span className="value">{d.stats.invited}</span><small className="muted">with your link</small></div>
        <div className="card glance-tile"><span className="label">Waiting</span><span className="value">{d.stats.waiting}</span><small className="muted">for their first recharge</small></div>
        <div className="card glance-tile"><span className="label">Rewarded</span><span className="value">{d.stats.rewarded}</span><small className="muted">{d.stats.left} more can earn you a reward</small></div>
        <div className="card glance-tile"><span className="label">You earned</span><span className="value">{money(d.stats.earnedMinor, cur)}</span><small className="muted">bonus credit</small></div>
      </div>

      <section className="card stack">
        <h2>Friends you invited</h2>
        {!d.referrals.length ? <p className="muted">Nobody has signed up with your link yet. Share it above: friends show up here as soon as they sign up.</p> : (
          <div className="table-box">
            <table className="t">
              <thead><tr><th>Friend</th><th>Signed up</th><th>Status</th><th style={{ textAlign: "right" }}>Your reward</th></tr></thead>
              <tbody>
                {d.referrals.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.name || "Friend"}</b><div className="muted mono" style={{ fontSize: 12.5 }}>{r.email}</div></td>
                    <td>{fmt(r.signedUpAt)}</td>
                    <td>
                      <span className={`badge ${BADGE[r.status] ?? ""}`}>{r.statusText}</span>
                      {r.status === "signed_up" && <div className="muted" style={{ fontSize: 12.5 }}>Until {fmt(r.expiresAt)}</div>}
                    </td>
                    <td className="mono" style={{ textAlign: "right", fontWeight: 700 }}>{r.status === "rewarded" ? (r.rewardMinor ? `+${money(r.rewardMinor, r.rewardCurrency)}` : "Limit reached") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card flat stack ref-rules">
        <h2>The small print</h2>
        <ul>
          <li>Rewards are bonus credit in the wallet. They pay for posts, AI and links like any other credit, but can&apos;t be refunded or cashed out.</li>
          <li>Your friend must be new to Ralvana and sign up with your link. Each new account counts once.</li>
          <li>Inviting yourself or your own team doesn&apos;t count. Some sign-ups are checked by our team before the bonus is paid.</li>
          <li>A workspace can earn up to {t.maxRewards} rewards. Amounts may change; a friend who already signed up gets the amounts in force when they recharge.</li>
          <li>Questions? Write to <a className="link" href="mailto:support@ralvana.com">support@ralvana.com</a> or use Contact us.</li>
        </ul>
      </section>
    </>
  );
}
