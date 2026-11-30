"use client";
// Smart reposting (Evergreen page): Ralvana finds your best old posts from how they did on each network
// (against that account's own average) and suggests them for the evergreen queue, or adds a few a week
// by itself. Posts about a date or an offer are left out (with the reason). An AI-written second version
// can go in with each one, so followers see something fresh and X and LinkedIn take it.
import { useCallback, useEffect, useState } from "react";
import { PlatformLogo } from "@/components/PlatformLogo";
import {
  addSmart, dismissSmart, fmtScore, getSmart, monthsLabel, saveSmart, scanSmart,
  type SmartRow, type SmartSettings, type SmartView,
} from "@/lib/evergreen";
import { NETWORK_LABEL, accountLabel, type Network, type SocialAccount } from "@/lib/social";

const snippet = (t: string, n = 180) => { const s = t.replace(/\s+/g, " ").trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const SCORE_LABEL: Record<number, string> = { 1: "Better than average", 1.5: "1.5× the average", 2: "Twice the average", 3: "3× the average" };
function ago(iso: string) {
  const d = Math.max(0, (Date.now() - Date.parse(iso)) / 864e5);
  if (d < 1 / 24) return "just now";
  if (d < 1) return `${Math.round(d * 24)} hour${Math.round(d * 24) === 1 ? "" : "s"} ago`;
  if (d < 45) return `${Math.round(d)} day${Math.round(d) === 1 ? "" : "s"} ago`;
  const m = Math.round(d / 30);
  return m < 12 ? `${m} months ago` : `${Math.round(m / 12) === 1 ? "a year" : `${Math.round(m / 12)} years`} ago`;
}
const numbers = (a: SmartRow["accounts"][number]) => [
  a.likes != null && `${a.likes.toLocaleString()} like${a.likes === 1 ? "" : "s"}`,
  a.comments ? `${a.comments.toLocaleString()} comment${a.comments === 1 ? "" : "s"}` : null,
  a.shares ? `${a.shares.toLocaleString()} share${a.shares === 1 ? "" : "s"}` : null,
  a.views ? `${a.views.toLocaleString()} views` : null,
].filter(Boolean).join(" · ") || `${a.engagement.toLocaleString()} engagement`;

export function SmartRepost({ workspaceId, canEdit, accounts, notEvergreen, onQueueChanged }: {
  workspaceId: string; canEdit: boolean; accounts: SocialAccount[]; notEvergreen: Partial<Record<Network, string>>; onQueueChanged: () => void;
}) {
  const [view, setView] = useState<SmartView | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [ai, setAi] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    try { const v = await getSmart(workspaceId); setView(v); setOpen(!v.settings.on && !v.scan); } catch (e) { setError((e as Error).message); }
  }, [workspaceId]);
  useEffect(() => { load(); }, [load]);

  if (!view) return <section className="card stack" id="smart"><h2>Smart reposting</h2>{error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>}</section>;
  const s = view.settings;
  const run = async (what: string, fn: () => Promise<void>) => { setBusy(what); setError(""); setMsg(""); try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(""); } };
  const scan = () => run("scan", async () => {
    const v = await scanSmart(workspaceId);
    setView(v);
    const n = v.scan?.suggestions.length ?? 0;
    setMsg(n ? `Found ${n} post${n === 1 ? "" : "s"} worth reposting.` : "Checked. Nothing new is ready to repost right now.");
  });
  const add = (row: SmartRow) => run(`add:${row.postId}`, async () => {
    const v = await addSmart(workspaceId, row.postId, { aiReword: !!ai[row.postId] });
    setView(v);
    setMsg(`Added to the evergreen queue${v.aiVersion.made ? " with a fresh AI version" : ""}.${v.aiVersion.note ? ` ${v.aiVersion.note}` : ""}${v.evergreenOn ? "" : " Switch evergreen reposts on above so it goes out."}`);
    onQueueChanged();
  });
  const dismiss = (row: SmartRow) => run(`dismiss:${row.postId}`, async () => { setView(await dismissSmart(workspaceId, row.postId)); setMsg("Left out. It won't be suggested again."); });
  const status = !s.on ? "Off" : s.mode === "auto" ? "Adds by itself" : "Suggests";
  const sug = view.scan?.suggestions ?? [];
  const left = view.scan?.leftOut ?? [];

  return (
    <section className="card stack sm-card" id="smart">
      <div className="row between" style={{ alignItems: "center" }}>
        <span className="row" style={{ gap: 10, alignItems: "center" }}>
          <h2>Smart reposting</h2>
          <span className={`badge ${!s.on ? "" : s.mode === "auto" ? "dark" : "teal"}`}>{status}</span>
        </span>
        <span className="row" style={{ gap: 8 }}>
          {canEdit && <button className="btn sm" disabled={!!busy} onClick={scan}>{busy === "scan" ? "Checking…" : view.scan ? "Check again" : "Find my best posts"}</button>}
          <button className="btn sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide settings" : "Settings"}</button>
        </span>
      </div>
      <p className="muted" style={{ margin: 0, maxWidth: 760 }}>
        Ralvana looks at how your posts did on each network over the last year and finds the ones that did best for that account. Suggest them to you, or let it add a few a week to the evergreen queue by itself. They go out in your evergreen slots, charged like any post.
      </p>
      {s.on && s.mode === "auto" && !view.evergreenOn && <p className="ev-warn" style={{ margin: 0 }}>Evergreen reposts are off, so posts added here wait. Switch them on in Time slots above.</p>}
      {msg && <p className="notice ok" role="status" style={{ margin: 0 }}>{msg}</p>}
      {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}

      {open && <Settings key={JSON.stringify(s)} view={view} canEdit={canEdit} accounts={accounts} notEvergreen={notEvergreen} workspaceId={workspaceId}
        onSaved={(v) => { setView(v); setOpen(false); setMsg(v.settings.on ? `Saved. ${v.settings.mode === "auto" ? `Smart reposting adds up to ${v.settings.maxPerWeek} a week by itself.` : "You'll get a note in the bell when new best posts are found."}${v.result?.added ? ` ${v.result.added} added just now.` : ""}` : "Saved. Smart reposting is off."); if (v.result?.added) onQueueChanged(); }}
        onError={setError} />}

      {view.scan && (
        <div className="sm-meta">
          <span>Checked {ago(view.scan.at)}{s.on && s.nextScanAt ? ` · next check ${new Date(s.nextScanAt).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}` : ""}</span>
          <span>Older than {monthsLabel(s.minAgeDays)} · {SCORE_LABEL[s.minScore] ?? fmtScore(s.minScore)}{s.mode === "auto" && s.on ? ` · ${view.addedThisWeek} of ${s.maxPerWeek} added this week` : ""}</span>
        </div>
      )}

      {!view.scan ? (
        <div className="ev-empty">
          <p style={{ margin: 0 }}><b>See which old posts did best.</b> It takes a few seconds and costs nothing. Only posts made through Ralvana can be reposted.</p>
          {canEdit && <button className="btn primary" disabled={!!busy} onClick={scan}>{busy === "scan" ? "Checking…" : "Find my best posts"}</button>}
        </div>
      ) : sug.length === 0 ? (
        <div className="ev-empty">
          <p style={{ margin: 0 }}><b>Nothing to suggest right now.</b> {view.scan.tooNew ? `${view.scan.tooNew} good post${view.scan.tooNew === 1 ? " is" : "s are"} newer than ${monthsLabel(s.minAgeDays)} and will show up later. ` : ""}Try a lower bar or younger posts in Settings.</p>
        </div>
      ) : (
        <ul className="sm-list">
          {sug.map((r) => <Row key={r.postId} row={r} canEdit={canEdit} busy={busy} aiOn={view.ai.rewrite} ai={!!ai[r.postId] } setAi={(v) => setAi({ ...ai, [r.postId]: v })} onAdd={() => add(r)} onDismiss={() => dismiss(r)} />)}
        </ul>
      )}
      {view.scan && sug.length > 0 && view.scan.tooNew > 0 && <small className="muted">{view.scan.tooNew} more good post{view.scan.tooNew === 1 ? " is" : "s are"} newer than {monthsLabel(s.minAgeDays)}, so {view.scan.tooNew === 1 ? "it waits" : "they wait"} for now.</small>}

      {left.length > 0 && (
        <details className="sm-left">
          <summary>{left.length} good post{left.length === 1 ? "" : "s"} left out: {left.length === 1 ? "it talks" : "they talk"} about a date, a deadline or a festival</summary>
          <ul className="sm-list">
            {left.map((r) => <Row key={r.postId} row={r} canEdit={canEdit} busy={busy} aiOn={view.ai.rewrite} ai={!!ai[r.postId]} setAi={(v) => setAi({ ...ai, [r.postId]: v })} onAdd={() => add(r)} onDismiss={() => dismiss(r)} anyway />)}
          </ul>
        </details>
      )}
      {view.scan && view.scan.noData.length > 0 && (
        <small className="muted">
          No post numbers yet from {view.scan.noData.map((a) => `${a.name} (${NETWORK_LABEL[a.network] ?? a.network})`).join(", ")}, so posts that only went there can&apos;t be ranked. Posts that also went to an account with numbers can still be reposted there.
        </small>
      )}
    </section>
  );
}

