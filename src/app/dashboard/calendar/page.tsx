"use client";
// Calendar: posts by month, week or day, in the browser's time zone.
// Rest the pointer on a post (or tab to it) for a preview; click it for details, edit, reschedule,
// retry or cancel. Click an empty day or time slot to start a post at that time. Drag a post that
// hasn't gone out to another day or time to move it. Week and Day show the hours, with a line at
// the current time. The view and day are in the address (?view=week&date=2026-12-01).
// "Best times" tints the hours that suit the accounts (in the portfolio) best, from their past posts
// and typical times per network (see lib/bestTimes); it can be switched off and stays as left.
// "Special days" shows holidays, festivals and awareness days for the countries the workspace picked
// (see lib/specialDays), each with post ideas; it can be switched off too.
// AI month planner drafts (lib/planner) show among the posts with a dashed border: they aren't posts
// until scheduled, and open in their own panel. "AI drafts" hides them; it stays as left.
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePortfolios } from "@/lib/portfolios";
import { PortfolioNote } from "@/components/PortfolioSwitch";
import { STATUS_LABEL, canPost, useAccounts, usePosts, usePrices, type Post } from "@/lib/social";
import {
  VIEWS, VIEW_LABEL, addDays, atMinutes, composeUrl, dayKey, fmtDayLong, fmtHour, fmtTime, fromDayKey, isWaiting, layoutDay, minutesOf,
  rangeFor, sameDay, startOfDay, titleFor, type View,
} from "@/lib/calendar";
import { combine, explain, useBestTimes } from "@/lib/bestTimes";
import { PostPreview } from "@/components/calendar/PostPreview";
import { PostPanel } from "@/components/calendar/PostPanel";
import { QuickCompose } from "@/components/calendar/QuickCompose";
import { NetLogos, Thumb, postTitle } from "@/components/calendar/PostBits";
import { SpecialDayPanel } from "@/components/calendar/SpecialDayPanel";
import { DayFilters } from "@/components/calendar/DayFilters";
import { CATEGORY_ICON, CATEGORY_SHORT, useShowDays, useSpecialDays, type SpecialDay } from "@/lib/specialDays";
import { DraftPanel } from "@/components/calendar/DraftPanel";
import { asPost, draftIdOf, draftsChanged, isDraftId, patchDraft, useDrafts } from "@/lib/planner";
import { Spark, hasAi, useAiView } from "@/components/AiCaption";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Height of one hour in Week and Day, in pixels. */
const HOUR = 64;
/** A post's block in the timeline is this many minutes tall; closer posts sit side by side. */
const BLOCK_MIN = 45;
const SNAP = 15;
const VIEW_KEY = "ralvana_cal_view";
const BEST_KEY = "ralvana_cal_best";
const DRAFTS_KEY = "ralvana_cal_drafts";
/** Hours scoring at least this (of 100) are shown as best times. */
const BEST_MIN = 85;

/** The current time, updated every 30 seconds (for the "now" line and what counts as past). */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);
  return now;
}
function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 700px)");
    const f = () => setNarrow(m.matches);
    f(); m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return narrow;
}
/** The next quarter hour at least 10 minutes away. */
const nextSlot = (now = new Date()) => { const d = new Date(now.getTime() + 10 * 60_000); d.setMinutes(Math.ceil(d.getMinutes() / SNAP) * SNAP, 0, 0); return d; };

