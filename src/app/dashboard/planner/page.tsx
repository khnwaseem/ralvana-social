"use client";
// AI month planner: a short brief (the business, who it's for, the goals, dates and offers, the tone,
// which accounts and how many posts a week) and the AI drafts the whole month, each post with its own
// text for every network, at the accounts' best times. The drafts show here and on the Calendar;
// nothing goes out or is charged as a post until it's scheduled. Schedule or discard them one by
// one, by selection or the whole month; drafts for Instagram, YouTube, Pinterest, TikTok or
// Snapchat need a picture, so they're finished in Compose. Writing the month is priced first in AI
// credits from the wallet (the "planner" AI task), and the page is in the menu only while it's on.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { usePortfolios } from "@/lib/portfolios";
import { NETWORK_LABEL, accountLabel, canPost, useAccounts, type Network } from "@/lib/social";
import { fmtTime } from "@/lib/calendar";
import { money, type Currency } from "@/lib/money";
import { discardDrafts, draftNetworks, draftsChanged, monthLabel, openInCompose, scheduleDrafts, tz, useDrafts, type Brief, type PlanDraft, type PlannerState } from "@/lib/planner";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Spark, hasAi, useAiView } from "@/components/AiCaption";
import { useAiTask } from "@/components/AiTools";
import { DraftPanel } from "@/components/calendar/DraftPanel";

const TONE_LABEL: Record<string, string> = { friendly: "Friendly", professional: "Professional", playful: "Playful", bold: "Bold", inspiring: "Inspiring", informative: "Informative", witty: "Witty", empathetic: "Caring" };
const FORMAT_LABEL: Record<string, string> = { image: "Image", carousel: "Carousel", video: "Video", text: "Text", poll: "Poll", story: "Story" };
const START: Brief = { about: "", audience: "", goals: "", notes: "", tone: "friendly", language: "auto", hashtags: true, emojis: true };
type Quote = { posts?: number; networks?: Network[] };

/** "Mon 7 Dec": the Monday a draft's week starts on, in the browser's time zone. */
const weekOf = (iso: string) => { const d = new Date(iso); const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); return m; };
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

