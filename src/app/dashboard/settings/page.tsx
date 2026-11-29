"use client";
// Workspace settings: account type (Personal / Business; Enterprise via sales), currency,
// spending cap, wallet (Razorpay recharge), team and connected accounts. Owners and admins can change things.
// Everyone picks their own alerts (email and/or in the app) at the bottom.
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CURRENCY_CODES, fromMajor, money, toMajor, type Currency } from "@/lib/money";
import { ConnectedAccounts } from "@/components/ConnectedAccounts";
import { WalletPanel } from "@/components/WalletPanel";
import { ACCOUNT_URL } from "@/lib/site";
import { TYPE_LABEL } from "@/lib/types";
import { useUsage } from "@/lib/useUsage";
import { AlertPrefs } from "@/components/AlertPrefs";
import { setWorkspaceApproval } from "@/lib/social";

type Member = { userId: string; email: string; name: string; role: string; roleLabel: string; seat: boolean };
const ROLES = ["admin", "editor", "approver", "viewer"];

export default function Settings() {
  const { current, refresh } = useAuth();
  const w = current!;
  const manager = w.role === "owner" || w.role === "admin";
  const { usage, reload } = useUsage(w.id);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invite, setInvite] = useState({ email: "", role: "editor" });
  const [cap, setCap] = useState(w.capMinor == null ? "" : String(toMajor(w.capMinor)));
  const [warn, setWarn] = useState(String(w.warnPct ?? 80));

  const loadMembers = useCallback(() => api<{ members: Member[] }>(`/workspaces/${w.id}/members`).then((r) => setMembers(r.members)), [w.id]);
  useEffect(() => { loadMembers().catch(() => {}); }, [loadMembers]);
  useEffect(() => { setCap(w.capMinor == null ? "" : String(toMajor(w.capMinor))); setWarn(String(w.warnPct ?? 80)); }, [w.capMinor, w.warnPct]);

  const run = async (fn: () => Promise<string>) => {
    setMsg(null);
    try { const text = await fn(); setMsg({ ok: true, text }); await Promise.all([refresh(), loadMembers()]); reload(); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  };
  const enterprise = w.accountType === "enterprise";

  return (
    <>
      <div className="page-h"><div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Settings</h1></div></div>
      {msg && <p className={msg.ok ? "notice ok" : "notice"} role="status">{msg.text}</p>}
      {!manager && <p className="notice">You are a {w.role}. Only the owner or an admin can change these settings.</p>}

      <Suspense><ConnectedAccounts /></Suspense>

      <fieldset disabled={!manager} className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 24 }}>
        <section className="card stack">
          <h2>Account type · {TYPE_LABEL[w.accountType]}</h2>
          {enterprise ? (
            <p className="muted">This workspace is on an Enterprise contract. Rates and included usage follow the contract. Like every workspace it is prepaid: usage beyond what the contract includes, and the monthly commitment, are paid from the wallets of the contract&apos;s workspaces. Contact your account manager to change the contract.</p>
          ) : (
            <>
              <div className="seg" role="group" aria-label="Account type">
                {(["personal", "business"] as const).map((t) => (
                  <button key={t} aria-pressed={w.accountType === t} onClick={() => t !== w.accountType && run(async () => {
                    const r = await api<{ ratesFrom: string }>(`/workspaces/${w.id}/account-type`, { method: "PUT", body: { accountType: t } });
                    return `Now ${TYPE_LABEL[t]}. ${TYPE_LABEL[t]} rates start in ${r.ratesFrom}.`;
                  })}>{TYPE_LABEL[t]}</button>
                ))}
              </div>
              <p className="muted" style={{ fontSize: 13 }}>Personal is for individuals and creators. Business adds approvals, client workspaces and tax invoices. Need SSO, your own rates or a contract? <Link className="link" href="/pricing#talk">Talk to sales about Enterprise</Link>.</p>
            </>
          )}
        </section>

        <section className="card stack">
          <h2>Currency · {w.currency}</h2>
          {w.currencyLocked || enterprise ? <p className="muted">Fixed{enterprise ? " by your contract" : " after your first payment"}.</p> : (
            <>
              <div className="seg" role="group" aria-label="Currency">{CURRENCY_CODES.map((c) => <button key={c} aria-pressed={c === w.currency} onClick={() => c !== w.currency && run(async () => { await api(`/workspaces/${w.id}/currency`, { method: "PUT", body: { currency: c } }); return `Currency set to ${c}.`; })}>{c}</button>)}</div>
              <p className="muted" style={{ fontSize: 13 }}>You can change it until your first payment.</p>
            </>
          )}
        </section>

        {!enterprise && (
          <section className="card stack">
            <h2>Spending cap (optional)</h2>
            <p className="muted" style={{ fontSize: 13 }}>Ralvana is prepaid: paid posts come from your wallet, so you never spend more than you add. A cap is an extra monthly limit on top of that. When the month reaches it, new paid posts and AI wait until next month or until you raise it.{usage?.kind === "workspace" ? ` So far this month: ${money(usage.totalMinor, w.currency as Currency)}.` : ""}</p>
            <div className="row" style={{ alignItems: "flex-end" }}>
              <label className="field" style={{ flex: "1 1 180px" }}>Monthly cap ({w.currency})<input inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value)} /></label>
              <label className="field" style={{ flex: "1 1 140px" }}>Warn me at (%)<input inputMode="numeric" value={warn} onChange={(e) => setWarn(e.target.value)} /></label>
              <button className="btn primary" onClick={() => run(async () => { await api(`/workspaces/${w.id}/cap`, { method: "PUT", body: { capMinor: fromMajor(Number(cap) || 0), warnPct: Math.round(Number(warn)) } }); return "Cap saved."; })}>Save cap</button>
            </div>
          </section>
        )}

        <section id="wallet" className="card stack">
          <h2>Wallet</h2>
          <WalletPanel workspaceId={w.id} currency={w.currency as Currency} manager={manager} onPaid={() => { refresh(); reload(); }}
            footer={<p className="muted" style={{ fontSize: 13 }}>You can also recharge any of your workspaces on <a className="link" href={`${ACCOUNT_URL}/account/wallet`}>ralvana.com/account/wallet</a>.</p>} />
        </section>

        <section id="approvals" className="card stack">
          <h2>Approvals · {w.approvalRequired ? "On" : "Off"}</h2>
          <p className="muted" style={{ fontSize: 13 }}>When approvals are on, posts wait until an owner, admin or approver approves them, and nothing is published or charged before that. Approvers get an email and an alert in the app. If a post&apos;s time comes before anyone approves it, it&apos;s held, never sent unapproved. For one client only, turn it on for their portfolio in <Link className="link" href="/dashboard/portfolios">Portfolios</Link>, where you can also share a review link with the client.</p>
          {w.accountType === "personal" ? (
            <p className="notice">Approvals come with the Business account type. Switch to Business above to turn them on.</p>
          ) : (
            <label className="switch-row">
              <input type="checkbox" checked={!!w.approvalRequired} onChange={(e) => { const on = e.target.checked; run(async () => { await setWorkspaceApproval(w.id, on); return on ? "Approvals are on. New posts wait for approval." : "Approvals are off for the workspace. Posts already waiting still need a decision."; }); }} />
              <span><b>Every post needs approval</b><br /><small className="muted">Owners and admins can still approve their own posts as they make them.</small></span>
            </label>
          )}
        </section>

        <section id="team" className="card stack">
          <h2>Team · {members.filter((m) => m.seat).length} paid seats</h2>
          {members.map((m) => (
            <div key={m.userId} className="row between">
              <span>{m.name} <span className="muted">{m.email}</span></span>
              <span className="row" style={{ gap: 8 }}>
                {m.role === "owner" ? <span className="badge dark">Owner</span> : (
                  <>
                    <select className="input" style={{ width: "auto", minHeight: 36 }} aria-label={`Role for ${m.name}`} value={m.role} onChange={(e) => run(async () => { await api(`/workspaces/${w.id}/members/${m.userId}`, { method: "PATCH", body: { role: e.target.value } }); return "Role changed."; })}>
                      {ROLES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
                    </select>
                    <button className="btn sm" onClick={() => run(async () => { await api(`/workspaces/${w.id}/members/${m.userId}`, { method: "DELETE" }); return `${m.name} removed.`; })}>Remove</button>
                  </>
                )}
              </span>
            </div>
          ))}
          <form className="row" onSubmit={(e) => { e.preventDefault(); run(async () => { await api(`/workspaces/${w.id}/members`, { body: invite }); setInvite({ ...invite, email: "" }); return "Added to the team."; }); }}>
            <input className="input" style={{ flex: "2 1 220px", width: "auto" }} type="email" required placeholder="Their Ralvana account email" aria-label="Email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
            <select className="input" style={{ width: "auto" }} aria-label="Role" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}</select>
            <button className="btn">Add</button>
          </form>
          <p className="muted" style={{ fontSize: 13 }}>Owners, admins and editors take a paid seat. Approvers and viewers are free. Editors write and schedule posts; approvers approve them or send them back; viewers look around.</p>
        </section>
      </fieldset>

      <AlertPrefs />
    </>
  );
}
