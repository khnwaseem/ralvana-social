"use client";
// The portfolio switcher in the sidebar: every account, or one client's portfolio. Calendar, Queue,
// Analytics and Compose follow it.
import Link from "next/link";
import { Swatch, usePortfolios } from "@/lib/portfolios";

export function PortfolioSwitch() {
  const { portfolios, selected, select } = usePortfolios();
  if (!portfolios) return null;
  if (!portfolios.length) return <Link href="/dashboard/portfolios" className="side-hint">+ Group accounts by client</Link>;
  return (
    <label className="side-pf">
      <span className="label" style={{ color: "#C9D1EA" }}>Portfolio</span>
      <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
        {selected && <Swatch color={selected.color} size={14} />}
        <select className="input" aria-label="Portfolio" value={selected?.id ?? ""} onChange={(e) => select(e.target.value)}>
          <option value="">All accounts</option>
          {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.accountIds.length})</option>)}
        </select>
      </span>
    </label>
  );
}

/** On a filtered page: which portfolio is showing, with a way back to every account. */
export function PortfolioNote({ what }: { what: string }) {
  const { selected, select } = usePortfolios();
  if (!selected) return null;
  return (
    <p className="pf-note" role="status">
      <Swatch color={selected.color} />
      <span>Showing <b>{selected.name}</b> only: {what} for its {selected.accountIds.length} account{selected.accountIds.length === 1 ? "" : "s"}.</span>
      <button type="button" className="btn sm" onClick={() => select("")}>Show all accounts</button>
    </p>
  );
}