function Row({ row: r, canEdit, busy, aiOn, ai, setAi, onAdd, onDismiss, anyway = false }: {
  row: SmartRow; canEdit: boolean; busy: string; aiOn: boolean; ai: boolean; setAi: (v: boolean) => void; onAdd: () => void; onDismiss: () => void; anyway?: boolean;
}) {
  const p = r.post;
  const strict = p.targets.some((t) => t.network === "x" || t.network === "linkedin");
  return (
    <li className="sm-row">
      {p.mediaUrls[0] ? <img className="thumb" src={p.mediaUrls[0]} alt="" /> : <span className="thumb ev-thumb" aria-hidden="true">✳</span>}
      <div className="stack" style={{ gap: 6, minWidth: 0 }}>
        <span className="row" style={{ gap: 6, alignItems: "center" }}>
          <span className="sm-score" title="How this post did against the account's average post">{fmtScore(r.score)} <small>your average</small></span>
          {p.targets.map((t) => <span key={t.accountId} title={`${t.name} · ${NETWORK_LABEL[t.network]}`}><PlatformLogo id={t.network} size={18} /></span>)}
          <span className="mono muted" style={{ fontSize: 12 }}>Posted {ago(r.postedAt)}</span>
        </span>
        <p className="text" style={{ margin: 0 }}>{snippet(p.text) || <span className="muted">Image only</span>}</p>
        <span className="sm-nums">
          {r.accounts.map((a) => <span key={a.accountId}><PlatformLogo id={a.network} size={14} /> {numbers(a)}</span>)}
        </span>
        {r.reason && <small className="ev-warn">Left out: it {r.reason}. Add it only if it still makes sense.</small>}
        {canEdit && aiOn && p.text && (
          <label className="sm-ai">
            <input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} />
            <span>Write a fresh version with AI <span className="muted">(uses AI credits{strict ? "; lets X and LinkedIn take it again" : ""})</span></span>
          </label>
        )}
      </div>
      {canEdit && (
        <div className="ev-actions">
          <button className="btn sm primary" disabled={!!busy} onClick={onAdd}>{busy === `add:${r.postId}` ? (ai ? "Writing…" : "Adding…") : anyway ? "Add anyway" : "Add to evergreen"}</button>
          <button className="btn sm" disabled={!!busy} onClick={onDismiss}>{busy === `dismiss:${r.postId}` ? "…" : "Not this one"}</button>
        </div>
      )}
    </li>
  );
}

