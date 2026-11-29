"use client";
// Portfolios: group connected accounts by client or brand. Pick one in the sidebar to see only its
// posts and numbers, or in Compose to post to all of its accounts at once. Free, as many as needed.
// Owners and admins can make every post to a portfolio need approval, and share a review link so
// the client can approve or send back that portfolio's posts without a Ralvana account.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AccountPicker } from "@/components/AccountPicker";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/lib/auth";
import { COLOR_LABEL, PORTFOLIO_COLORS, PORTFOLIO_NAME_MAX, Swatch, usePortfolios, type Portfolio, type PortfolioColor } from "@/lib/portfolios";
import { accountKind, accountLabel, canManage, canPost, useAccounts, type SocialAccount } from "@/lib/social";

type Draft = { name: string; color: PortfolioColor; accountIds: string[] };

function PortfolioForm({ accounts, start, submitLabel, onSave, onCancel }: {
  accounts: SocialAccount[]; start: Draft; submitLabel: string; onSave: (d: Draft) => Promise<void>; onCancel?: () => void;
}) {
  const [d, setD] = useState<Draft>(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await onSave({ ...d, name: d.name.trim() }); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <form className="stack" onSubmit={save}>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <label className="field" style={{ margin: 0, flex: "1 1 260px" }}>
          <span className="label">Name</span>
          <input value={d.name} maxLength={PORTFOLIO_NAME_MAX} required placeholder="Client or brand, e.g. Khan Bakes" onChange={(e) => setD({ ...d, name: e.target.value })} />
        </label>
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">Colour</span>
          <div className="seg" role="group" aria-label="Colour" style={{ margin: 0 }}>
            {PORTFOLIO_COLORS.map((c) => (
              <button key={c} type="button" aria-pressed={d.color === c} onClick={() => setD({ ...d, color: c })} title={COLOR_LABEL[c]}>
                <Swatch color={c} size={14} /><span className="sr-only">{COLOR_LABEL[c]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        <span className="label">Accounts in this portfolio</span>
        {accounts.length ? <AccountPicker accounts={accounts} chosen={d.accountIds} onChange={(ids) => setD({ ...d, accountIds: ids })} />
          : <p className="muted">No accounts connected yet. You can make the portfolio now and add accounts after you <Link href="/dashboard/settings#accounts">connect them</Link>.</p>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="btn primary" disabled={busy || !d.name.trim()}>{busy ? "Saving…" : submitLabel}</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

/** Approval for one portfolio: the switch, and the client review link (owners and admins). */
function PortfolioApproval({ p, manager, personal }: { p: Portfolio; manager: boolean; personal: boolean }) {
  const { setApproval, reviewLink } = usePortfolios();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const run = async (what: string, fn: () => Promise<unknown>) => {
    setBusy(what); setError(""); setCopied(false);
    try { await fn(); setConfirmOff(false); } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  };
  const url = p.reviewLink?.url ?? "";
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setError("Couldn't copy. Select the link and copy it."); } };
  if (!manager) {
    if (!p.approvalRequired && !p.reviewLink) return null;
    return <p className="muted" style={{ fontSize: 13, margin: 0 }}>{p.approvalRequired ? "Posts to this portfolio need approval." : ""}{p.reviewLink ? " The client has a review link." : ""}</p>;
  }
  return (
    <div className="stack pf-approval" style={{ gap: 8, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
      <label className="switch-row" style={{ fontSize: 14 }}>
        <input type="checkbox" checked={!!p.approvalRequired} disabled={!!busy || (personal && !p.approvalRequired)} onChange={(e) => { const on = e.target.checked; run("switch", () => setApproval(p.id, on)); }} />
        <span><b>Posts need approval</b><br /><small className="muted">{personal && !p.approvalRequired ? "Comes with Business. Switch in Settings." : "Every post to these accounts waits for an approver or the client."}</small></span>
      </label>
      {p.reviewLink ? (
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">Client review link</span>
          {url && <input className="input mono" readOnly value={url} aria-label={`Review link for ${p.name}`} onFocus={(e) => e.target.select()} style={{ fontSize: 12 }} />}
          <small className="muted">Anyone with this link can see and decide on this portfolio&apos;s posts, without signing in. Made {new Date(p.reviewLink.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}{p.reviewLink.createdByName ? ` by ${p.reviewLink.createdByName}` : ""}.</small>
          {confirmOff ? (
            <div className="row" style={{ gap: 8 }}>
              <span style={{ fontSize: 13 }}>Turn the link off? The client won&apos;t be able to open it.</span>
              <button className="btn sm danger" disabled={!!busy} onClick={() => run("off", () => reviewLink(p.id, false))}>{busy === "off" ? "Turning off…" : "Turn off"}</button>
              <button className="btn sm" onClick={() => setConfirmOff(false)}>Keep it</button>
            </div>
          ) : (
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm primary" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
              <button className="btn sm" disabled={!!busy} onClick={() => run("new", () => reviewLink(p.id, true))} title="The old link stops working">{busy === "new" ? "Making…" : "New link"}</button>
              <button className="btn sm" onClick={() => setConfirmOff(true)}>Turn off</button>
            </div>
          )}
        </div>
      ) : (
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm" disabled={!!busy} onClick={() => run("new", () => reviewLink(p.id, true))}>{busy === "new" ? "Making…" : "Share a review link with the client"}</button>
        </div>
      )}
      {error && <span className="error" role="alert" style={{ fontSize: 13 }}>{error}</span>}
    </div>
  );
}

function PortfolioCard({ p, accounts, editable, manager, personal, active, onOpen }: { p: Portfolio; accounts: SocialAccount[]; editable: boolean; manager: boolean; personal: boolean; active: boolean; onOpen: () => void }) {
  const { update, remove } = usePortfolios();
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const members = accounts.filter((a) => p.accountIds.includes(a.id));
  const needsReconnect = members.filter((a) => a.status !== "active").length;

  if (mode === "edit") {
    return (
      <section className="card pf-card" style={{ gridColumn: "1 / -1" }} aria-label={`Edit ${p.name}`}>
        <h2>Edit portfolio</h2>
        <PortfolioForm accounts={accounts} start={{ name: p.name, color: p.color, accountIds: p.accountIds }} submitLabel="Save changes"
          onSave={async (d) => { await update(p.id, d); setMode("view"); }} onCancel={() => setMode("view")} />
      </section>
    );
  }
  return (
    <section className={`card pf-card${active ? " on" : ""}`} aria-label={p.name}>
      <div className="top">
        <Swatch color={p.color} size={18} />
        <h2 style={{ flex: 1 }}>{p.name}</h2>
        {p.approvalRequired && <span className="badge amber">Needs approval</span>}
        {active && <span className="badge blue">Showing</span>}
      </div>
      <span className="muted" style={{ fontSize: 14 }}>
        {members.length} account{members.length === 1 ? "" : "s"}{needsReconnect ? ` · ${needsReconnect} need${needsReconnect === 1 ? "s" : ""} reconnecting` : ""}
      </span>
      {members.length ? (
        <ul className="pf-faces" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {members.slice(0, 12).map((a) => <li key={a.id} title={`${accountLabel(a)} · ${accountKind(a)}`}><Avatar src={a.pictureUrl} name={a.name} size={32} /></li>)}
          {members.length > 12 && <li className="muted" style={{ alignSelf: "center", fontSize: 13 }}>+{members.length - 12}</li>}
        </ul>
      ) : <p className="muted" style={{ fontSize: 14 }}>No accounts yet.{editable ? " Edit it to add some." : ""}</p>}
      {mode === "view" && <PortfolioApproval p={p} manager={manager} personal={personal} />}
      {mode === "delete" ? (
        <div className="pf-confirm" role="alertdialog" aria-label={`Delete ${p.name}?`}>
          <span>Delete <b>{p.name}</b>? Its accounts stay connected and its posts stay scheduled. Only the group goes.</span>
          {error && <span className="error">{error}</span>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm dark" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await remove(p.id); } catch (e) { setError((e as Error).message); setBusy(false); } }}>{busy ? "Deleting…" : "Delete portfolio"}</button>
            <button className="btn sm" onClick={() => setMode("view")}>Keep it</button>
          </div>
        </div>
      ) : (
        <div className="row" style={{ gap: 8, marginTop: "auto" }}>
          <button className="btn sm primary" onClick={onOpen}>Open calendar</button>
          {editable && <Link className="btn sm" href={`/dashboard/compose?portfolio=${encodeURIComponent(p.id)}`}>Post to all</Link>}
          {editable && <button className="btn sm" onClick={() => setMode("edit")}>Edit</button>}
          {editable && <button className="btn sm" onClick={() => setMode("delete")}>Delete</button>}
        </div>
      )}
    </section>
  );
}

export default function PortfoliosPage() {
  const { current } = useAuth();
  const w = current!;
  const router = useRouter();
  const editable = canPost(w.role);
  const { accounts, error: acctError } = useAccounts(w.id);
  const { portfolios, error, selected, select, create } = usePortfolios();
  const [adding, setAdding] = useState(false);
  const [made, setMade] = useState("");
  const all = useMemo(() => accounts ?? [], [accounts]);
  const grouped = new Set((portfolios ?? []).flatMap((p) => p.accountIds));
  const loose = all.filter((a) => !grouped.has(a.id));
  const nextColor = PORTFOLIO_COLORS[(portfolios?.length ?? 0) % PORTFOLIO_COLORS.length];

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Portfolios</h1></div>
        {editable && !adding && <button className="btn primary" onClick={() => { setAdding(true); setMade(""); }}>New portfolio</button>}
      </div>
      <p className="muted" style={{ maxWidth: "68ch" }}>
        Group accounts by client or brand. Choose a portfolio in the sidebar to see only its calendar, queue and analytics, or in Compose to post to all of its accounts at once.
        An account can be in more than one portfolio. Portfolios are free, and you can make as many as you need.
      </p>
      {(error || acctError) && <p className="error" role="alert">{error || acctError}</p>}
      {made && <p className="notice ok" role="status">{made}</p>}

      {adding && accounts && (
        <section className="card stack" aria-label="New portfolio">
          <h2>New portfolio</h2>
          <PortfolioForm accounts={all} start={{ name: "", color: nextColor, accountIds: [] }} submitLabel="Create portfolio" onCancel={() => setAdding(false)}
            onSave={async (d) => { const p = await create(d); setAdding(false); setMade(`${p.name} is ready with ${p.accountIds.length} account${p.accountIds.length === 1 ? "" : "s"}.`); }} />
        </section>
      )}

      {!portfolios || !accounts ? <p className="muted">Loading…</p> : !portfolios.length ? (
        !adding && (
          <section className="card stack" style={{ alignItems: "flex-start" }}>
            <h2>No portfolios yet</h2>
            <p className="muted">Managing several clients? Make one portfolio for each, such as “Khan Bakes” with its Facebook Page, Instagram and LinkedIn Page, and switch between them in one click.</p>
            {editable ? <button className="btn primary" onClick={() => setAdding(true)}>Make your first portfolio</button> : <p className="muted">Ask a workspace editor or admin to set them up.</p>}
          </section>
        )
      ) : (
        <>
          <div className="pf-list">
            {portfolios.map((p) => (
              <PortfolioCard key={p.id} p={p} accounts={all} editable={editable} manager={canManage(w.role)} personal={w.accountType === "personal"} active={selected?.id === p.id}
                onOpen={() => { select(p.id); router.push("/dashboard/calendar"); }} />
            ))}
          </div>
          {loose.length > 0 && (
            <section className="card flat stack">
              <h2>Not in a portfolio ({loose.length})</h2>
              <p className="muted" style={{ fontSize: 14 }}>{loose.slice(0, 8).map(accountLabel).join(", ")}{loose.length > 8 ? ` and ${loose.length - 8} more` : ""}. They still show under All accounts.</p>
            </section>
          )}
        </>
      )}
    </>
  );
}
