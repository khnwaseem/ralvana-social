"use client";
// Evergreen queue: good posts that go out again by themselves, into weekly time slots, so the
// calendar never runs empty. Pick the slots, add posts (from past posts or written here), give them
// extra versions so X and LinkedIn never see the same text twice, and set how often each repeats.
// Every repost is a normal post, charged per post from the wallet when it goes out.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { PlatformLogo } from "@/components/PlatformLogo";
import { SmartRepost } from "@/components/SmartRepost";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { mediaPreview } from "@/lib/calendar";
import {
  DAYS, DAYS_LONG, WEEK, addEvergreen, browserZone, fillEvergreen, fmtScore, fmtSlotTime, getEvergreen, rateMoney, removeEvergreen, repostRate, saveEvergreenSettings, updateEvergreen,
  type EvergreenItem, type EvergreenView, type Slot,
} from "@/lib/evergreen";
import { NETWORK_LABEL, accountLabel, canPost, fmtWhen, toPostJpeg, uploadImage, useAccounts, usePosts, usePrices, xHasLink, type Network, type Post, type SocialAccount } from "@/lib/social";
import { askRecharge } from "@/lib/wallet";

const INTERVALS = [7, 14, 21, 30, 45, 60, 90, 180];
const REPEATS = [0, 1, 2, 3, 5, 10, 20];
const AHEAD = [3, 7, 14];
const PRESETS: { label: string; slots: Slot[] }[] = [
  { label: "Mon, Wed, Fri at 10:00", slots: [1, 3, 5].map((day) => ({ day, time: "10:00" })) },
  { label: "Weekdays at 10:00", slots: [1, 2, 3, 4, 5].map((day) => ({ day, time: "10:00" })) },
  { label: "Every day at 10:00 and 18:00", slots: [0, 1, 2, 3, 4, 5, 6].flatMap((day) => [{ day, time: "10:00" }, { day, time: "18:00" }]) },
];
const snippet = (t: string, n = 140) => { const s = t.replace(/\s+/g, " ").trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function EvergreenPage() {
  const { current, user } = useAuth();
  const w = current!;
  const editor = canPost(w.role);
  const manager = w.role === "owner" || w.role === "admin";
  const { accounts } = useAccounts(w.id);
  const { prices } = usePrices(w.id);
  const [view, setView] = useState<EvergreenView | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<EvergreenItem | null>(null);

  const load = useCallback(async () => {
    try { setView(await getEvergreen(w.id)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [w.id]);
  useEffect(() => { load(); }, [load]);

  const networks = useMemo(() => Object.fromEntries((accounts ?? []).map((a) => [a.id, a.network])) as Record<string, Network>, [accounts]);
  const byId = useMemo(() => new Map((accounts ?? []).map((a) => [a.id, a])), [accounts]);

  if (!user?.emailVerified) return <><div className="page-h"><h1>Evergreen</h1></div><NeedsVerifiedEmail what="set up evergreen reposts" /></>;
  if (!view) return <><div className="page-h"><h1>Evergreen</h1></div>{error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>}</>;

  const s = view.settings;
  const paused = s.on && s.state !== "ok";
  // About what the reposts already waiting cost.
  const upcomingRate = view.upcoming.reduce((sum, p) => sum + (repostRate(p.targets.map((t) => t.accountId), networks, prices, !!p.x?.link) ?? 0), 0);
  const active = view.items.filter((i) => !i.paused && !i.done).length;

  const done = (v: EvergreenView, text: string) => { setView(v); setMsg(text); setError(""); };

  return (
    <>
      <div className="page-h">
        <h1>Evergreen</h1>
        {editor && <button className="btn primary" onClick={() => setAdding(true)}>Add posts</button>}
      </div>
      <p className="muted" style={{ maxWidth: 760, marginTop: -8 }}>
        Your best posts go out again by themselves, into the time slots you pick, so your calendar never runs empty.
        Each repost is a new post: you see it in the <Link className="link" href="/dashboard/calendar">Calendar</Link> and can move or cancel it, and it is charged like any other post when it goes out.
      </p>

      {paused && (
        <div className="notice bad row between" role="alert" style={{ alignItems: "center" }}>
          <span><b>Reposts are paused.</b> {s.stateNote}</span>
          {manager && s.state === "wallet" && <button className="btn sm primary" onClick={askRecharge}>Add money</button>}
          {manager && s.state === "cap" && <Link className="btn sm" href="/dashboard/settings#billing">Raise the cap</Link>}
        </div>
      )}
      {msg && <p className="notice ok" role="status">{msg}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <div className="ev-stats">
        <div className="stat"><span className="label">Status</span><span className="value">{!s.on ? "Off" : paused ? "Paused" : "On"}</span><small className="muted">{s.on ? `${s.slots.length} slot${s.slots.length === 1 ? "" : "s"} a week` : "Switch it on below"}</small></div>
        <div className="stat"><span className="label">Evergreen posts</span><span className="value">{view.items.length}</span><small className="muted">{active} taking turns</small></div>
        <div className="stat"><span className="label">Reposts waiting</span><span className="value">{view.upcoming.length}</span><small className="muted">{prices && view.upcoming.length ? `About ${rateMoney(upcomingRate, prices)} in all` : `Next ${s.aheadDays} days`}</small></div>
        <div className="stat"><span className="label">Reposted so far</span><span className="value">{view.sent}</span><small className="muted">gone out</small></div>
      </div>

      <div className="ev-grid">
        <Schedule key={JSON.stringify(s)} view={view} canEdit={editor} workspaceId={w.id} prices={prices} onSaved={done} onError={setError} />
        <Upcoming view={view} prices={prices} networks={networks} />
      </div>

      <SmartRepost workspaceId={w.id} canEdit={editor} accounts={accounts ?? []} notEvergreen={view.limits.notEvergreen} onQueueChanged={load} />

      <section className="card stack">
        <div className="row between"><h2>Evergreen posts</h2>{editor && view.items.length > 0 && <button className="btn sm" onClick={() => setAdding(true)}>Add posts</button>}</div>
        {view.items.length === 0 ? (
          <div className="ev-empty">
            <p><b>Nothing here yet.</b> Add posts that are always worth seeing again: a product, an offer, a how-to, a review, a link to your best article.</p>
            {editor && <button className="btn primary" onClick={() => setAdding(true)}>Add your first evergreen post</button>}
          </div>
        ) : (
          <ul className="ev-list">
            {view.items.map((i) => (
              <ItemRow key={i.id} item={i} byId={byId} prices={prices} networks={networks} canEdit={editor} workspaceId={w.id} strict={view.limits.strict}
                onEdit={() => setEditing(i)} onChanged={done} onError={setError} />
            ))}
          </ul>
        )}
      </section>

      {adding && <AddDrawer view={view} workspaceId={w.id} accounts={accounts ?? []} prices={prices} networks={networks} onClose={() => setAdding(false)} onAdded={(v, text) => { setAdding(false); done(v, text); }} />}
      {editing && <EditDrawer item={editing} view={view} workspaceId={w.id} accounts={accounts ?? []} prices={prices} networks={networks} onClose={() => setEditing(null)} onSaved={(v, text) => { setEditing(null); done(v, text); }} />}
    </>
  );
}

// ---------- Weekly slots ----------
function Schedule({ view, canEdit, workspaceId, prices, onSaved, onError }: {
  view: EvergreenView; canEdit: boolean; workspaceId: string; prices: ReturnType<typeof usePrices>["prices"];
  onSaved: (v: EvergreenView, msg: string) => void; onError: (m: string) => void;
}) {
  const s = view.settings;
  const [on, setOn] = useState(s.on);
  const [slots, setSlots] = useState<Slot[]>(s.slots);
  const [aheadDays, setAhead] = useState(s.aheadDays);
  const [onlyEmptyDays, setOnlyEmpty] = useState(s.onlyEmptyDays);
  const [timeZone, setTz] = useState(s.timeZone);
  const [newDay, setNewDay] = useState(1);
  const [newTime, setNewTime] = useState("10:00");
  const [busy, setBusy] = useState("");
  const mine = browserZone();
  const generalRate = prices?.platforms.find((p) => p.network === "facebook")?.postRate ?? null;
  const xRate = prices?.platforms.find((p) => p.network === "x")?.postRate ?? null;
  const changed = on !== s.on || JSON.stringify(slots) !== JSON.stringify(s.slots) || aheadDays !== s.aheadDays || onlyEmptyDays !== s.onlyEmptyDays || timeZone !== s.timeZone;
  const add = () => {
    const day = newDay, t = newTime || "10:00";
    if (slots.some((x) => x.day === day && x.time === t)) return;
    setSlots([...slots, { day, time: t }].sort((a, b) => a.day - b.day || (a.time < b.time ? -1 : 1)));
  };
  const save = async () => {
    setBusy("save"); onError("");
    try {
      const v = await saveEvergreenSettings(workspaceId, { on, slots, aheadDays, onlyEmptyDays, timeZone });
      const n = v.upcoming.length;
      onSaved(v, !v.settings.on ? `Evergreen reposts are off.${v.removed ? ` ${v.removed} waiting repost${v.removed === 1 ? " was" : "s were"} taken back.` : ""}` : v.settings.state !== "ok" ? "Saved, but reposts are paused (see above)." : `Saved. ${n} repost${n === 1 ? " is" : "s are"} scheduled for the next ${v.settings.aheadDays} days.`);
    } catch (e) { onError((e as Error).message); } finally { setBusy(""); }
  };
  const fill = async () => {
    setBusy("fill"); onError("");
    try { const v = await fillEvergreen(workspaceId); onSaved(v, v.fill.made ? `Added ${v.fill.made} repost${v.fill.made === 1 ? "" : "s"} to open slots.` : v.fill.note || "Every open slot that can be filled already is."); }
    catch (e) { onError((e as Error).message); } finally { setBusy(""); }
  };
  return (
    <section className="card stack">
      <div className="row between"><h2>Time slots</h2>{s.on && canEdit && !changed && <button className="btn sm" disabled={!!busy} onClick={fill}>{busy === "fill" ? "Filling…" : "Fill open slots now"}</button>}</div>
      <label className="switch-row ev-switch">
        <input type="checkbox" checked={on} disabled={!canEdit} onChange={(e) => setOn(e.target.checked)} />
        <span><b>Repost evergreen posts automatically</b><br /><span className="muted" style={{ fontSize: 13.5 }}>Each slot gets the post that has waited longest. Ralvana plans {aheadDays} days ahead and checks every hour.</span></span>
      </label>

      <div className="ev-week" role="group" aria-label="Weekly time slots">
        {WEEK.map((d) => {
          const mineDay = slots.filter((x) => x.day === d);
          return (
            <div key={d} className="ev-day">
              <span className="ev-day-h">{DAYS[d]}</span>
              <div className="ev-times">
                {mineDay.length === 0 && <span className="muted" style={{ fontSize: 13 }}>No slot</span>}
                {mineDay.map((x) => (
                  <span key={x.time} className="ev-time">
                    <span title={fmtSlotTime(x.time)}>{x.time}</span>
                    {canEdit && <button type="button" aria-label={`Remove ${DAYS_LONG[d]} ${x.time}`} onClick={() => setSlots(slots.filter((y) => !(y.day === d && y.time === x.time)))}>×</button>}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {canEdit && (
        <div className="ev-addrow">
          <span className="label">Add a slot</span>
          <select className="input" aria-label="Day" value={newDay} onChange={(e) => setNewDay(Number(e.target.value))}>{WEEK.map((d) => <option key={d} value={d}>{DAYS_LONG[d]}</option>)}</select>
          <input className="input" type="time" aria-label="Time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
          <button type="button" className="btn" onClick={add}>+ Add</button>
        </div>
      )}
      {canEdit && (
        <div className="row" style={{ gap: 6 }}>
          <span className="label">Quick start</span>
          {PRESETS.map((p) => <button key={p.label} type="button" className="btn sm" onClick={() => setSlots(p.slots)}>{p.label}</button>)}
          {slots.length > 0 && <button type="button" className="btn sm" onClick={() => setSlots([])}>Clear</button>}
        </div>
      )}

      <div className="grid2" style={{ gap: 12 }}>
        <label className="field">Plan ahead
          <select className="input" value={aheadDays} disabled={!canEdit} onChange={(e) => setAhead(Number(e.target.value))}>
            {AHEAD.map((n) => <option key={n} value={n}>{n} days</option>)}
          </select>
          <small>Reposts appear in the Calendar this far ahead.</small>
        </label>
        <div className="field">Time zone
          <span className="row" style={{ gap: 8 }}><span className="mono" style={{ fontSize: 14 }}>{timeZone}</span>{canEdit && timeZone !== mine && <button type="button" className="btn sm" onClick={() => setTz(mine)}>Use mine ({mine})</button>}</span>
          <small>The slot times are in this time zone.</small>
        </div>
      </div>
      <label className="switch-row">
        <input type="checkbox" checked={onlyEmptyDays} disabled={!canEdit} onChange={(e) => setOnlyEmpty(e.target.checked)} />
        <span style={{ fontSize: 14 }}><b>Only fill empty days</b><br /><span className="muted">Skip an account on a day it already has another post, so reposts only fill gaps.</span></span>
      </label>

      <div className="ev-price">
        <b>What it costs</b>
        <span>Every repost is a new post, charged per account like any other post{prices && generalRate != null ? <>: about <b>{rateMoney(generalRate, prices)}</b> per account{xRate != null ? <> (X <b>{rateMoney(xRate, prices)}</b>)</> : null}</> : null}. It is paid from your wallet when it goes out.</span>
        <span className="muted">Before each repost is scheduled, the wallet must cover it and every repost already waiting. If it can&apos;t, reposts pause, owners and admins are told, and they start again by themselves once money is added.</span>
      </div>

      {canEdit && (
        <div className="row">
          <button className="btn primary" disabled={!changed || !!busy || (on && !slots.length)} onClick={save}>{busy === "save" ? "Saving…" : on && !s.on ? "Switch on and save" : "Save"}</button>
          {on && !slots.length && <small className="error">Add at least one time slot.</small>}
          {changed && <small className="muted">Changing the slots moves the reposts that haven&apos;t gone out.</small>}
        </div>
      )}
    </section>
  );
}

// ---------- Coming up ----------
function Upcoming({ view, prices, networks }: { view: EvergreenView; prices: ReturnType<typeof usePrices>["prices"]; networks: Record<string, Network> }) {
  const s = view.settings;
  const list = view.upcoming.slice(0, 12);
  return (
    <section className="card stack">
      <div className="row between"><h2>Coming up</h2><Link className="btn sm" href="/dashboard/calendar">Calendar →</Link></div>
      {!s.on ? <p className="muted">Switch reposts on to see what goes out next.</p>
        : s.state !== "ok" && list.length === 0 ? <p className="muted">No new reposts are planned while reposts are paused.</p>
        : list.length === 0 ? <p className="muted">{view.items.length ? "Nothing waiting yet. Each post waits its gap between reposts, and slots on busy days are skipped." : "Add evergreen posts and they will fill these slots."}</p>
        : (
          <ol className="ev-up">
            {list.map((p) => {
              const r = repostRate(p.targets.map((t) => t.accountId), networks, prices, !!p.x?.link);
              return (
                <li key={p.id}>
                  <span className="ev-when"><b>{new Date(p.scheduledAt).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</b><span className="mono">{new Date(p.scheduledAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span></span>
                  <span className="ev-what">
                    <span className="ev-snip">{snippet(p.text, 90) || "Image post"}</span>
                    <span className="row" style={{ gap: 4 }}>
                      {p.targets.map((t) => <span key={t.accountId} title={`${t.name} · ${NETWORK_LABEL[t.network]}`}><PlatformLogo id={t.network} size={18} /></span>)}
                      {p.status !== "scheduled" && <span className="badge amber">Needs approval</span>}
                      {prices && r != null && <span className="muted" style={{ fontSize: 12.5 }}>· about {rateMoney(r, prices)}</span>}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      {s.on && view.upcoming.length > list.length && <small className="muted">And {view.upcoming.length - list.length} more.</small>}
      {s.on && s.state === "ok" && view.openSlots.length > 0 && view.items.length > 0 && <small className="muted">{view.openSlots.length} slot{view.openSlots.length === 1 ? "" : "s"} in the next {s.aheadDays} days stay{view.openSlots.length === 1 ? "s" : ""} empty: every post is still within its gap{s.onlyEmptyDays ? ", or the day is busy" : ""}. Add more posts to fill them.</small>}
    </section>
  );
}

// ---------- One evergreen post ----------
function ItemRow({ item: i, byId, prices, networks, canEdit, workspaceId, strict, onEdit, onChanged, onError }: {
  item: EvergreenItem; byId: Map<string, SocialAccount>; prices: ReturnType<typeof usePrices>["prices"]; networks: Record<string, Network>; canEdit: boolean; workspaceId: string; strict: Network[];
  onEdit: () => void; onChanged: (v: EvergreenView, msg: string) => void; onError: (m: string) => void;
}) {
  const [busy, setBusy] = useState("");
  const [confirm, setConfirm] = useState(false);
  const text = i.versions[i.nextVersion]?.text ?? i.versions[0]?.text ?? "";
  const r = repostRate(i.accountIds, networks, prices, xHasLink(text));
  const oneVersionStrict = i.versions.length < 2 && i.accountIds.some((id) => strict.includes(networks[id]));
  const run = async (what: string, fn: () => Promise<void>) => { setBusy(what); onError(""); try { await fn(); } catch (e) { onError((e as Error).message); } finally { setBusy(""); } };
  const pause = () => run("pause", async () => { const v = await updateEvergreen(workspaceId, i.id, { paused: !i.paused }); onChanged(v, i.paused ? "Back in turn. It fills the next open slot when its gap has passed." : `Paused.${v.removed ? ` ${v.removed} waiting repost${v.removed === 1 ? " was" : "s were"} taken back.` : ""}`); });
  const remove = () => run("remove", async () => { const v = await removeEvergreen(workspaceId, i.id); onChanged(v, `Removed from the evergreen queue.${v.removed ? ` ${v.removed} waiting repost${v.removed === 1 ? " was" : "s were"} taken back.` : ""}`); });
  return (
    <li className={`ev-item${i.paused || i.done ? " off" : ""}`}>
      {i.mediaIds[0] ? <img className="thumb" src={mediaPreview(i.mediaIds[0])} alt="" /> : <span className="thumb ev-thumb" aria-hidden="true">✳</span>}
      <div className="stack" style={{ gap: 6, minWidth: 0 }}>
        <span className="row" style={{ gap: 6 }}>
          {i.paused ? <span className="badge">Paused</span> : i.done ? <span className="badge">All repeats used</span> : <span className="badge teal">Taking turns</span>}
          <span className="badge">{i.versions.length} version{i.versions.length === 1 ? "" : "s"}</span>
          {i.smart && <span className="badge blue" title={i.smart.auto ? "Added by smart reposting by itself" : "Added from smart reposting"}>Smart pick{i.smart.score ? ` · ${fmtScore(i.smart.score)} average` : ""}</span>}
          {i.smart?.ai && <span className="badge">AI version</span>}
          {i.accountIds.map((id) => { const a = byId.get(id); return a ? <span key={id} title={`${accountLabel(a)} · ${NETWORK_LABEL[a.network]}`}><PlatformLogo id={a.network} size={20} /></span> : null; })}
        </span>
        <p className="text" style={{ margin: 0 }}>{snippet(text, 220) || <span className="muted">Image only</span>}</p>
        <small className="muted">
          At most every {i.intervalDays} days · {i.maxRepeats ? `${i.repeats} of ${i.maxRepeats} reposts` : `${i.repeats} repost${i.repeats === 1 ? "" : "s"}, no limit`}
          {i.lastAt ? ` · last ${fmtDay(i.lastAt)}` : " · not posted yet"}
          {prices && r != null ? ` · about ${rateMoney(r, prices)} each time` : ""}
        </small>
        {oneVersionStrict && <small className="ev-warn">X and LinkedIn refuse the same text twice, so they get this post only once. Add another version to keep them in turn.</small>}
        {i.note && !oneVersionStrict && <small className="ev-warn">{i.note}</small>}
      </div>
      {canEdit && (
        <div className="ev-actions">
          <button className="btn sm" onClick={onEdit}>Edit</button>
          <button className="btn sm" disabled={!!busy} onClick={pause}>{busy === "pause" ? "…" : i.paused ? "Resume" : "Pause"}</button>
          {confirm
            ? <span className="row" style={{ gap: 6 }}><button className="btn sm danger" disabled={!!busy} onClick={remove}>{busy === "remove" ? "Removing…" : "Yes, remove"}</button><button className="btn sm" onClick={() => setConfirm(false)}>Keep</button></span>
            : <button className="btn sm danger" onClick={() => setConfirm(true)}>Remove</button>}
        </div>
      )}
    </li>
  );
}

// ---------- Rules and versions, shared by Add and Edit ----------
function Rules({ intervalDays, maxRepeats, setInterval, setRepeats }: { intervalDays: number; maxRepeats: number; setInterval: (n: number) => void; setRepeats: (n: number) => void }) {
  return (
    <div className="grid2" style={{ gap: 12 }}>
      <label className="field">Repost at most every
        <select className="input" value={intervalDays} onChange={(e) => setInterval(Number(e.target.value))}>{INTERVALS.map((n) => <option key={n} value={n}>{n} days</option>)}</select>
      </label>
      <label className="field">Stop after
        <select className="input" value={maxRepeats} onChange={(e) => setRepeats(Number(e.target.value))}>{REPEATS.map((n) => <option key={n} value={n}>{n === 0 ? "No limit" : `${n} repost${n === 1 ? "" : "s"}`}</option>)}</select>
      </label>
    </div>
  );
}

function Versions({ versions, setVersions, max, strictPicked }: { versions: string[]; setVersions: (v: string[]) => void; max: number; strictPicked: boolean }) {
  return (
    <div className="stack" style={{ gap: 10 }}>
      <span className="label">Versions of the text ({versions.length} of {max})</span>
      {versions.map((t, n) => (
        <label key={n} className="field">
          <span className="row between">Version {n + 1}{n > 0 && <button type="button" className="btn sm" onClick={() => setVersions(versions.filter((_, k) => k !== n))}>Remove</button>}</span>
          <textarea rows={3} value={t} onChange={(e) => setVersions(versions.map((x, k) => (k === n ? e.target.value : x)))} aria-label={`Version ${n + 1}`} />
        </label>
      ))}
      {versions.length < max && <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => setVersions([...versions, ""])}>+ Add a version</button>}
      <small className="muted">{strictPicked ? <b>X and LinkedIn refuse a post that repeats one exactly. </b> : null}The versions take turns, so followers see something fresh and no network gets the same text twice in a row.</small>
    </div>
  );
}

function AccountsPick({ accounts, picked, setPicked, notEvergreen }: { accounts: SocialAccount[]; picked: string[]; setPicked: (v: string[]) => void; notEvergreen: Partial<Record<Network, string>> }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <span className="label">Repost to</span>
      <div className="pick-list" style={{ maxHeight: 220 }}>
        {accounts.map((a) => {
          const no = notEvergreen[a.network];
          return (
            <label key={a.id} title={no ? `${no}, so it can't be reposted by itself.` : undefined}>
              <input type="checkbox" disabled={!!no || a.status !== "active"} checked={picked.includes(a.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, a.id] : picked.filter((x) => x !== a.id))} />
              <PlatformLogo id={a.network} size={22} />
              <span className="nm">{accountLabel(a)}{no ? <small className="muted" style={{ display: "block", fontWeight: 400 }}>Not for evergreen</small> : null}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

// ---------- Add ----------
function AddDrawer({ view, workspaceId, accounts, prices, networks, onClose, onAdded }: {
  view: EvergreenView; workspaceId: string; accounts: SocialAccount[]; prices: ReturnType<typeof usePrices>["prices"]; networks: Record<string, Network>;
  onClose: () => void; onAdded: (v: EvergreenView, msg: string) => void;
}) {
  const [tab, setTab] = useState<"past" | "new">("past");
  const since = useMemo(() => new Date(Date.now() - 180 * 864e5).toISOString(), []);
  const { posts } = usePosts(workspaceId, { from: since });
  const inQueue = new Set(view.items.map((i) => i.sourcePostId));
  const usable = (posts ?? []).filter((p) => !p.video && !p.evergreen && !inQueue.has(p.id) && ["published", "partial", "scheduled"].includes(p.status) && p.targets.some((t) => !view.limits.notEvergreen[t.network]));
  const [chosen, setChosen] = useState<string[]>([]);
  const [versions, setVersions] = useState<string[]>([""]);
  const [picked, setPicked] = useState<string[]>([]);
  const [image, setImage] = useState<{ id: string; url: string } | null>(null);
  const [intervalDays, setInterval] = useState(view.limits.intervals.default);
  const [maxRepeats, setRepeats] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const strictPicked = picked.some((id) => view.limits.strict.includes(networks[id]));
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);

  const addPast = async () => {
    setBusy("add"); setError("");
    let v: EvergreenView | null = null, n = 0;
    try {
      for (const id of chosen) { v = await addEvergreen(workspaceId, { postId: id, intervalDays, maxRepeats }); n++; }
      if (v) onAdded(v, `Added ${n} post${n === 1 ? "" : "s"} to the evergreen queue.${v.settings.on ? "" : " Switch reposts on to start."}`);
    } catch (e) { setError(`${n ? `${n} added. ` : ""}${(e as Error).message}`); } finally { setBusy(""); }
  };
  const addNew = async () => {
    setBusy("add"); setError("");
    try {
      const v = await addEvergreen(workspaceId, { versions: versions.map((t) => t.trim()).filter(Boolean), accountIds: picked, mediaIds: image ? [image.id] : [], intervalDays, maxRepeats });
      onAdded(v, `Added to the evergreen queue.${v.settings.on ? "" : " Switch reposts on to start."}`);
    } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  };
  const chooseImage = async (f: File | undefined) => {
    if (!f) return;
    setBusy("image"); setError("");
    try { const jpeg = await toPostJpeg(f); const id = await uploadImage(workspaceId, jpeg); setImage({ id, url: URL.createObjectURL(jpeg) }); }
    catch (e) { setError(e instanceof ApiError ? e.message : (e as Error).message); } finally { setBusy(""); }
  };
  const rate = tab === "new" ? repostRate(picked, networks, prices, xHasLink(versions[0] ?? "")) : null;

  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="ev-add-h">
        <div className="row between"><h2 id="ev-add-h">Add evergreen posts</h2><button className="btn sm" onClick={onClose}>Close</button></div>
        <div className="seg" role="group" aria-label="Add from">
          <button aria-pressed={tab === "past"} onClick={() => setTab("past")}>From your posts</button>
          <button aria-pressed={tab === "new"} onClick={() => setTab("new")}>Write a new one</button>
        </div>
        {tab === "past" ? (
          <>
            <p className="muted" style={{ margin: 0 }}>Pick posts from the last 6 months. Posts with a video, and YouTube, Pinterest and TikTok (they need choices per post), can&apos;t be repeated by themselves.</p>
            {!posts ? <p className="muted">Loading…</p> : usable.length === 0 ? <p className="notice">No posts to pick yet. Write a new one instead.</p> : (
              <ul className="ev-pick">
                {usable.map((p: Post) => (
                  <li key={p.id}>
                    <label>
                      <input type="checkbox" checked={chosen.includes(p.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, p.id] : chosen.filter((x) => x !== p.id))} />
                      {p.mediaUrls[0] ? <img className="thumb" src={p.mediaUrls[0]} alt="" /> : <span className="thumb" aria-hidden="true" />}
                      <span className="stack" style={{ gap: 4, minWidth: 0 }}>
                        <span className="ev-snip">{snippet(p.text, 120) || "Image post"}</span>
                        <span className="row" style={{ gap: 4 }}>{p.targets.map((t) => <PlatformLogo key={t.accountId} id={t.network} size={16} />)}<span className="mono muted" style={{ fontSize: 11.5 }}>{fmtWhen(p.scheduledAt)}</span></span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <small className="muted">You can add more versions of the text afterwards, with Edit.</small>
          </>
        ) : (
          <>
            <Versions versions={versions} setVersions={setVersions} max={view.limits.maxVersions} strictPicked={strictPicked} />
            <div className="field">Image (optional)
              {image ? <span className="row" style={{ gap: 8 }}><img className="thumb" src={image.url} alt="" /><button type="button" className="btn sm" onClick={() => setImage(null)}>Remove</button></span>
                : <input type="file" accept="image/*" disabled={busy === "image"} onChange={(e) => chooseImage(e.target.files?.[0])} />}
              {busy === "image" && <small>Uploading…</small>}
            </div>
            <AccountsPick accounts={accounts} picked={picked} setPicked={setPicked} notEvergreen={view.limits.notEvergreen} />
          </>
        )}
        <Rules intervalDays={intervalDays} maxRepeats={maxRepeats} setInterval={setInterval} setRepeats={setRepeats} />
        {prices && rate != null && picked.length > 0 && <div className="cost-line"><span>Each repost</span><b>about {rateMoney(rate, prices)}</b></div>}
        {tab === "past" && <small className="muted">Each repost is charged like a new post to the same accounts, from your wallet.</small>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row" style={{ marginTop: "auto" }}>
          {tab === "past"
            ? <button className="btn primary" disabled={!chosen.length || !!busy} onClick={addPast}>{busy === "add" ? "Adding…" : `Add ${chosen.length || ""} post${chosen.length === 1 ? "" : "s"}`}</button>
            : <button className="btn primary" disabled={!picked.length || (!versions.some((t) => t.trim()) && !image) || !!busy} onClick={addNew}>{busy === "add" ? "Adding…" : "Add to evergreen"}</button>}
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </aside>
    </>
  );
}

// ---------- Edit ----------
function EditDrawer({ item, view, workspaceId, accounts, prices, networks, onClose, onSaved }: {
  item: EvergreenItem; view: EvergreenView; workspaceId: string; accounts: SocialAccount[]; prices: ReturnType<typeof usePrices>["prices"]; networks: Record<string, Network>;
  onClose: () => void; onSaved: (v: EvergreenView, msg: string) => void;
}) {
  const [versions, setVersions] = useState(item.versions.map((v) => v.text));
  const [picked, setPicked] = useState(item.accountIds);
  const [intervalDays, setInterval] = useState(item.intervalDays);
  const [maxRepeats, setRepeats] = useState(item.maxRepeats);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const strictPicked = picked.some((id) => view.limits.strict.includes(networks[id]));
  const rate = repostRate(picked, networks, prices, xHasLink(versions[0] ?? ""));
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const save = async () => {
    setBusy(true); setError("");
    try {
      // The first version keeps its own per-network texts (from AI captions) when its text is unchanged.
      const body = versions.map((t, n) => (item.versions[n] && item.versions[n].text === t ? { text: t, texts: item.versions[n].texts } : { text: t })).filter((v) => v.text.trim());
      const v = await updateEvergreen(workspaceId, item.id, { versions: body, accountIds: picked, intervalDays, maxRepeats });
      onSaved(v, `Saved.${v.removed ? ` ${v.removed} waiting repost${v.removed === 1 ? " was" : "s were"} made again with the changes.` : ""}`);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="ev-edit-h">
        <div className="row between"><h2 id="ev-edit-h">Edit evergreen post</h2><button className="btn sm" onClick={onClose}>Close</button></div>
        {item.mediaIds[0] && <img className="media" src={mediaPreview(item.mediaIds[0])} alt="" style={{ maxHeight: 200, objectFit: "cover", border: "2px solid var(--rule)" }} />}
        <Versions versions={versions} setVersions={setVersions} max={view.limits.maxVersions} strictPicked={strictPicked} />
        <AccountsPick accounts={accounts} picked={picked} setPicked={setPicked} notEvergreen={view.limits.notEvergreen} />
        <Rules intervalDays={intervalDays} maxRepeats={maxRepeats} setInterval={setInterval} setRepeats={setRepeats} />
        {prices && rate != null && picked.length > 0 && <div className="cost-line"><span>Each repost</span><b>about {rateMoney(rate, prices)}</b></div>}
        <small className="muted">Reposts waiting to go out are made again with your changes.</small>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row" style={{ marginTop: "auto" }}>
          <button className="btn primary" disabled={busy || !picked.length} onClick={save}>{busy ? "Saving…" : "Save"}</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </aside>
    </>
  );
}
