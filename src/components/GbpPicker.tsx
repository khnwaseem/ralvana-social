"use client";
// After Google sign-in for Google Business Profile: one Google account can manage many locations,
// so the person ticks which ones to connect here. Locations Google hasn't verified are listed but
// can't be ticked (Google doesn't let them post or answer reviews). The sign-in is kept 15 minutes.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { connectGbpLocations, connectGbpUrl, gbpPick, type GbpLocation } from "@/lib/social";

export function GbpPicker({ workspaceId, pickId, onDone }: { workspaceId: string; pickId: string; onDone: (msg: string) => void }) {
  const router = useRouter();
  const [list, setList] = useState<GbpLocation[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    gbpPick(workspaceId, pickId)
      .then((r) => { setList(r.locations); setChosen(r.locations.filter((l) => l.canPost && !l.connected).slice(0, r.locations.length === 1 ? 1 : 0).map((l) => l.id)); })
      .catch((e) => setError((e as Error).message));
  }, [workspaceId, pickId]);
  const close = () => router.replace("/dashboard/settings#accounts");
  const save = async () => {
    setBusy(true); setError("");
    try {
      const saved = await connectGbpLocations(workspaceId, pickId, chosen);
      onDone(`Connected ${saved.length} Business Profile location${saved.length === 1 ? "" : "s"}. Post to ${saved.length === 1 ? "it" : "them"} from Compose, and answer reviews under Reviews.`);
      close();
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  if (error && !list) {
    return (
      <div className="notice stack" role="alert" style={{ gap: 8 }}>
        <span>{error}</span>
        <span className="row"><a className="btn sm primary" href={connectGbpUrl(workspaceId)}>Sign in with Google again</a><button type="button" className="btn sm" onClick={close}>Close</button></span>
      </div>
    );
  }
  if (!list) return <p className="muted">Loading your Business Profile locations…</p>;
  const shown = q.trim() ? list.filter((l) => `${l.title} ${l.address}`.toLowerCase().includes(q.trim().toLowerCase())) : list;
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const pickable = shown.filter((l) => l.canPost);
  return (
    <div className="card stack" style={{ gap: 10 }}>
      <b>Choose which Business Profile locations to connect</b>
      <span className="muted" style={{ fontSize: 13 }}>Your Google account manages {list.length} location{list.length === 1 ? "" : "s"}. Each one you connect is a separate account in Ralvana, priced like any other.</span>
      {list.length > 8 && <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or address" aria-label="Search locations" />}
      {pickable.length > 1 && (
        <span className="row" style={{ gap: 8 }}>
          <button type="button" className="btn sm" onClick={() => setChosen([...new Set([...chosen, ...pickable.map((l) => l.id)])])}>Tick all{q.trim() ? " shown" : ""}</button>
          {chosen.length > 0 && <button type="button" className="btn sm" onClick={() => setChosen([])}>Untick all</button>}
        </span>
      )}
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6, maxHeight: 360, overflow: "auto" }}>
        {shown.map((l) => (
          <li key={l.id}>
            <label className="row" style={{ gap: 10, alignItems: "flex-start", opacity: l.canPost ? 1 : 0.6 }}>
              <input type="checkbox" checked={chosen.includes(l.id)} disabled={!l.canPost} onChange={() => toggle(l.id)} style={{ marginTop: 4 }} />
              <span className="stack" style={{ gap: 0, minWidth: 0 }}>
                <b>{l.title}{l.connected ? <span className="badge" style={{ marginLeft: 6 }}>Connected</span> : null}</b>
                <span className="muted" style={{ fontSize: 13 }}>{l.address || "No address on the profile"}{l.accountName ? ` · ${l.accountName}` : ""}</span>
                {!l.canPost && <span className="muted" style={{ fontSize: 13 }}>Not verified on Google yet, so it can&apos;t post or answer reviews. Verify it in Google Business Profile, then connect again.</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
      <span className="row">
        <button type="button" className="btn primary" disabled={!chosen.length || busy} onClick={save}>{busy ? "Connecting…" : chosen.length ? `Connect ${chosen.length} location${chosen.length === 1 ? "" : "s"}` : "Tick at least one location"}</button>
        <button type="button" className="btn" onClick={close}>Cancel</button>
      </span>
    </div>
  );
}
