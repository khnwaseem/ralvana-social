"use client";
// Instagram grid: how an Instagram account's profile grid will look once its scheduled posts go
// out. Scheduled posts (and ones waiting for approval) sit at the top, newest time first, above the
// account's newest posts read from Instagram. Drag a scheduled post onto another to swap their times
// (or press Swap, then tap two posts: works on phones and with the keyboard). Click a scheduled post
// to see, edit, reschedule or cancel it; click a published post to open it on Instagram. Free.
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { usePortfolios } from "@/lib/portfolios";
import { PortfolioNote } from "@/components/PortfolioSwitch";
import { canPost, useAccounts, usePosts, usePrices } from "@/lib/social";
import { fmtTime, composeUrl } from "@/lib/calendar";
import { loadGrid, reorderGrid, swapOrder, type Grid, type PublishedTile, type UpcomingTile } from "@/lib/grid";
import { PostPanel } from "@/components/calendar/PostPanel";

const SHOW_KEY = "ralvana_grid_published";
const fmtShort = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}, ${fmtTime(d)}`;
};
const STATUS: Record<UpcomingTile["status"], string> = { scheduled: "Scheduled", pending_approval: "Needs approval", changes_requested: "Changes asked" };

function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
const ICON = {
  many: "M8 8h12v12H8z M4 16V4h12",
  video: "M8 5v14l11-7z",
  heart: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
  chat: "M4 5h16v11H9l-5 4z",
  swap: "M7 4 3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7",
};

function Upcoming({ t, picked, swapping, dragging, over, onOpen, onPick, onDragStart, onDragEnd, onDragOver, onDrop }: {
  t: UpcomingTile; picked: boolean; swapping: boolean; dragging: boolean; over: boolean;
  onOpen: () => void; onPick: () => void; onDragStart: () => void; onDragEnd: () => void; onDragOver: () => void; onDrop: () => void;
}) {
  const label = `${STATUS[t.status]} for ${fmtShort(t.scheduledAt)}${t.text ? `: ${t.text.slice(0, 80)}` : ""}`;
  const cls = ["ig-tile", "up", picked && "picked", dragging && "dragging", over && "over", !t.movable && "fixed", swapping && t.movable && "pickable"].filter(Boolean).join(" ");
  return (
    <li className={cls}
      draggable={t.movable && !swapping}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.postId); onDragStart(); }}
      onDragEnd={onDragEnd}
      onDragOver={(e) => { if (t.movable) { e.preventDefault(); onDragOver(); } }}
      onDrop={(e) => { e.preventDefault(); onDrop(); }}>
      <button type="button" onClick={swapping ? onPick : onOpen} disabled={swapping && !t.movable} aria-pressed={swapping ? picked : undefined}
        aria-label={swapping ? `${picked ? "Picked" : "Pick"}: ${label}` : `Open post. ${label}`}>
        {t.imageUrl ? <img src={t.imageUrl} alt="" loading="lazy" draggable={false} /> : <span className="ig-empty">{t.text ? t.text.slice(0, 90) : "No image"}</span>}
        {t.images > 1 && <span className="ig-corner"><Icon d={ICON.many} /></span>}
        <span className={`ig-when${t.status !== "scheduled" ? " amber" : ""}`}>
          <b>{t.status === "scheduled" ? fmtShort(t.scheduledAt) : STATUS[t.status]}</b>
          {t.status !== "scheduled" && <span>{fmtShort(t.scheduledAt)}</span>}
        </span>
      </button>
    </li>
  );
}

function Published({ p, dim }: { p: PublishedTile; dim: boolean }) {
  const inner = (
    <>
      {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="ig-empty">{p.text.slice(0, 90) || "Post"}</span>}
      {p.mediaType === "CAROUSEL_ALBUM" && <span className="ig-corner"><Icon d={ICON.many} /></span>}
      {p.mediaType === "VIDEO" && <span className="ig-corner"><Icon d={ICON.video} /></span>}
      {(p.likes != null || p.comments != null) && (
        <span className="ig-hover" aria-hidden="true">
          {p.likes != null && <span><Icon d={ICON.heart} /> {p.likes.toLocaleString()}</span>}
          {p.comments != null && <span><Icon d={ICON.chat} /> {p.comments.toLocaleString()}</span>}
        </span>
      )}
    </>
  );
  const label = `Published${p.at ? ` ${new Date(p.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : ""}${p.text ? `: ${p.text.slice(0, 80)}` : ""}`;
  return (
    <li className={`ig-tile pub${dim ? " dim" : ""}`}>
      {p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`${label}. Opens on Instagram`}>{inner}</a> : <span aria-label={label}>{inner}</span>}
    </li>
  );
}

