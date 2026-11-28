"use client";
// Choose which Pages, Instagram accounts, LinkedIn profiles/Pages, YouTube channels, Pinterest, TikTok, Bluesky and X accounts a post goes to. Nothing is chosen at first.
// Search and the network filter narrow the list; "Select shown" ticks what's visible.
import { useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { NETWORK_LABEL, accountKind, accountLabel as label, type Network, type SocialAccount } from "@/lib/social";

const ORDER: Network[] = ["facebook", "instagram", "linkedin", "youtube", "pinterest", "tiktok", "bluesky", "x"];

export function AccountPicker({ accounts, chosen, onChange }: { accounts: SocialAccount[]; chosen: string[]; onChange: (ids: string[]) => void }) {
  const [q, setQ] = useState("");
  const [net, setNet] = useState<"all" | Network>("all");
  const counts = useMemo(() => Object.fromEntries(ORDER.map((n) => [n, accounts.filter((a) => a.network === n).length])) as Record<Network, number>, [accounts]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return accounts
      .filter((a) => (net === "all" || a.network === net) && (!s || `${a.name} ${a.username}`.toLowerCase().includes(s)))
      .sort((a, b) => (a.network === b.network ? label(a).localeCompare(label(b)) : ORDER.indexOf(a.network) - ORDER.indexOf(b.network)));
  }, [accounts, q, net]);
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const allShownChosen = shown.length > 0 && shown.every((a) => chosen.includes(a.id));
  const chosenAccounts = accounts.filter((a) => chosen.includes(a.id));

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 8 }}>
        <input className="input" style={{ flex: "1 1 200px", width: "auto", minHeight: 40 }} type="search" placeholder="Search Pages and accounts" aria-label="Search accounts" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="seg" role="group" aria-label="Network">
          <button type="button" aria-pressed={net === "all"} onClick={() => setNet("all")}>All ({accounts.length})</button>
          {ORDER.filter((n) => counts[n] > 0).map((n) => <button key={n} type="button" aria-pressed={net === n} onClick={() => setNet(n)}>{NETWORK_LABEL[n]} ({counts[n]})</button>)}
        </div>
      </div>

      <div className="row between" style={{ fontSize: 13 }}>
        <span className={chosen.length ? "" : "muted"}><b>{chosen.length}</b> selected{chosen.length ? `: ${chosenAccounts.slice(0, 3).map(label).join(", ")}${chosenAccounts.length > 3 ? ` +${chosenAccounts.length - 3} more` : ""}` : ". Pick where to publish."}</span>
        <span className="row" style={{ gap: 6 }}>
          <button type="button" className="btn sm" disabled={!shown.length || allShownChosen} onClick={() => onChange([...new Set([...chosen, ...shown.map((a) => a.id)])])}>{q || net !== "all" ? "Select shown" : "Select all"}</button>
          <button type="button" className="btn sm" disabled={!chosen.length} onClick={() => onChange([])}>Clear</button>
        </span>
      </div>

      <div className="pick-list" role="group" aria-label="Accounts">
        {shown.map((a) => (
          <label key={a.id}>
            <input type="checkbox" checked={chosen.includes(a.id)} onChange={() => toggle(a.id)} />
            <Avatar src={a.pictureUrl} name={a.name} size={28} />
            <span style={{ minWidth: 0 }}><span className="nm">{label(a)}</span><span className="muted"> · {accountKind(a)}</span></span>
          </label>
        ))}
        {!shown.length && <p className="muted" style={{ padding: 12 }}>No accounts match “{q}”.</p>}
      </div>
    </div>
  );
}
