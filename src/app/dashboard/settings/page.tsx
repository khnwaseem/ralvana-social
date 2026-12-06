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
import { InlineMsg } from "@/components/InlineMsg";
import { AccessControls, NO_ACCESS, RoleGuide, clientsLabel, limitable } from "@/components/TeamAccess";
import { usePortfolios } from "@/lib/portfolios";
import type { MemberAccess } from "@/lib/types";
import { ProductSettings } from "@/components/Products";

type Member = { userId: string; email: string; name: string; role: string; roleLabel: string; seat: boolean; access?: MemberAccess };
type Invite = { id: string; email: string; role: string; roleLabel: string; seat: boolean; invitedByName: string; createdAt: string; sentAt: string; expiresAt: string; access?: MemberAccess };
/** Where a message shows: next to the section (and form) that caused it. */
type Where = "type" | "currency" | "cap" | "approvals" | "team" | "invite";
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const label = (r: string) => r[0].toUpperCase() + r.slice(1);
const ROLES = ["admin", "editor", "approver", "viewer"];

export default function Settings() {
  const { current, refresh } = useAuth();
  const w = current!;
  const manager = w.role === "owner" || w.role === "admin";
  const { usage, reload } = useUsage(w.id);
  // Seats are free unless the price book gives them a rate.
  const seatPaid = (usage?.lines.find((l) => l.unit === "seat")?.rate ?? 0) > 0;
  const [msg, setMsg] = useState<{ at: Where; ok: boolean; text: string } | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const seatCount = members.filter((m) => m.seat).length;
  const [invites, setInvites] = useState<Invite[]>([]);
  const [invite, setInvite] = useState({ email: "", role: "editor", access: NO_ACCESS });
  const { portfolios } = usePortfolios();
  const [cap, setCap] = useState(w.capMinor == null ? "" : String(toMajor(w.capMinor)));
  const [warn, setWarn] = useState(String(w.warnPct ?? 80));

  const loadMembers = useCallback(() => api<{ members: Member[]; invites?: Invite[] }>(`/workspaces/${w.id}/members`).then((r) => { setMembers(r.members); setInvites(r.invites ?? []); }), [w.id]);
  useEffect(() => { loadMembers().catch(() => {}); }, [loadMembers]);
  useEffect(() => { setCap(w.capMinor == null ? "" : String(toMajor(w.capMinor))); setWarn(String(w.warnPct ?? 80)); }, [w.capMinor, w.warnPct]);

  const run = async (at: Where, fn: () => Promise<string>) => {
    setMsg(null);
    try { const text = await fn(); setMsg({ at, ok: true, text }); await Promise.all([refresh(), loadMembers()]); reload(); } catch (e) { setMsg({ at, ok: false, text: (e as Error).message }); }
  };
  const here = (at: Where) => (msg?.at === at ? msg : null);
  const inviteUrl = (id: string) => `/workspaces/${w.id}/invites/${encodeURIComponent(id)}`;
  const addPerson = () => run("invite", async () => {
    const email = invite.email.trim(), role = invite.role.toLowerCase();
    const access = limitable(role) ? { portfolioIds: invite.access.portfolioIds, ...(role === "editor" ? { reviewPosts: invite.access.reviewPosts } : {}) } : {};
    const r = await api<{ member?: Member; invite?: Invite; sent?: boolean; updated?: boolean }>(`/workspaces/${w.id}/members`, { body: { email, role, ...access } });
    setInvite({ ...invite, email: "" });
    if (r.member) return `${r.member.name} (${r.member.email}) is now on the team as ${role}. We emailed them to say so.`;
    if (r.updated) return `${email} was just invited, so we changed their invite to ${role} without sending another email.`;
    if (r.sent === false) return `No Ralvana account uses ${email} yet. We saved an invite for them, but the email didn't go out. Try Resend below in a minute.`;
    return `No Ralvana account uses ${email} yet, so we emailed them an invite from no-reply@ralvana.com. They join as ${role} once they sign up and confirm their email. They're in the team list above as Invited, pending.`;
  });
  const enterprise = w.accountType === "enterprise";
  /** Saves one member's or invite's "Posts need approval" or clients, and says what changed. */
  const saveAccess = (url: string, who: string, patch: Partial<MemberAccess>) => run("team", async () => {
    await api(url, { method: "PATCH", body: patch });
    if (patch.reviewPosts !== undefined) return patch.reviewPosts ? `${who}'s posts now wait for approval by an owner, admin or approver.` : `${who}'s posts no longer need approval (unless the workspace or a portfolio asks for it).`;
    const ids = patch.portfolioIds ?? [];
    return ids.length ? `${who} now works on ${clientsLabel(ids, portfolios)} only.` : `${who} can see every client again.`;
  });

  return (
    <>
      <div className="page-h"><div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Settings</h1></div></div>
      {!manager && <p className="notice">You are a {w.role}. Only the owner or an admin can change these settings.</p>}

      <ProductSettings />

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
                  <button key={t} aria-pressed={w.accountType === t} onClick={() => t !== w.accountType && run("type", async () => {
                    const r = await api<{ ratesFrom: string }>(`/workspaces/${w.id}/account-type`, { method: "PUT", body: { accountType: t } });
                    return `Now ${TYPE_LABEL[t]}. ${TYPE_LABEL[t]} rates start in ${r.ratesFrom}.`;
                  })}>{TYPE_LABEL[t]}</button>
                ))}
              </div>
              <InlineMsg msg={here("type")} />
              <p className="muted" style={{ fontSize: 13 }}>Personal is for individuals and creators. Business adds approvals, client workspaces and tax invoices. Need SSO, your own rates or a contract? <Link className="link" href="/pricing#talk">Talk to sales about Enterprise</Link>.</p>
            </>
          )}
        </section>

        <section className="card stack">
          <h2>Currency · {w.currency}</h2>
          {w.currencyLocked || enterprise ? <p className="muted">Fixed{enterprise ? " by your contract" : " after your first payment"}.</p> : (
            <>
              <div className="seg" role="group" aria-label="Currency">{CURRENCY_CODES.map((c) => <button key={c} aria-pressed={c === w.currency} onClick={() => c !== w.currency && run("currency", async () => { await api(`/workspaces/${w.id}/currency`, { method: "PUT", body: { currency: c } }); return `Currency set to ${c}.`; })}>{c}</button>)}</div>
              <InlineMsg msg={here("currency")} />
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
              <button className="btn primary" onClick={() => run("cap", async () => { await api(`/workspaces/${w.id}/cap`, { method: "PUT", body: { capMinor: fromMajor(Number(cap) || 0), warnPct: Math.round(Number(warn)) } }); return "Cap saved."; })}>Save cap</button>
            </div>
            <InlineMsg msg={here("cap")} />
          </section>
        )}

        {["owner", "admin", "editor"].includes(w.role ?? "") && <section id="wallet" className="card stack">
          <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
            <h2>Wallet</h2>
            <Link className="btn sm" href="/dashboard/billing">See every charge →</Link>
          </div>
          <WalletPanel workspaceId={w.id} currency={w.currency as Currency} manager={manager} onPaid={() => { refresh(); reload(); }}
            footer={<p className="muted" style={{ fontSize: 13 }}>This is your Ralvana account wallet, shared with Reach and Bio. See what every product used on <a className="link" href={`${ACCOUNT_URL}/account/wallet`}>ralvana.com/account/wallet</a>.</p>} />
        </section>}

        <section id="approvals" className="card stack">
          <h2>Approvals · {w.approvalRequired ? "On" : "Off"}</h2>
          <p className="muted" style={{ fontSize: 13 }}>When approvals are on, posts wait until an owner, admin or approver approves them, and nothing is published or charged before that. Approvers get an email and an alert in the app. If a post&apos;s time comes before anyone approves it, it&apos;s held, never sent unapproved. For one client only, turn it on for their portfolio in <Link className="link" href="/dashboard/portfolios">Portfolios</Link>, where you can also share a review link with the client.</p>
          {w.accountType === "personal" ? (
            <p className="notice">Approvals come with the Business account type. Switch to Business above to turn them on.</p>
          ) : (
            <label className="switch-row">
              <input type="checkbox" checked={!!w.approvalRequired} onChange={(e) => { const on = e.target.checked; run("approvals", async () => { await setWorkspaceApproval(w.id, on); return on ? "Approvals are on. New posts wait for approval." : "Approvals are off for the workspace. Posts already waiting still need a decision."; }); }} />
              <span><b>Every post needs approval</b><br /><small className="muted">Owners and admins can still approve their own posts as they make them.</small></span>
            </label>
          )}
          <InlineMsg msg={here("approvals")} />
        </section>

        <section id="team" className="card stack">
          <h2>Team · {seatCount} {seatPaid ? "paid " : ""}seat{seatCount === 1 ? "" : "s"}</h2>
          <RoleGuide seatPaid={seatPaid} />
          <div className="team-list">
            {members.map((m) => {
              const a = m.access ?? NO_ACCESS;
              return (
                <div key={m.userId} className="team-row">
                  <div className="row between">
                    <span>{m.name} <span className="muted">{m.email}</span></span>
                    <span className="row" style={{ gap: 8 }}>
                      {m.role === "owner" ? <span className="badge dark">Owner</span> : (
                        <>
                          <select className="input" style={{ width: "auto", minHeight: 36 }} aria-label={`Role for ${m.name}`} value={m.role} onChange={(e) => { const role = e.target.value; run("team", async () => { await api(`/workspaces/${w.id}/members/${m.userId}`, { method: "PATCH", body: { role } }); return `${m.name} is now ${role === "admin" || role === "approver" ? "an" : "a"} ${role}.`; }); }}>
                            {ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                          </select>
                          <button className="btn sm" onClick={() => run("team", async () => { await api(`/workspaces/${w.id}/members/${m.userId}`, { method: "DELETE" }); return `${m.name} removed.`; })}>Remove</button>
                        </>
                      )}
                    </span>
                  </div>
                  {manager ? (
                    <AccessControls role={m.role} access={a} portfolios={portfolios} who={m.name} onChange={(patch) => saveAccess(`/workspaces/${w.id}/members/${m.userId}`, m.name, patch)} />
                  ) : limitable(m.role) && (a.reviewPosts || a.portfolioIds.length > 0) && (
                    <span className="team-tags">
                      {a.reviewPosts && <span className="badge amber">Posts need approval</span>}
                      {a.portfolioIds.length > 0 && <span className="badge teal">{clientsLabel(a.portfolioIds, portfolios)}</span>}
                    </span>
                  )}
                </div>
              );
            })}
            {invites.map((i) => (
              <div key={i.id} className="team-row invite-row">
                <div className="row between">
                  <span className="stack" style={{ gap: 2 }}>
                    <span><span className="badge amber">Invited, pending</span> {i.email}</span>
                    <small className="muted">Invite sent {day(i.sentAt)}{i.invitedByName ? ` by ${i.invitedByName}` : ""}. Open until {day(i.expiresAt)}. They join once they sign up and confirm this email.</small>
                  </span>
                  <span className="row" style={{ gap: 8 }}>
                    <select className="input" style={{ width: "auto", minHeight: 36 }} aria-label={`Role for ${i.email}`} value={i.role} onChange={(e) => { const role = e.target.value; run("team", async () => { await api(inviteUrl(i.id), { method: "PATCH", body: { role } }); return `${i.email} will join as ${role === "admin" || role === "approver" ? "an" : "a"} ${role}.`; }); }}>
                      {ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}
                    </select>
                    <button className="btn sm" onClick={() => run("team", async () => { const r = await api<{ sent: boolean }>(`${inviteUrl(i.id)}/resend`, { method: "POST" }); return r.sent ? `Invite sent to ${i.email} again.` : `We couldn't send the email to ${i.email}. Try again in a minute.`; })}>Resend</button>
                    <button className="btn sm" onClick={() => run("team", async () => { await api(inviteUrl(i.id), { method: "DELETE" }); return `Invite for ${i.email} cancelled. The link in their email no longer adds them.`; })}>Cancel invite</button>
                  </span>
                </div>
                <AccessControls role={i.role} access={i.access ?? NO_ACCESS} portfolios={portfolios} who={i.email} onChange={(patch) => saveAccess(inviteUrl(i.id), i.email, patch)} />
              </div>
            ))}
          </div>
          <InlineMsg msg={here("team")} />
          <form className="stack" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); addPerson(); }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Add someone</h3>
            <div className="row">
              <input className="input" style={{ flex: "2 1 220px", width: "auto" }} type="email" required placeholder="name@company.com" aria-label="Email" aria-invalid={msg?.at === "invite" && !msg.ok} value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
              <select className="input" style={{ width: "auto" }} aria-label="Role" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>{ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select>
              <button className="btn primary">Add or invite</button>
            </div>
            <AccessControls role={invite.role} access={invite.access} portfolios={portfolios} who="this person" onChange={(patch) => setInvite({ ...invite, access: { ...invite.access, ...patch } })} />
            <small className="muted">If they already have a Ralvana account they&apos;re added now. If not, we email them an invite to sign up.</small>
            <InlineMsg msg={here("invite")} />
          </form>
          <p className="muted" style={{ fontSize: 13 }}>{seatPaid ? "Owners, admins and editors take a paid seat. Approvers and viewers are free." : "Adding people is free."} Editors write and schedule posts; approvers approve them or send them back; viewers look around. Tick <b>Posts need approval</b> for a junior editor, and pick <b>Clients</b> to keep a freelancer or a client to their own accounts.</p>
        </section>
      </fieldset>

      <AlertPrefs />
    </>
  );
}