export default function PlannerPage() {
  const { current, user } = useAuth();
  const w = current!;
  const editor = canPost(w.role);
  const view = useAiView(w.id);
  const on = hasAi(view, "planner");
  const { accounts } = useAccounts(w.id);
  const active = useMemo(() => (accounts ?? []).filter((a) => a.status === "active" && (a.network !== "gbp" || a.canPost !== false)), [accounts]);
  const { selected: pf } = usePortfolios();

  // The months to pick and the last brief, so the form starts filled in.
  const [state, setState] = useState<PlannerState | null>(null);
  const loadState = () => api<PlannerState>(`/social/${w.id}/plans?tz=${encodeURIComponent(tz())}`).then(setState).catch(() => null);
  useEffect(() => { loadState(); }, [w.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [brief, setBrief] = useState<Brief>(START);
  const [month, setMonth] = useState("");
  const [perWeek, setPerWeek] = useState(3);
  const [chosen, setChosen] = useState<string[]>([]);
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    if (filled || !state || !accounts) return;
    setFilled(true);
    const ok = (ids: string[]) => ids.filter((id) => active.some((a) => a.id === id));
    if (state.last) {
      setBrief({ ...START, ...state.last.brief });
      setPerWeek(state.last.perWeek);
    }
    // Next month by default (this one is often half gone), else this one.
    setMonth(state.months[1] ?? state.months[0] ?? "");
    const fromPf = pf ? ok(pf.accountIds) : [];
    const fromLast = state.last ? ok(state.last.accountIds) : [];
    setChosen(fromPf.length ? fromPf : fromLast.length ? fromLast : active.filter((a) => !["youtube", "tiktok", "snapchat"].includes(a.network)).slice(0, 4).map((a) => a.id));
  }, [state, accounts, active, filled, pf]);
  const set = (p: Partial<Brief>) => setBrief((b) => ({ ...b, ...p }));
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const body = { ...brief, month, perWeek, accountIds: chosen, tz: tz() };
  const ready = on && editor && !!brief.about.trim() && !!month && chosen.length > 0;
  const t = useAiTask<{ drafts: PlanDraft[]; missing: number; month: string }>(w.id, "planner", body, ready);
  const q = t.quote as (typeof t.quote & Quote) | null;
  const [made, setMade] = useState("");

  // The drafts for the month picked.
  const { drafts, error: draftsError, reload } = useDrafts(month ? w.id : undefined, { month });
  const [openId, setOpenId] = useState<string | null>(null);
  const open = drafts?.find((d) => d.id === openId) ?? null;
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => { setPicked([]); }, [month]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const changed = (text: string, error = false) => { setMsg({ text, error }); draftsChanged(); loadState(); };

  const generate = async () => {
    setMade(""); setMsg(null);
    const r = await t.run();
    if (!r) return;
    const paid = `${r.credits} AI credit${r.credits === 1 ? "" : "s"}${r.chargedMinor > 0 ? ` (${money(r.chargedMinor, r.currency as Currency)})` : ""} used`;
    setMade(`${r.drafts.length} drafts written for ${monthLabel(r.month)}. ${paid}.${r.missing ? ` ${r.missing} couldn't be written this time and weren't charged; plan again to fill the gaps.` : ""}`);
    reload(); loadState();
    document.getElementById("drafts")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const list = drafts ?? [];
  const sel = list.filter((d) => picked.includes(d.id));
  const schedulable = sel.filter((d) => !d.needsMedia.length && new Date(d.scheduledAt).getTime() > Date.now() + 60_000);
  const scheduleSel = async (ids: string[]) => {
    setBusy("schedule"); setMsg(null);
    try {
      const r = await scheduleDrafts(w.id, ids);
      const waits = r.results.filter((x) => x.post?.status === "pending_approval").length;
      const bad = r.results.filter((x) => !x.ok);
      changed([
        r.scheduled ? `Scheduled ${r.scheduled} post${r.scheduled === 1 ? "" : "s"}${waits ? ` (${waits} waiting for approval)` : ""}.` : "",
        bad.length ? `${bad.length} couldn't be scheduled: ${bad[0].error}` : "",
      ].filter(Boolean).join(" "), bad.length > 0 && !r.scheduled);
      setPicked((p) => p.filter((id) => bad.some((b) => b.id === id)));
    } catch (e) { setMsg({ text: (e as Error).message, error: true }); }
    finally { setBusy(""); }
  };
  const discardSel = async (body: { ids: string[] } | { month: string }) => {
    setBusy("discard"); setMsg(null);
    try { const r = await discardDrafts(w.id, body); changed(`Discarded ${r.discarded} draft${r.discarded === 1 ? "" : "s"}.`); setPicked([]); setConfirmAll(false); }
    catch (e) { setMsg({ text: (e as Error).message, error: true }); }
    finally { setBusy(""); }
  };

  const weeks = useMemo(() => {
    const m = new Map<string, PlanDraft[]>();
    for (const d of list) { const k = weekOf(d.scheduledAt).toDateString(); m.set(k, [...(m.get(k) ?? []), d]); }
    return [...m.entries()];
  }, [list]);
  const needPic = list.filter((d) => d.needsMedia.length).length;

  if (!user) return null;
  return (
    <div className="stack" style={{ gap: 24, maxWidth: 980 }}>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">{pf ? `${w.name} · ${pf.name}` : w.name}</span>
          <h1>AI month <span className="accent">planner</span></h1>
        </div>
        <Link className="btn" href={`/dashboard/calendar?view=month&date=${month || new Date().toISOString().slice(0, 7)}-01`}>See on the Calendar →</Link>
      </div>
      <p className="muted" style={{ margin: 0, maxWidth: 680 }}>Tell the AI about your business and it drafts a whole month of posts, each with its own text for every network, at the times your accounts do best. Drafts don&apos;t go out until you schedule them.</p>

      {!editor ? <p className="notice">Your role can view the drafts but not plan or schedule them.</p>
        : !view ? <p className="muted">Loading…</p>
        : !on ? <p className="notice">The AI month planner isn&apos;t available in this workspace right now.{list.length ? " You can still schedule or discard the drafts below." : ""}</p>
        : !active.length ? <p className="notice">Connect a social account first. <Link className="link" href="/dashboard/settings">Connect accounts</Link></p>
        : (
          <section className="card stack plan-brief" aria-labelledby="brief-h" style={{ gap: 16 }}>
            <div className="row between">
              <h2 id="brief-h" className="row" style={{ gap: 8, fontSize: 20 }}><span className="step-n">1</span> Your brief</h2>
              {state?.last && <small className="muted">Filled in from your last plan</small>}
            </div>

            <div className="plan-grid">
              <label className="field">Month
                <select value={month} onChange={(e) => setMonth(e.target.value)}>
                  {(state?.months ?? []).map((m, i) => <option key={m} value={m}>{monthLabel(m)}{i === 0 && state?.months[0] === new Date().toISOString().slice(0, 7) ? " (rest of it)" : ""}{state?.counts[m] ? ` · ${state.counts[m]} drafts` : ""}</option>)}
                </select>
              </label>
              <label className="field">Posts a week
                <select value={perWeek} onChange={(e) => setPerWeek(Number(e.target.value))}>
                  {Array.from({ length: state?.maxPerWeek ?? 14 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 7 ? "7 (one a day)" : n === 14 ? "14 (two a day)" : n}</option>)}
                </select>
              </label>
              <label className="field">Tone
                <select value={brief.tone} onChange={(e) => set({ tone: e.target.value })}>{view.tones.map((x) => <option key={x} value={x}>{TONE_LABEL[x] ?? x}</option>)}</select>
              </label>
              <label className="field">Language
                <select value={brief.language} onChange={(e) => set({ language: e.target.value })}>{view.languages.map((l) => <option key={l} value={l}>{l === "auto" ? "Same as my brief" : l}</option>)}</select>
              </label>
            </div>

            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ marginBottom: 8 }}>Accounts <span className="muted">· every draft goes to all of them, with its own text for each network</span></legend>
              <div className="plan-accts">
                {active.map((a) => (
                  <label key={a.id} className={`plan-acct${chosen.includes(a.id) ? " on" : ""}`}>
                    <input type="checkbox" checked={chosen.includes(a.id)} onChange={() => toggle(a.id)} />
                    <PlatformLogo id={a.network} size={22} />
                    <span className="nm">{accountLabel(a)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="field">What does the business do? <span className="muted" style={{ fontWeight: 400 }}>(required)</span>
              <textarea rows={3} value={brief.about} onChange={(e) => set({ about: e.target.value })} maxLength={1500} placeholder="A family sweet shop in Hyderabad since 1985. Kaju katli, laddoos and gift boxes; we deliver across the city." />
            </label>
            <div className="plan-grid two">
              <label className="field">Who is it for?
                <input value={brief.audience} onChange={(e) => set({ audience: e.target.value })} maxLength={400} placeholder="Families and office teams in Hyderabad" />
              </label>
              <label className="field">Goals this month
                <input value={brief.goals} onChange={(e) => set({ goals: e.target.value })} maxLength={400} placeholder="More gift-box orders, more followers" />
              </label>
            </div>
            <label className="field">Dates, offers and events <span className="muted" style={{ fontWeight: 400 }}>(optional)</span>
              <textarea rows={2} value={brief.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={1500} placeholder="New Year boxes from 26 Dec. 15% off orders over ₹2,000 until 31 Dec. Closed on 25 Dec." />
            </label>
            <div className="row" style={{ gap: 18 }}>
              <label className="check"><input type="checkbox" checked={brief.hashtags} onChange={(e) => set({ hashtags: e.target.checked })} /> Hashtags</label>
              <label className="check"><input type="checkbox" checked={brief.emojis} onChange={(e) => set({ emojis: e.target.checked })} /> Emojis</label>
            </div>

            {(state?.counts[month] ?? 0) > 0 && <p className="notice" style={{ margin: 0 }}>{monthLabel(month)} already has {state!.counts[month]} draft{state!.counts[month] === 1 ? "" : "s"}. New ones are added to them; discard the old ones below for a fresh plan.</p>}
            <div className="row between" style={{ gap: 10 }}>
              <span className="cost-line" style={{ flex: 1 }} role="status">
                {!brief.about.trim() ? <span className="muted">Say what the business does.</span>
                  : !chosen.length ? <span className="muted">Pick at least one account.</span>
                  : q ? <span>{q.posts ? <>{q.posts} posts for {(q.networks ?? []).map((n) => NETWORK_LABEL[n]).join(", ")} · </> : null}Costs <b>{t.priceText}</b></span>
                  : t.quoteErr ? <span className="error">{t.quoteErr}</span> : <span className="muted">Working out the price…</span>}
              </span>
              <button type="button" className="btn primary" disabled={t.busy || !q || !ready} onClick={generate}><Spark /> {t.busy ? "Writing your month…" : `Plan ${month ? monthLabel(month).split(" ")[0] : "the month"}`}</button>
            </div>
            {t.busy && <p className="muted" role="status" style={{ margin: 0 }}>Writing about a week at a time. This can take up to a minute; keep this page open.</p>}
            {q && !q.allowed && !t.error && <small className="error">Not enough in your wallet for this. <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></small>}
            {t.error && <p className="error" role="alert">{t.error}{t.needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}
            <small className="muted">Paid in AI credits from your wallet: you see the price first and pay only for what the AI writes. Scheduled posts are charged like any other post.</small>
          </section>
        )}

      <section id="drafts" className="stack" aria-labelledby="drafts-h" style={{ gap: 14 }}>
        <div className="row between" style={{ gap: 10 }}>
          <h2 id="drafts-h" className="row" style={{ gap: 8, fontSize: 20 }}><span className="step-n">2</span> Review {month ? monthLabel(month) : "the drafts"}</h2>
          {list.length > 0 && <span className="muted" style={{ fontSize: 14 }}>{list.length} draft{list.length === 1 ? "" : "s"}{needPic ? ` · ${needPic} need${needPic === 1 ? "s" : ""} a picture` : ""}</span>}
        </div>
        {made && <p className="notice ok" role="status" style={{ margin: 0 }}>{made}</p>}
        {msg && <p className={`notice${msg.error ? "" : " ok"}`} role={msg.error ? "alert" : "status"} style={{ margin: 0 }}>{msg.text}</p>}
        {draftsError && <p className="error">{draftsError}</p>}

        {drafts && !list.length && <p className="muted">No drafts for {monthLabel(month)} yet.{on && editor ? " Fill in the brief above and press Plan." : ""}</p>}

        {list.length > 0 && editor && (
          <div className="plan-bar">
            <label className="check"><input type="checkbox" checked={picked.length === list.length} ref={(el) => { if (el) el.indeterminate = picked.length > 0 && picked.length < list.length; }} onChange={(e) => setPicked(e.target.checked ? list.map((d) => d.id) : [])} /> Select all</label>
            <button className="btn sm primary" disabled={!schedulable.length || !!busy} onClick={() => scheduleSel(schedulable.map((d) => d.id))}>{busy === "schedule" ? "Scheduling…" : `Schedule ${schedulable.length || ""} selected`.replace("  ", " ")}</button>
            <button className="btn sm" disabled={!sel.length || !!busy} onClick={() => discardSel({ ids: sel.map((d) => d.id) })}>Discard selected</button>
            <span style={{ flex: 1 }} />
            {confirmAll
              ? <span className="row" style={{ gap: 6 }}><small>Discard all {list.length}?</small><button className="btn sm danger" disabled={!!busy} onClick={() => discardSel({ month })}>Yes, discard all</button><button className="btn sm" onClick={() => setConfirmAll(false)}>Keep</button></span>
              : <button className="btn sm" onClick={() => setConfirmAll(true)}>Discard the whole month</button>}
            {sel.length > schedulable.length && <small className="muted" style={{ flexBasis: "100%" }}>{sel.length - schedulable.length} selected need a picture (or a new time), so they&apos;re left for Compose.</small>}
          </div>
        )}

        {weeks.map(([k, ds]) => (
          <div key={k} className="stack" style={{ gap: 8 }}>
            <span className="label">Week of {weekOf(ds[0].scheduledAt).toLocaleDateString(undefined, { day: "numeric", month: "long" })}</span>
            <ul className="plan-list">
              {ds.map((d) => {
                const past = new Date(d.scheduledAt).getTime() < Date.now() + 60_000;
                return (
                  <li key={d.id} className={`plan-row${picked.includes(d.id) ? " on" : ""}`}>
                    {editor && <input type="checkbox" aria-label={`Select ${d.title}`} checked={picked.includes(d.id)} onChange={() => setPicked((p) => (p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id]))} />}
                    <div className="plan-when mono"><b>{fmtDay(d.scheduledAt)}</b><span>{fmtTime(d.scheduledAt)}</span></div>
                    <button type="button" className="plan-body" onClick={() => setOpenId(d.id)}>
                      <span className="row" style={{ gap: 8 }}>
                        <b className="plan-title">{d.title}</b>
                        <span className="net-logos" aria-hidden="true">{draftNetworks(d).map((n) => <PlatformLogo key={n} id={n} size={16} />)}</span>
                      </span>
                      <span className="plan-text">{d.text}</span>
                      <span className="row" style={{ gap: 6 }}>
                        <span className="badge">{FORMAT_LABEL[d.format] ?? d.format}</span>
                        {d.needsMedia.length > 0 && <span className="badge amber">Needs a picture</span>}
                        {past && <span className="badge amber">Time passed</span>}
                        {d.versions > 1 && <span className="badge">Rewritten</span>}
                      </span>
                    </button>
                    {editor && (
                      <div className="plan-acts">
                        {d.needsMedia.length || past
                          ? <button className="btn sm" onClick={() => (past ? setOpenId(d.id) : openInCompose(d))}>{past ? "Pick a time" : "Add picture →"}</button>
                          : <button className="btn sm primary" disabled={!!busy} onClick={() => scheduleSel([d.id])}>Schedule</button>}
                        <button className="btn sm" onClick={() => setOpenId(d.id)}>Edit</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>

      {open && (
        <DraftPanel draft={open} workspaceId={w.id} canEdit={editor} onClose={() => setOpenId(null)}
          onChanged={(d, text) => { if (!d) setOpenId(null); changed(text); }} />
      )}
    </div>
  );
}