function Calendar() {
  const { current } = useAuth();
  const w = current!;
  const editor = canPost(w.role);
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const now = useNow();
  const narrow = useNarrow();

  // The view: from the address, else the last one used here, else Month (Day on a phone).
  const [stored, setStored] = useState<View | null>(null);
  useEffect(() => {
    let v: string | null = null;
    try { v = localStorage.getItem(VIEW_KEY); } catch { /* ignore */ }
    setStored(VIEWS.includes(v as View) ? (v as View) : window.matchMedia("(max-width: 700px)").matches ? "day" : "month");
  }, []);
  const fromUrl = params.get("view");
  const view: View = VIEWS.includes(fromUrl as View) ? (fromUrl as View) : stored ?? "month";
  const anchor = useMemo(() => fromDayKey(params.get("date") ?? "") ?? startOfDay(new Date()), [params]);
  const go = useCallback((v: View, d: Date) => {
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* ignore */ }
    const q = new URLSearchParams({ view: v, date: dayKey(d) });
    router.replace(`${path}?${q}`, { scroll: false });
  }, [router, path]);

  const { from, to, days } = useMemo(() => rangeFor(view, anchor), [view, anchor]);
  const { selected, portfolios } = usePortfolios();
  const { posts, error, reload } = usePosts(w.id, { from: from.toISOString(), to: to.toISOString(), portfolioId: selected?.id });
  const { drafts, reload: reloadDrafts } = useDrafts(w.id, { from: from.toISOString(), to: to.toISOString(), portfolioId: selected?.id });
  const ai = useAiView(w.id);
  const [showDrafts, setShowDrafts] = useState(true);
  useEffect(() => { try { if (localStorage.getItem(DRAFTS_KEY) === "0") setShowDrafts(false); } catch { /* ignore */ } }, []);
  const toggleDrafts = () => setShowDrafts((v) => { try { localStorage.setItem(DRAFTS_KEY, v ? "0" : "1"); } catch { /* ignore */ } return !v; });
  const { accounts, available } = useAccounts(w.id);
  const { prices } = usePrices(w.id);
  const { data: bestData } = useBestTimes(w.id, selected?.id);
  const best = useMemo(() => combine(bestData), [bestData]);
  const [showBest, setShowBest] = useState(true);
  useEffect(() => { try { if (localStorage.getItem(BEST_KEY) === "0") setShowBest(false); } catch { /* ignore */ } }, []);
  // Special days: holidays, festivals and awareness days in this view.
  const [showDays, toggleDays] = useShowDays();
  const { data: dayData, error: dayError, reload: reloadDays } = useSpecialDays(w.id, dayKey(days[0]), dayKey(days[days.length - 1]), showDays);
  const specials = useMemo(() => {
    const m = new Map<string, SpecialDay[]>();
    if (showDays) for (const d of dayData?.days ?? []) m.set(d.date, [...(m.get(d.date) ?? []), d]);
    return m;
  }, [dayData, showDays]);
  const [openDay, setOpenDay] = useState<SpecialDay | null>(null);
  const [dayFilters, setDayFilters] = useState(false);
  /** When a post for a special day would go out: its best hour, the next slot today, or null when it's past. */
  const atForDay = (key: string) => {
    const d = fromDayKey(key)!;
    if (d < startOfDay(new Date())) return null;
    if (sameDay(d, new Date())) return nextSlot();
    return atMinutes(d, bestHour(d) * 60);
  };
  const dayChip = (sd: SpecialDay) => (
    <button key={sd.id} type="button" className={`sd-chip sd-${sd.category}`} title={`${sd.name} · ${CATEGORY_SHORT[sd.category]}`}
      onClick={(e) => { e.stopPropagation(); hidePeek(); setOpenDay(sd); }} aria-label={`${sd.name}, ${CATEGORY_SHORT[sd.category]}: post ideas`}>
      <span aria-hidden="true">{CATEGORY_ICON[sd.category]}</span> <span className="x">{sd.name}</span>
    </button>
  );
  const toggleBest = () => setShowBest((v) => { try { localStorage.setItem(BEST_KEY, v ? "0" : "1"); } catch { /* ignore */ } return !v; });
  /** The best hour of a day, else 10 AM. */
  const bestHour = (d: Date) => {
    if (!best) return 10;
    let h = 10, top = -1;
    for (let i = 6; i < 23; i++) { const v = best.grid[d.getDay() * 24 + i]; if (v > top) { top = v; h = i; } }
    return h;
  };

  // Moves are shown straight away and saved in the background; if saving fails, the post goes back.
  const [moved, setMoved] = useState<Record<string, string>>({});
  const list = useMemo(() => [...(posts ?? []).filter((p) => p.status !== "cancelled"), ...(showDrafts ? (drafts ?? []).map(asPost) : [])]
    .map((p) => (moved[p.id] ? { ...p, scheduledAt: moved[p.id] } : p)), [posts, drafts, showDrafts, moved]);
  const byDay = useMemo(() => {
    const m = new Map<string, Post[]>();
    for (const p of list) { const k = dayKey(new Date(p.scheduledAt)); m.set(k, [...(m.get(k) ?? []), p]); }
    for (const l of m.values()) l.sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : 1));
    return m;
  }, [list]);
  const counts = useMemo(() => {
    const c = { scheduled: 0, published: 0, failed: 0, approval: 0, draft: 0 };
    for (const p of list) {
      if (p.status === "draft") c.draft++;
      else if (p.status === "scheduled") c.scheduled++;
      else if (p.status === "pending_approval" || p.status === "changes_requested") c.approval++;
      else if (p.status === "published") c.published++;
      else c.failed++;
    }
    return c;
  }, [list]);

  // Hover preview, detail panel, quick compose, and the message line (with Undo after a move).
  const [peek, setPeek] = useState<{ post: Post; rect: DOMRect } | null>(null);
  const peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId && !isDraftId(openId) ? list.find((p) => p.id === openId) ?? null : null;
  const openDraft = openId && isDraftId(openId) ? (drafts ?? []).find((d) => d.id === draftIdOf(openId)) ?? null : null;
  const [newAt, setNewAt] = useState<Date | null>(null);
  const [msg, setMsg] = useState<{ text: string; error?: boolean; undo?: { id: string; at: string } } | null>(null);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), msg.undo ? 10_000 : 6_000); return () => clearTimeout(t); }, [msg]);

  const showPeek = (post: Post, el: HTMLElement, delay = 140) => {
    if (peekTimer.current) clearTimeout(peekTimer.current);
    peekTimer.current = setTimeout(() => setPeek({ post, rect: el.getBoundingClientRect() }), delay);
  };
  const hidePeek = () => { if (peekTimer.current) clearTimeout(peekTimer.current); setPeek(null); };
  const openPost = (p: Post) => { hidePeek(); setOpenId(p.id); };

  const startNew = (at: Date) => {
    if (!editor) return;
    hidePeek();
    if (at.getTime() < Date.now() + 60_000) { setMsg({ text: "That time has passed. Pick a time from now on.", error: true }); return; }
    setNewAt(at);
  };

  const moveTo = async (id: string, at: Date) => {
    const p = list.find((x) => x.id === id);
    if (!p) return;
    const old = p.scheduledAt;
    if (new Date(old).getTime() === at.getTime()) return;
    if (at.getTime() < Date.now() + 60_000) { setMsg({ text: "Posts can only be moved to a time from now on.", error: true }); return; }
    setMoved((m) => ({ ...m, [id]: at.toISOString() }));
    try {
      if (isDraftId(id)) { await patchDraft(w.id, draftIdOf(id), { scheduledAt: at.toISOString() }); await reloadDrafts(); }
      else { await api(`/social/${w.id}/posts/${id}`, { method: "PATCH", body: { scheduledAt: at.toISOString() } }); await reload(); }
      setMsg({ text: `Moved to ${fmtDayLong(at)}, ${fmtTime(at)}.`, undo: { id, at: old } });
    } catch (e) {
      setMsg({ text: (e as Error).message, error: true });
    } finally {
      setMoved((m) => { const n = { ...m }; delete n[id]; return n; });
    }
  };
  const undo = async (u: { id: string; at: string }) => {
    setMsg(null);
    await moveTo(u.id, new Date(u.at));
    setMsg({ text: "Moved back." });
  };

  // Dragging: which post, and where it would land (Week and Day show the time).
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropAt, setDropAt] = useState<{ day: string; mins?: number } | null>(null);
  const dragProps = (p: Post) => (editor && isWaiting(p) && !narrow ? {
    draggable: true,
    onDragStart: (e: React.DragEvent) => { hidePeek(); setDragId(p.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", p.id); },
    onDragEnd: () => { setDragId(null); setDropAt(null); },
  } : { draggable: false });

  const step = (n: number) => go(view, view === "month" ? new Date(anchor.getFullYear(), anchor.getMonth() + n, 1) : addDays(anchor, view === "week" ? 7 * n : n));
  const today = () => go(view, startOfDay(new Date()));

  // Keyboard: ← → move through time, T today, M W D change the view, N new post.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (open || openDraft || newAt || openDay || dayFilters || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      const k = e.key.toLowerCase();
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (k === "t") today();
      else if (k === "m") go("month", anchor);
      else if (k === "w") go("week", anchor);
      else if (k === "d") go("day", anchor);
      else if (k === "n" && editor) { e.preventDefault(); startNew(nextSlot()); }
      else return;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const chipFor = (p: Post, extra = "") => (
    <button key={p.id} type="button" className={`chip s-${p.status}${extra}${dragId === p.id ? " dragging" : ""}`} {...dragProps(p)}
      onMouseEnter={(e) => showPeek(p, e.currentTarget)} onMouseLeave={hidePeek} onFocus={(e) => showPeek(p, e.currentTarget, 0)} onBlur={hidePeek}
      onClick={(e) => { e.stopPropagation(); openPost(p); }} aria-describedby={peek?.post.id === p.id ? "cal-peek" : undefined}
      aria-label={`${STATUS_LABEL[p.status]} post at ${fmtTime(p.scheduledAt)}: ${postTitle(p)}`}>
      <span className="t">{fmtTime(p.scheduledAt)}</span> <span className="x">{p.status === "draft" && <span className="draft-mark" title="AI draft, not scheduled yet"><Spark /></span>}{p.evergreen && <span className="ev-mark" title="Evergreen repost">✳</span>}{postTitle(p)}</span>
    </button>
  );

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">{selected ? `${w.name} · ${selected.name}` : w.name}</span>
          <h1>{titleFor(view, anchor)}</h1>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {editor && hasAi(ai, "planner") && <Link className="btn ai-open" href="/dashboard/planner"><Spark /> Plan a month with AI</Link>}
          {editor && <Link className="btn primary" href={composeUrl(undefined, selected?.id)}>New post →</Link>}
        </div>
      </div>

      <div className="cal-bar">
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm" onClick={() => step(-1)} aria-label={`Previous ${view}`}>←</button>
          <button className="btn sm" onClick={today}>Today</button>
          <button className="btn sm" onClick={() => step(1)} aria-label={`Next ${view}`}>→</button>
        </div>
        <div className="seg" role="group" aria-label="View">
          {VIEWS.map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => go(v, anchor)}>{VIEW_LABEL[v]}</button>)}
        </div>
        {best && view !== "month" && (
          <button type="button" className="btn sm" aria-pressed={showBest} onClick={toggleBest} title={explain(best.accounts)}>
            <span aria-hidden="true">★</span> Best times
          </button>
        )}
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn sm" aria-pressed={showDays} onClick={toggleDays} title="Holidays, festivals and special days, with post ideas">
            <span aria-hidden="true">✨</span> Special days
          </button>
          {showDays && dayData && (
            <button type="button" className="btn sm" onClick={() => setDayFilters(true)} aria-label="Choose countries and kinds of day">
              {dayData.prefs.countries.length ? dayData.prefs.countries.join(" · ") : "Worldwide"} ▾
            </button>
          )}
        </div>
        {(drafts?.length ?? 0) > 0 && (
          <button type="button" className="btn sm" aria-pressed={showDrafts} onClick={toggleDrafts} title="Drafts from the AI month planner. They aren't scheduled until you schedule them.">
            <Spark /> AI drafts
          </button>
        )}
        <div className="cal-legend" aria-label="This view">
          <span><i className="s-scheduled" /> {counts.scheduled} scheduled</span>
          <span><i className="s-published" /> {counts.published} published</span>
          {counts.approval > 0 && <span><i className="s-pending_approval" /> {counts.approval} waiting for approval</span>}
          {counts.draft > 0 && <span><i className="s-draft" /> {counts.draft} AI draft{counts.draft === 1 ? "" : "s"}</span>}
          {counts.failed > 0 && <span><i className="s-failed" /> {counts.failed} need attention</span>}
        </div>
      </div>

      <PortfolioNote what="the calendar" />
      {error && <p className="error">{error}</p>}
      {showDays && dayError && <p className="error">{dayError}</p>}
      {msg && (
        <p className={`notice${msg.error ? "" : " ok"} cal-msg`} role={msg.error ? "alert" : "status"}>
          <span>{msg.text}</span>
          {msg.undo && <button className="btn sm" onClick={() => undo(msg.undo!)}>Undo</button>}
          <button className="btn sm" aria-label="Dismiss" onClick={() => setMsg(null)}>×</button>
        </p>
      )}

      {view === "month" ? (
        <div className="cal" role="grid" aria-label="Posts by day">
          {DOW.map((d) => <div key={d} className="dow" role="columnheader">{d}</div>)}
          {days.map((d) => {
            const k = dayKey(d);
            const dayPosts = byDay.get(k) ?? [];
            const isPast = d < startOfDay(now);
            const isToday = sameDay(d, now);
            const cls = [specials.has(k) ? "has-sd" : "", d.getMonth() !== anchor.getMonth() ? "out" : "", isToday ? "today" : "", isPast ? "past" : "", editor && !isPast ? "can-add" : "", dropAt?.day === k ? "drop" : ""].join(" ");
            // A new post on this day: the next free slot today, else the day's best hour (10 AM without data).
            const newTime = () => (isToday ? nextSlot() : atMinutes(d, bestHour(d) * 60));
            return (
              <div key={k} className={cls} role="gridcell" aria-label={`${fmtDayLong(d)}: ${dayPosts.length} post${dayPosts.length === 1 ? "" : "s"}`}
                onClick={() => (narrow ? go("day", d) : !isPast && startNew(newTime()))}
                onDragOver={(e) => { if (!dragId || isPast) return; e.preventDefault(); if (dropAt?.day !== k) setDropAt({ day: k }); }}
                onDragLeave={() => setDropAt((x) => (x?.day === k ? null : x))}
                onDrop={(e) => {
                  e.preventDefault(); setDropAt(null);
                  const id = e.dataTransfer.getData("text/plain") || dragId; const p = list.find((x) => x.id === id);
                  if (p) moveTo(p.id, atMinutes(d, minutesOf(new Date(p.scheduledAt))));
                }}>
                <span className="row between" style={{ gap: 4 }}>
                  <button type="button" className="d" onClick={(e) => { e.stopPropagation(); go("day", d); }} aria-label={`Open ${fmtDayLong(d)}`}>{d.getDate()}</button>
                  {editor && !isPast && !narrow && <button type="button" className="add" onClick={(e) => { e.stopPropagation(); startNew(newTime()); }} aria-label={`New post on ${fmtDayLong(d)}`}>+</button>}
                </span>
                {(specials.get(k) ?? []).slice(0, 2).map(dayChip)}
                {(specials.get(k)?.length ?? 0) > 2 && <button type="button" className="more sd-more" onClick={(e) => { e.stopPropagation(); go("day", d); }}>+{specials.get(k)!.length - 2} special days</button>}
                {dayPosts.slice(0, 3).map((p) => chipFor(p))}
                {dayPosts.length > 3 && <button type="button" className="more" onClick={(e) => { e.stopPropagation(); go("day", d); }}>+{dayPosts.length - 3} more</button>}
              </div>
            );
          })}
        </div>
      ) : (
        <TimeGrid days={days} byDay={byDay} now={now} editor={editor} narrow={narrow} dragId={dragId} dropAt={dropAt} setDropAt={setDropAt}
          onNew={startNew} onOpen={openPost} onMove={moveTo} dragProps={dragProps} showPeek={showPeek} hidePeek={hidePeek} peekId={peek?.post.id}
          onDay={(d) => go("day", d)} single={view === "day"} best={showBest ? best?.grid ?? null : null} specials={specials} dayChip={dayChip} />
      )}

      {showDays && dayData && (
        <section className="sd-list" aria-labelledby="sd-list-h">
          <div className="row between" style={{ gap: 8 }}>
            <h2 id="sd-list-h" className="label">Special days in this {view === "month" ? "month" : view === "week" ? "week" : "day"}</h2>
            <button type="button" className="btn sm" onClick={() => setDayFilters(true)}>Countries and kinds</button>
          </div>
          {(() => {
            const inView = dayData.days.filter((sd) => view !== "month" || fromDayKey(sd.date)!.getMonth() === anchor.getMonth());
            return inView.length ? (
              <ul>
                {inView.map((sd) => (
                  <li key={`${sd.id}${sd.date}`}>
                    <button type="button" className={`sd-row sd-${sd.category}`} onClick={() => setOpenDay(sd)}>
                      <span className="mono sd-date">{fromDayKey(sd.date)!.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</span>
                      <span aria-hidden="true">{CATEGORY_ICON[sd.category]}</span>
                      <b>{sd.name}</b>
                      <span className="muted sd-blurb">{sd.blurb}</span>
                      <span className="sd-go">{sd.ideas.length} ideas →</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="muted" style={{ margin: 0 }}>Nothing for your countries here. <button type="button" className="link" onClick={() => setDayFilters(true)}>Add countries</button></p>;
          })()}
        </section>
      )}

      <p className="muted cal-hint">
        {editor ? (narrow ? "Tap a post for details, or tap an empty time to start a post there." : "Click an empty day or time to start a post. Drag a scheduled post to move it.") : "Click a post for details."}
        {!narrow && <> Keys: <kbd>←</kbd> <kbd>→</kbd> move, <kbd>T</kbd> today, <kbd>M</kbd> <kbd>W</kbd> <kbd>D</kbd> views{editor && <>, <kbd>N</kbd> new post</>}.</>}
      </p>

      {peek && !open && !openDraft && !newAt && !dragId && <PostPreview post={peek.post} anchor={peek.rect} prices={prices} />}
      {open && (
        <PostPanel post={open} accounts={accounts ?? []} firstCommentOn={available?.firstComment} workspaceId={w.id} canEdit={editor} role={w.role} prices={prices} onClose={() => setOpenId(null)}
          onChanged={(p, text, u) => { if (!p) setOpenId(null); setMsg({ text, undo: u }); reload(); }} />
      )}
      {openDay && (
        <SpecialDayPanel day={openDay} workspaceId={w.id} canEdit={editor} countries={dayData?.countries ?? {}} at={atForDay(openDay.date)} portfolioId={selected?.id} onClose={() => setOpenDay(null)} />
      )}
      {dayFilters && dayData && (
        <DayFilters workspaceId={w.id} canEdit={editor} prefs={dayData.prefs} countries={dayData.countries} categories={dayData.categories}
          onClose={() => setDayFilters(false)} onSaved={(text) => { setDayFilters(false); reloadDays(); setMsg({ text }); }} />
      )}
      {openDraft && (
        <DraftPanel draft={openDraft} workspaceId={w.id} canEdit={editor} onClose={() => setOpenId(null)}
          onChanged={(d, text) => { if (!d) { setOpenId(null); reload(); } setMsg({ text }); draftsChanged(); }} />
      )}
      {newAt && (
        <QuickCompose at={newAt} workspaceId={w.id} accounts={accounts} prices={prices} portfolios={portfolios ?? undefined} portfolio={selected}
          onClose={() => setNewAt(null)}
          onDone={(p) => { setNewAt(null); setMsg({ text: `${p.status === "pending_approval" ? "Sent for approval, for" : "Scheduled for"} ${fmtDayLong(new Date(p.scheduledAt))}, ${fmtTime(p.scheduledAt)}.` }); reload(); }} />
      )}
    </>
  );
}

type GridProps = {
  days: Date[]; byDay: Map<string, Post[]>; now: Date; editor: boolean; narrow: boolean; single: boolean;
  dragId: string | null; dropAt: { day: string; mins?: number } | null; setDropAt: (v: { day: string; mins?: number } | null) => void;
  onNew: (at: Date) => void; onOpen: (p: Post) => void; onMove: (id: string, at: Date) => void; onDay: (d: Date) => void;
  dragProps: (p: Post) => Record<string, unknown>; showPeek: (p: Post, el: HTMLElement, delay?: number) => void; hidePeek: () => void; peekId?: string;
  /** Best-time scores (168, day 0 = Sunday), or null when hidden. */
  best: number[] | null;
  /** Special days by day key, and how to show one. */
  specials: Map<string, SpecialDay[]>; dayChip: (sd: SpecialDay) => React.ReactNode;
};

/** Week and Day: an hour-by-hour timeline per day, with the current time marked. */
function TimeGrid({ days, byDay, now, editor, narrow, single, dragId, dropAt, setDropAt, onNew, onOpen, onMove, onDay, dragProps, showPeek, hidePeek, peekId, best, specials, dayChip }: GridProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [ghost, setGhost] = useState<{ day: string; mins: number } | null>(null);
  // Open at the current time when today is shown, else at 7 AM.
  const showsToday = days.some((d) => sameDay(d, now));
  const firstKey = dayKey(days[0]);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const mins = showsToday ? minutesOf(new Date()) - 90 : 7 * 60;
    el.scrollTop = Math.max(0, (mins / 60) * HOUR);
  }, [firstKey, showsToday]);

  const minsAt = (e: React.MouseEvent | React.DragEvent, el: HTMLElement) => {
    const y = e.clientY - el.getBoundingClientRect().top;
    return Math.min(24 * 60 - SNAP, Math.max(0, Math.floor((y / HOUR) * 60 / SNAP) * SNAP));
  };
  const nowMins = minutesOf(now);
  return (
    <div className={`tg${single ? " single" : ""}`} style={{ ["--hour" as string]: `${HOUR}px`, ["--cols" as string]: days.length }}>
      <div className="tg-scroll" ref={scroller}>
        <div className="tg-head">
          <span className="tg-gutter mono" aria-hidden="true">{Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop()?.replace(/_/g, " ")}</span>
          {days.map((d) => {
            const k = dayKey(d);
            const n = byDay.get(k)?.length ?? 0;
            return (
              <div key={k} className={`tg-day-h${sameDay(d, now) ? " today" : ""}`}>
                <button type="button" onClick={() => onDay(d)} disabled={single} aria-label={`Open ${fmtDayLong(d)}`}>
                  <span className="label">{d.toLocaleDateString(undefined, { weekday: "short" })}</span>
                  <span className="num">{d.getDate()}</span>
                </button>
                <span className="muted" style={{ fontSize: 12 }}>{n ? `${n} post${n === 1 ? "" : "s"}` : ""}</span>
                {specials.has(k) && <div className="tg-sd">{specials.get(k)!.slice(0, single ? 6 : 2).map(dayChip)}{!single && specials.get(k)!.length > 2 && <button type="button" className="more sd-more" onClick={() => onDay(d)}>+{specials.get(k)!.length - 2}</button>}</div>}
              </div>
            );
          })}
        </div>
        <div className="tg-body">
          <div className="tg-gutter" aria-hidden="true">
            {Array.from({ length: 24 }, (_, h) => <span key={h} style={{ top: h * HOUR }}>{h ? fmtHour(h) : ""}</span>)}
          </div>
          {days.map((d) => {
            const k = dayKey(d);
            const list = byDay.get(k) ?? [];
            const lay = layoutDay(list, BLOCK_MIN);
            const isToday = sameDay(d, now);
            const pastMins = d < startOfDay(now) ? 24 * 60 : isToday ? nowMins : 0;
            const drop = dropAt?.day === k && dropAt.mins != null ? dropAt.mins : null;
            const g = ghost?.day === k && !dragId ? ghost.mins : null;
            // Best hours of this day; the label goes on the first hour of each run.
            // At most the day's 3 strongest hours, so the tint points somewhere rather than at half the day.
            const bestHours = best ? Array.from({ length: 24 }, (_, h) => h).filter((h) => best[d.getDay() * 24 + h] >= BEST_MIN)
              .sort((a, b) => best[d.getDay() * 24 + b] - best[d.getDay() * 24 + a] || a - b).slice(0, 3).sort((a, b) => a - b) : [];
            const isBest = (mins: number) => bestHours.includes(Math.floor(mins / 60));
            return (
              <div key={k} className={`tg-col${isToday ? " today" : ""}`} role="group" aria-label={`${fmtDayLong(d)}, ${list.length} post${list.length === 1 ? "" : "s"}`}
                onMouseMove={(e) => {
                  if (!editor || (e.target as HTMLElement).closest(".tg-post")) { if (ghost) setGhost(null); return; }
                  const m = minsAt(e, e.currentTarget);
                  if (m + SNAP <= pastMins) { if (ghost) setGhost(null); return; }
                  if (ghost?.day !== k || ghost.mins !== m) setGhost({ day: k, mins: m });
                }}
                onMouseLeave={() => setGhost(null)}
                onClick={(e) => {
                  if (!editor || (e.target as HTMLElement).closest(".tg-post")) return;
                  const m = minsAt(e, e.currentTarget);
                  // Today's current quarter hour: start at the next free slot instead.
                  onNew(isToday && m <= nowMins && m + SNAP > nowMins ? atMinutes(d, Math.ceil((nowMins + 10) / SNAP) * SNAP) : atMinutes(d, m));
                }}
                onDragOver={(e) => {
                  if (!dragId) return;
                  const m = minsAt(e, e.currentTarget);
                  if (m <= pastMins) { setDropAt(null); return; }
                  e.preventDefault();
                  if (dropAt?.day !== k || dropAt.mins !== m) setDropAt({ day: k, mins: m });
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || dragId;
                  const m = minsAt(e, e.currentTarget);
                  setDropAt(null);
                  if (id) onMove(id, atMinutes(d, m));
                }}>
                {bestHours.map((h) => (
                  <div key={`b${h}`} className="tg-best" style={{ top: h * HOUR, opacity: 0.55 + 0.45 * ((best![d.getDay() * 24 + h] - BEST_MIN) / (100 - BEST_MIN)) }} aria-hidden="true">
                    {!bestHours.includes(h - 1) && <span>★ Best time</span>}
                  </div>
                ))}
                {pastMins > 0 && <div className="tg-past" style={{ height: (Math.min(pastMins, 24 * 60) / 60) * HOUR }} aria-hidden="true" />}
                {isToday && <div className="tg-now" style={{ top: (nowMins / 60) * HOUR }} aria-hidden="true"><span>{fmtTime(now)}</span></div>}
                {g != null && <div className="tg-ghost" style={{ top: (g / 60) * HOUR }} aria-hidden="true">+ {fmtTime(atMinutes(d, g))}{isBest(g) ? " · best time" : ""}</div>}
                {drop != null && <div className="tg-drop" style={{ top: (drop / 60) * HOUR }} aria-hidden="true">Move to {fmtTime(atMinutes(d, drop))}</div>}
                {list.map((p) => {
                  const at = new Date(p.scheduledAt);
                  const { col, cols } = lay.get(p.id) ?? { col: 0, cols: 1 };
                  return (
                    <button key={p.id} type="button" className={`tg-post s-${p.status}${dragId === p.id ? " dragging" : ""}`} {...dragProps(p)}
                      style={{ top: (minutesOf(at) / 60) * HOUR, height: (BLOCK_MIN / 60) * HOUR - 4, left: `calc(${(col / cols) * 100}% + 3px)`, width: `calc(${100 / cols}% - 6px)` }}
                      onMouseEnter={(e) => showPeek(p, e.currentTarget)} onMouseLeave={hidePeek} onFocus={(e) => showPeek(p, e.currentTarget, 0)} onBlur={hidePeek}
                      onClick={() => onOpen(p)} aria-describedby={peekId === p.id ? "cal-peek" : undefined}
                      aria-label={`${STATUS_LABEL[p.status]} post at ${fmtTime(at)}: ${postTitle(p)}`}>
                      <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        <span className="t">{fmtTime(at)}</span>
                        <NetLogos post={p} size={14} max={cols > 2 ? 1 : 4} />
                      </span>
                      <span className="x">{(single || narrow) && <Thumb post={p} size={20} />}{p.status === "draft" && <span className="draft-mark" title="AI draft, not scheduled yet"><Spark /></span>}{p.evergreen && <span className="ev-mark" title="Evergreen repost">✳</span>}{postTitle(p)}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function CalendarPage() { return <Suspense><Calendar /></Suspense>; }