function GridPage() {
  const { current } = useAuth();
  const w = current!;
  const editor = canPost(w.role);
  const params = useSearchParams();
  const { selected } = usePortfolios();
  const { accounts } = useAccounts(w.id);
  const { prices } = usePrices(w.id);
  const igs = useMemo(() => (accounts ?? []).filter((a) => a.network === "instagram" && (!selected || selected.accountIds.includes(a.id))), [accounts, selected]);
  const [chosen, setChosen] = useState(params.get("account") ?? "");
  const id = igs.some((a) => a.id === chosen) ? chosen : igs[0]?.id ?? "";
  const acct = igs.find((a) => a.id === id);

  const [grid, setGrid] = useState<Grid | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ text: string; undo?: string[] } | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [picked, setPicked] = useState("");
  const [dragId, setDragId] = useState("");
  const [overId, setOverId] = useState("");
  const [openId, setOpenId] = useState("");
  const [showPublished, setShowPublished] = useState(true);
  useEffect(() => { try { setShowPublished(localStorage.getItem(SHOW_KEY) !== "0"); } catch { /* ignore */ } }, []);
  const togglePublished = () => setShowPublished((v) => { try { localStorage.setItem(SHOW_KEY, v ? "0" : "1"); } catch { /* ignore */ } return !v; });

  // Full posts, for the detail panel (from a day ago, so a post just due still opens).
  const from = useMemo(() => new Date(Date.now() - 864e5).toISOString(), []);
  const { posts, reload: reloadPosts } = usePosts(w.id, { from });
  const open = openId ? posts?.find((p) => p.id === openId) ?? null : null;

  const load = useCallback(async (refresh = false) => {
    if (!id) return;
    setError(""); if (refresh) setBusy("refresh");
    try { setGrid(await loadGrid(w.id, id, refresh)); } catch (e) { setError((e as Error).message); }
    finally { setBusy(""); }
  }, [w.id, id]);
  useEffect(() => { setGrid(null); setSwapping(false); setPicked(""); load(); }, [load]);

  const order = async (postIds: string[], text: string, undo?: string[]) => {
    setBusy("order"); setError("");
    try {
      const r = await reorderGrid(w.id, id, postIds);
      setGrid((g) => (g ? { ...g, upcoming: r.upcoming } : g));
      setMsg({ text, undo });
      reloadPosts();
    } catch (e) { setError((e as Error).message); load(); }
    finally { setBusy(""); }
  };
  const swap = (a: string, b: string) => {
    if (!grid || a === b) return;
    const before = grid.upcoming.filter((t) => t.movable).map((t) => t.postId);
    const ta = grid.upcoming.find((t) => t.postId === a), tb = grid.upcoming.find((t) => t.postId === b);
    if (!ta?.movable || !tb?.movable) return;
    order(swapOrder(grid.upcoming, a, b), `Swapped: one now goes out ${fmtShort(tb.scheduledAt)}, the other ${fmtShort(ta.scheduledAt)}.`, before);
  };
  const pick = (pid: string) => {
    if (!picked) { setPicked(pid); return; }
    if (picked === pid) { setPicked(""); return; }
    const a = picked; setPicked(""); setSwapping(false); swap(a, pid);
  };

  if (accounts && !igs.length) {
    return (
      <>
        <div className="page-h"><h1>Instagram grid</h1></div>
        <PortfolioNote what="Instagram accounts" />
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <h2>{selected ? "No Instagram account in this portfolio" : "No Instagram account connected"}</h2>
          <p className="muted">Connect an Instagram professional account (through its Facebook Page) to see how its profile grid will look with your scheduled posts, and change their order before they go out.</p>
          <Link className="btn primary" href="/dashboard/settings#accounts">Connect accounts</Link>
        </div>
      </>
    );
  }

  const up = grid?.upcoming ?? [];
  const movable = up.filter((t) => t.movable).length;
  const handle = grid?.account.username || acct?.username || "";
  return (
    <>
      <div className="page-h"><h1>Instagram grid</h1></div>
      <PortfolioNote what="Instagram accounts" />
      <p className="muted" style={{ margin: 0, maxWidth: 760 }}>
        See how your profile will look once your scheduled posts go out. {editor ? <>Drag a scheduled post onto another to swap their times, or press <b>Swap</b> and tap two posts. Click a scheduled post to edit it.</> : "Click a scheduled post to see it."} Free.
      </p>

      <div className="row" style={{ alignItems: "flex-end" }}>
        {igs.length > 1 && (
          <label className="field" style={{ margin: 0, minWidth: 240 }}>
            <span className="label">Instagram account</span>
            <select value={id} onChange={(e) => setChosen(e.target.value)}>
              {igs.map((a) => <option key={a.id} value={a.id}>{a.username ? `@${a.username}` : a.name}</option>)}
            </select>
          </label>
        )}
        <button className="btn sm" aria-pressed={showPublished} onClick={togglePublished}>{showPublished ? "Hide published" : "Show published"}</button>
        <button className="btn sm" disabled={busy === "refresh"} onClick={() => load(true)}>{busy === "refresh" ? "Refreshing…" : "Refresh"}</button>
        {editor && movable > 1 && (
          <button className={`btn sm${swapping ? " primary" : ""}`} aria-pressed={swapping} onClick={() => { setSwapping((s) => !s); setPicked(""); setMsg(null); }}>
            <Icon d={ICON.swap} /> {swapping ? "Done" : "Swap"}
          </button>
        )}
        {editor && <Link className="btn sm" href={composeUrl(undefined, selected?.id)}>New post</Link>}
      </div>

      {acct?.status === "needs_reconnect" && <p className="notice" role="status">{acct.name} needs reconnecting. <Link className="link" href="/dashboard/settings#accounts">Reconnect in Settings</Link></p>}
      {grid?.error && <p className="notice" role="status">{grid.error} Your scheduled posts are shown{grid.published.length ? " with the last posts we could read" : ""}.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {swapping && <p className="notice ok" role="status" style={{ margin: 0 }}>{picked ? "Now tap the post to swap it with." : "Tap the first scheduled post to swap."}</p>}
      {msg && (
        <p className="notice ok row between" role="status" style={{ margin: 0 }}>
          <span>{msg.text}</span>
          <span className="row" style={{ gap: 8 }}>
            {msg.undo && <button className="btn sm" disabled={busy === "order"} onClick={() => { const u = msg.undo!; setMsg(null); order(u, "Put back as it was."); }}>Undo</button>}
            <button className="btn sm" onClick={() => setMsg(null)} aria-label="Dismiss">✕</button>
          </span>
        </p>
      )}

      <div className="ig-wrap">
        <section className="ig-phone" aria-label={`Instagram grid for ${handle ? `@${handle}` : acct?.name ?? "this account"}`} aria-busy={busy === "order"}>
          <header className="ig-head">
            {acct?.pictureUrl ? <img className="ig-avatar" src={acct.pictureUrl} alt="" referrerPolicy="no-referrer" /> : <span className="ig-avatar" aria-hidden="true">{(acct?.name ?? "?").slice(0, 1)}</span>}
            <div style={{ minWidth: 0 }}>
              <b className="ig-handle">{handle ? `@${handle}` : acct?.name}</b>
              <span className="muted" style={{ fontSize: 13 }}>{up.length} scheduled{grid && showPublished ? ` · ${grid.published.length} newest published` : ""}</span>
            </div>
          </header>
          {!grid ? <p className="muted" style={{ padding: 16 }}>Loading the grid…</p> : (
            <ol className="ig-grid">
              {up.map((t) => (
                <Upcoming key={t.postId} t={t} picked={picked === t.postId} swapping={swapping} dragging={dragId === t.postId} over={overId === t.postId && dragId !== t.postId}
                  onOpen={() => setOpenId(t.postId)} onPick={() => pick(t.postId)}
                  onDragStart={() => setDragId(t.postId)} onDragEnd={() => { setDragId(""); setOverId(""); }}
                  onDragOver={() => setOverId(t.postId)}
                  onDrop={() => { const a = dragId; setDragId(""); setOverId(""); if (a) swap(a, t.postId); }} />
              ))}
              {showPublished && grid.published.map((p) => <Published key={p.id} p={p} dim={up.length > 0} />)}
              {!up.length && !(showPublished && grid.published.length) && <li className="ig-none muted">Nothing here yet. Schedule an Instagram post to see it in the grid.</li>}
            </ol>
          )}
        </section>

        <aside className="card stack ig-side">
          <h2 style={{ fontSize: 18 }}>How to read it</h2>
          <ul className="ig-legend">
            <li><span className="ig-key up" aria-hidden="true" /> Scheduled from Ralvana, with the time it goes out</li>
            <li><span className="ig-key amber" aria-hidden="true" /> Waiting for approval or changes</li>
            <li><span className="ig-key pub" aria-hidden="true" /> Already on Instagram (newest {grid?.published.length || 30})</li>
          </ul>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>Instagram shows profile posts as 3:4 tiles, cropped from the middle, so keep faces and words near the centre.</p>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>Swapping two posts swaps their times. A post that also goes to other accounts moves there too. Posts that are going out, or whose time has passed, stay where they are.</p>
          {grid && <p className="muted mono" style={{ fontSize: 12, margin: 0 }}>Read from Instagram at {fmtTime(grid.readAt)}</p>}
          <Link className="link" href="/dashboard/calendar">Open Calendar</Link>
        </aside>
      </div>

      {openId && (open ? (
        <PostPanel post={open} workspaceId={w.id} canEdit={editor} role={w.role} prices={prices} onClose={() => setOpenId("")}
          onChanged={(p, text) => { if (!p) setOpenId(""); setMsg({ text }); reloadPosts(); load(); }} />
      ) : posts && (
        <>
          <button className="scrim" aria-label="Close" onClick={() => setOpenId("")} tabIndex={-1} />
          <aside className="drawer cal-drawer" role="dialog" aria-modal="true" aria-label="Post">
            <p>This post isn&apos;t in the list any more. It may have just gone out.</p>
            <button className="btn" onClick={() => { setOpenId(""); load(); }}>Close</button>
          </aside>
        </>
      ))}
    </>
  );
}

export default function InstagramGridPage() {
  return <Suspense fallback={<p className="muted">Loading…</p>}><GridPage /></Suspense>;
}
