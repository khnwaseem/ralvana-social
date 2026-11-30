"use client";
// Team roles in Settings → Team: what each role can do, and each member's extra settings.
//   - "Posts need approval" (editors): their posts always wait for an owner, admin or approver.
//   - Clients (editors, approvers, viewers): the portfolios they work on. With some picked, they see
//     and change only those clients' accounts and posts. None picked means every account.
import { useState } from "react";
import { Swatch, type Portfolio } from "@/lib/portfolios";
import type { MemberAccess } from "@/lib/types";

export const NO_ACCESS: MemberAccess = { reviewPosts: false, portfolioIds: [] };
export const limitable = (role: string) => role === "editor" || role === "approver" || role === "viewer";

/** "All clients", "Bakery", "Bakery and 2 more", or a warning when every picked portfolio is gone. */
export function clientsLabel(ids: string[], portfolios: Portfolio[] | null) {
  if (!ids.length) return "All clients";
  const names = ids.map((id) => portfolios?.find((p) => p.id === id)?.name).filter(Boolean) as string[];
  if (!names.length) return portfolios ? "No clients left" : `${ids.length} client${ids.length === 1 ? "" : "s"}`;
  return names.length === 1 ? names[0] : `${names[0]} and ${names.length - 1} more`;
}

/**
 * The settings for one member, invite or new person. onChange gets only what changed. Shows
 * nothing for owners and admins, who always see everything.
 */
export function AccessControls({ role, access, portfolios, onChange, who, disabled }: {
  role: string; access: MemberAccess; portfolios: Portfolio[] | null; who: string; disabled?: boolean;
  onChange: (patch: Partial<MemberAccess>) => void;
}) {
  const [open, setOpen] = useState(false);
  if (!limitable(role)) return null;
  const picked = new Set(access.portfolioIds);
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id); else next.add(id);
    onChange({ portfolioIds: [...next] });
  };
  const limited = access.portfolioIds.length > 0;
  return (
    <div className="team-access">
      {role === "editor" && (
        <label className="chip-check">
          <input type="checkbox" disabled={disabled} checked={access.reviewPosts} onChange={(e) => onChange({ reviewPosts: e.target.checked })} />
          <span>Posts need approval</span>
        </label>
      )}
      <button type="button" className={`chip-btn${limited ? " on" : ""}`} aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)}
        aria-label={`Clients ${who} works on: ${clientsLabel(access.portfolioIds, portfolios)}`}>
        <span className="muted">Clients:</span> {clientsLabel(access.portfolioIds, portfolios)} <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="team-clients" role="group" aria-label={`Clients for ${who}`}>
          {!portfolios?.length ? (
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>Group each client&apos;s accounts in <a className="link" href="/dashboard/portfolios">Portfolios</a> first. Then you can limit people to some clients here.</p>
          ) : (
            <>
              <label className="chip-check">
                <input type="radio" name={`all-${who}`} disabled={disabled} checked={!limited} onChange={() => onChange({ portfolioIds: [] })} />
                <span><b>All clients</b> <small className="muted">every account, now and later</small></span>
              </label>
              {portfolios.map((p) => (
                <label key={p.id} className="chip-check">
                  <input type="checkbox" disabled={disabled} checked={picked.has(p.id)} onChange={() => toggle(p.id)} />
                  <span><Swatch color={p.color} /> {p.name} <small className="muted">{p.accountIds.length} account{p.accountIds.length === 1 ? "" : "s"}</small></span>
                </label>
              ))}
              <small className="muted">With clients picked, {who} sees and changes only their accounts, posts, Inbox and numbers. Connecting accounts, Feeds and the Evergreen queue need all clients.</small>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const YES = "✓", NO = "—";
const GUIDE: { role: string; does: string; cells: string[] }[] = [
  { role: "Owner", does: "Everything, including billing. One per workspace.", cells: [YES, YES, YES, YES] },
  { role: "Admin", does: "Everything the owner does, except the owner's own seat.", cells: [YES, YES, YES, YES] },
  { role: "Editor", does: "Writes and schedules posts. Tick \"Posts need approval\" for a junior writer.", cells: [YES, NO, NO, "Spends"] },
  { role: "Approver", does: "Approves posts or sends them back with a comment. Often a manager or the client.", cells: [NO, YES, NO, NO] },
  { role: "Viewer", does: "Looks at the calendar, posts and numbers. Changes nothing.", cells: [NO, NO, NO, NO] },
];

/** The "What each role can do" table, folded away until opened. */
export function RoleGuide({ seatPaid }: { seatPaid: boolean }) {
  return (
    <details className="role-guide">
      <summary>What each role can do</summary>
      <div className="table-wrap">
        <table className="role-table">
          <thead><tr><th>Role</th><th>Write posts</th><th>Approve</th><th>Settings</th><th>Wallet</th></tr></thead>
          <tbody>
            {GUIDE.map((g) => (
              <tr key={g.role}>
                <th scope="row"><b>{g.role}</b><small className="muted">{g.does}</small></th>
                {g.cells.map((c, i) => <td key={i} className={c === NO ? "muted" : ""}>{c === "Spends" ? <small>Spends on posts and AI</small> : c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small className="muted">{seatPaid ? "Owners, admins and editors take a paid seat; approvers and viewers are free. " : ""}Only owners and admins add money to the wallet. Editors, approvers and viewers can be limited to some clients, so a freelancer or a client sees only their own accounts.</small>
    </details>
  );
}