function Settings({ view, canEdit, accounts, notEvergreen, workspaceId, onSaved, onError }: {
  view: SmartView; canEdit: boolean; accounts: SocialAccount[]; notEvergreen: Partial<Record<Network, string>>; workspaceId: string;
  onSaved: (v: SmartView) => void; onError: (m: string) => void;
}) {
  const s = view.settings, L = view.limits;
  const [f, setF] = useState<Omit<SmartSettings, "lastScanAt" | "nextScanAt">>({ on: s.on, mode: s.mode, minAgeDays: s.minAgeDays, minScore: s.minScore, gapDays: s.gapDays, maxRepeats: s.maxRepeats, maxPerWeek: s.maxPerWeek, excludeDated: s.excludeDated, aiReword: s.aiReword, accountIds: s.accountIds });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF({ ...f, [k]: v });
  const usable = accounts.filter((a) => !notEvergreen[a.network]);
  const save = async () => {
    setBusy(true); onError("");
    try { onSaved(await saveSmart(workspaceId, { ...f, aiReword: f.aiReword && view.ai.rewrite })); } catch (e) { onError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="sm-settings stack">
      <label className="switch-row ev-switch">
        <input type="checkbox" checked={f.on} disabled={!canEdit} onChange={(e) => set("on", e.target.checked)} />
        <span><b>Check my best posts every week</b><br /><span className="muted" style={{ fontSize: 13.5 }}>Owners and admins get a note in the bell when there are new ones.</span></span>
      </label>
      <div className="seg" role="group" aria-label="What to do with them">
        <button type="button" aria-pressed={f.mode === "suggest"} disabled={!canEdit} onClick={() => set("mode", "suggest")}>Suggest them to me</button>
        <button type="button" aria-pressed={f.mode === "auto"} disabled={!canEdit} onClick={() => set("mode", "auto")}>Add them by themselves</button>
      </div>
      <div className="grid2" style={{ gap: 12 }}>
        <label className="field">Posts older than
          <select className="input" value={f.minAgeDays} disabled={!canEdit} onChange={(e) => set("minAgeDays", Number(e.target.value))}>{L.ages.map((n) => <option key={n} value={n}>{monthsLabel(n)}</option>)}</select>
          <small>So followers don&apos;t see it again too soon.</small>
        </label>
        <label className="field">That did at least
          <select className="input" value={f.minScore} disabled={!canEdit} onChange={(e) => set("minScore", Number(e.target.value))}>{L.scores.map((n) => <option key={n} value={n}>{SCORE_LABEL[n] ?? fmtScore(n)}</option>)}</select>
          <small>Likes, comments and shares, against that account&apos;s average post.</small>
        </label>
        <label className="field">Repost each one at most every
          <select className="input" value={f.gapDays} disabled={!canEdit} onChange={(e) => set("gapDays", Number(e.target.value))}>{L.gaps.map((n) => <option key={n} value={n}>{n} days</option>)}</select>
        </label>
        <label className="field">Stop after
          <select className="input" value={f.maxRepeats} disabled={!canEdit} onChange={(e) => set("maxRepeats", Number(e.target.value))}>{L.repeats.map((n) => <option key={n} value={n}>{n === 0 ? "No limit" : `${n} repost${n === 1 ? "" : "s"}`}</option>)}</select>
        </label>
        {f.mode === "auto" && (
          <label className="field">Add at most
            <select className="input" value={f.maxPerWeek} disabled={!canEdit} onChange={(e) => set("maxPerWeek", Number(e.target.value))}>{Array.from({ length: L.perWeek.max - L.perWeek.min + 1 }, (_, i) => L.perWeek.min + i).map((n) => <option key={n} value={n}>{n} post{n === 1 ? "" : "s"} a week</option>)}</select>
            <small>The best ones first.</small>
          </label>
        )}
      </div>
      <label className="switch-row">
        <input type="checkbox" checked={f.excludeDated} disabled={!canEdit} onChange={(e) => set("excludeDated", e.target.checked)} />
        <span style={{ fontSize: 14 }}><b>Leave out posts about a date or an offer</b><br /><span className="muted">“Sale ends tonight”, a festival, an event date or a year. They are shown apart so you can still add one.</span></span>
      </label>
      <label className="switch-row" title={view.ai.rewrite ? undefined : "AI rewriting isn't switched on for this workspace."}>
        <input type="checkbox" checked={f.aiReword && view.ai.rewrite} disabled={!canEdit || !view.ai.rewrite} onChange={(e) => set("aiReword", e.target.checked)} />
        <span style={{ fontSize: 14 }}><b>Write a fresh version with AI</b>{!view.ai.rewrite && <span className="badge" style={{ marginLeft: 6 }}>AI is off</span>}<br /><span className="muted">When a post is added by itself, the AI rewrites it in the same voice, so followers see something new. X and LinkedIn refuse exact repeats, so without a new version they get each post only once. Uses AI credits from your wallet.</span></span>
      </label>
      <div className="stack" style={{ gap: 6 }}>
        <span className="label">Accounts {f.accountIds.length ? `(${f.accountIds.length} chosen)` : "(all)"}</span>
        <div className="sm-accs">
          {usable.map((a) => {
            const on = !f.accountIds.length || f.accountIds.includes(a.id);
            return (
              <button key={a.id} type="button" aria-pressed={on} disabled={!canEdit} className="sm-acc"
                onClick={() => {
                  const cur = f.accountIds.length ? f.accountIds : usable.map((x) => x.id);
                  const next = on ? cur.filter((x) => x !== a.id) : [...cur, a.id];
                  set("accountIds", next.length === usable.length ? [] : next);
                }}>
                <PlatformLogo id={a.network} size={18} /> {accountLabel(a)}
              </button>
            );
          })}
        </div>
        <small className="muted">Posts are only reposted to the accounts they first went to. YouTube, Pinterest and TikTok need choices per post, so they aren&apos;t here.</small>
      </div>
      <div className="ev-price">
        <b>What it costs</b>
        <span>Finding your best posts is free. Each repost is charged like any other post when it goes out, from your wallet, and the evergreen queue checks the wallet before scheduling it.</span>
      </div>
      {canEdit && (
        <div className="row">
          <button className="btn primary" disabled={busy} onClick={save}>{busy ? "Saving…" : f.on && !s.on ? "Switch on and save" : "Save"}</button>
        </div>
      )}
    </div>
  );
}
