"use client";
// The detail panel for an AI month planner draft (Calendar and Planner page): its text for each
// network (editable), the time, the picture idea, and what can be done with it: schedule it as a
// post, finish it in Compose (needed when a network wants a picture), write it again with AI (priced
// first, from the wallet), or discard it.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { fmtDayLong, fmtTime, localInput } from "@/lib/calendar";
import { NETWORK_LABEL, TEXT_LIMIT, textLength, type Network } from "@/lib/social";
import { discardDrafts, draftNetworks, draftText, openInCompose, patchDraft, scheduleDrafts, tz, type PlanDraft } from "@/lib/planner";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Spark, hasAi, useAiView } from "@/components/AiCaption";
import { useAiTask } from "@/components/AiTools";

type Props = {
  draft: PlanDraft; workspaceId: string; canEdit: boolean;
  onClose: () => void;
  /** The changed draft (or null when it was scheduled or discarded), and a message to show. */
  onChanged: (d: PlanDraft | null, msg: string) => void;
};

const FORMAT_LABEL: Record<string, string> = { image: "Image post", carousel: "Carousel", video: "Video", text: "Text post", poll: "Poll", story: "Story" };

export function DraftPanel({ draft: d, workspaceId, canEdit, onClose, onChanged }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const nets = draftNetworks(d);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(d.title);
  const [texts, setTexts] = useState<Partial<Record<Network, string>>>({});
  const [at, setAt] = useState(localInput(new Date(d.scheduledAt)));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const [redo, setRedo] = useState(false);
  const [note, setNote] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const reset = () => { setTitle(d.title); setTexts(Object.fromEntries(nets.map((n) => [n, draftText(d, n)]))); setAt(localInput(new Date(d.scheduledAt))); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reset(); setEditing(false); setError(""); setConfirmDiscard(false); }, [d.id, d.updatedAt]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); before?.focus?.(); };
  }, [onClose]);

  const view = useAiView(workspaceId);
  const canRedo = canEdit && hasAi(view, "planner");
  const ai = useAiTask<{ draft: PlanDraft }>(workspaceId, "plan-post", { draftId: d.id, note, tz: tz() }, redo && canRedo);

  const when = new Date(d.scheduledAt);
  const past = when.getTime() < Date.now() + 60_000;
  const gone = d.accounts.filter((a) => !a.active);
  const tooLong = nets.find((n) => textLength(texts[n] ?? "", n) > TEXT_LIMIT[n]);
  const run = async (what: string, fn: () => Promise<void>) => {
    setBusy(what); setError(""); setNeedMoney(false);
    try { await fn(); }
    catch (e) { setError((e as Error).message); setNeedMoney(e instanceof ApiError && ["wallet_low", "wallet_needed", "cap_reached"].includes(e.code)); }
    finally { setBusy(""); }
  };
  const save = () => run("save", async () => {
    // The main text is the first network's; the others keep their own where they differ.
    const main = texts[nets[0]]?.trim() ?? d.text;
    const own = Object.fromEntries(nets.slice(1).map((n) => [n, texts[n]?.trim() ?? ""]).filter(([, t]) => t && t !== main));
    const r = await patchDraft(workspaceId, d.id, { title: title.trim(), text: main, texts: own });
    setEditing(false); onChanged(r, "Draft saved.");
  });
  const move = () => run("move", async () => {
    const t = new Date(at);
    if (Number.isNaN(t.getTime())) throw new Error("Pick a date and time.");
    const r = await patchDraft(workspaceId, d.id, { scheduledAt: t.toISOString() });
    onChanged(r, `Moved to ${fmtDayLong(t)}, ${fmtTime(t)}.`);
  });
  const schedule = () => run("schedule", async () => {
    const r = await scheduleDrafts(workspaceId, [d.id]);
    const res = r.results[0];
    if (!res?.ok) throw new ApiError(res?.error ?? "Couldn't schedule it.", 400, res?.code ?? "");
    onChanged(null, res.post?.status === "pending_approval" ? "Sent for approval. It goes out once it's approved." : `Scheduled for ${fmtDayLong(when)}, ${fmtTime(when)}.`);
  });
  const discard = () => run("discard", async () => { await discardDrafts(workspaceId, { ids: [d.id] }); onChanged(null, "Draft discarded."); });
  const again = async () => { const r = await ai.run(); if (r) { setRedo(false); setNote(""); onChanged(r.draft, `Written again. ${r.credits} AI credit${r.credits === 1 ? "" : "s"} used.`); } };

  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer cal-drawer" role="dialog" aria-modal="true" aria-labelledby="draft-panel-h">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="row" style={{ gap: 8 }}>
              <span className="badge draft-badge"><Spark /> AI draft</span>
              <span className="badge">{FORMAT_LABEL[d.format] ?? d.format}</span>
              {d.versions > 1 && <span className="badge">Version {d.versions}</span>}
            </span>
            <h2 id="draft-panel-h" style={{ fontSize: 22, textTransform: "uppercase", fontStretch: "125%" }}>{fmtDayLong(when)}<br /><span className="accent">{fmtTime(when)}</span></h2>
          </div>
          <button ref={closeRef} className="btn sm" onClick={onClose}>Close <span className="mono" style={{ fontSize: 11 }}>Esc</span></button>
        </div>

        <p className="notice" style={{ margin: 0 }}>Not scheduled yet. Nothing goes out and nothing is charged until you schedule it.</p>
        {past && <p className="notice" role="alert" style={{ margin: 0 }}>This time has passed. Pick a new time below before scheduling.</p>}
        {gone.length > 0 && <p className="notice" role="alert" style={{ margin: 0 }}>{gone.map((a) => a.name).join(", ")} {gone.length === 1 ? "isn't" : "aren't"} connected any more. Reconnect, or finish it in Compose.</p>}

        <section className="stack" style={{ gap: 6 }}>
          {editing ? (
            <label className="field">Title<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} /></label>
          ) : <h3 style={{ fontSize: 18 }}>{d.title}</h3>}
          {d.imageIdea && <p className="draft-idea"><b>Picture to add:</b> {d.imageIdea}</p>}
          {d.pillar && <small className="muted">Kind of post: {d.pillar}</small>}
        </section>

        <section className="stack" style={{ gap: 10 }}>
          <div className="row between"><span className="label">Text for each network</span>{canEdit && !editing && <button className="btn sm" onClick={() => setEditing(true)}>Edit</button>}</div>
          {nets.map((n) => {
            const t = editing ? texts[n] ?? "" : draftText(d, n);
            const len = textLength(t, n), max = TEXT_LIMIT[n];
            return (
              <div key={n} className="draft-net">
                <div className="row between" style={{ gap: 8 }}>
                  <span className="row" style={{ gap: 6 }}><PlatformLogo id={n} size={18} /><b>{NETWORK_LABEL[n]}</b></span>
                  <small className={len > max ? "error" : "muted"}>{len.toLocaleString()} / {max.toLocaleString()}</small>
                </div>
                {editing
                  ? <textarea rows={n === "x" || n === "bluesky" ? 3 : 5} value={t} onChange={(e) => setTexts((x) => ({ ...x, [n]: e.target.value }))} aria-label={`Text for ${NETWORK_LABEL[n]}`} />
                  : <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: "6px 0 0" }}>{t}</p>}
              </div>
            );
          })}
          {editing && (
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm primary" disabled={busy === "save" || !!tooLong || !title.trim()} onClick={save}>{busy === "save" ? "Saving…" : "Save draft"}</button>
              <button className="btn sm" onClick={() => { setEditing(false); reset(); }}>Cancel</button>
              {tooLong && <small className="error">Too long for {NETWORK_LABEL[tooLong]}.</small>}
            </div>
          )}
        </section>

        {canRedo && !editing && (
          redo ? (
            <section className="ai-box stack" aria-label="Write again with AI">
              <div className="row between">
                <span className="label" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Spark /> Write it again</span>
                <button type="button" className="btn sm" onClick={() => setRedo(false)}>Close</button>
              </div>
              <label className="field">What should change? <span className="muted">(optional)</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="More about the weekend offer, and shorter" />
              </label>
              <div className="row between" style={{ gap: 10 }}>
                <span className="cost-line" style={{ flex: 1 }} role="status">{ai.quote ? <span>Costs <b>{ai.priceText}</b></span> : ai.quoteErr ? <span className="error">{ai.quoteErr}</span> : <span className="muted">Working out the price…</span>}</span>
                <button type="button" className="btn primary" disabled={ai.busy || !ai.quote} onClick={again}>{ai.busy ? "Writing…" : "Write again"}</button>
              </div>
              {ai.quote && !ai.quote.allowed && !ai.error && <small className="error">Not enough in your wallet for this. <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></small>}
              {ai.error && <p className="error" role="alert">{ai.error}{ai.needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}
            </section>
          ) : <button type="button" className="btn sm ai-open" style={{ alignSelf: "flex-start" }} onClick={() => setRedo(true)}><Spark /> Write it again with AI</button>
        )}

        {canEdit && (
          <section className="stack" style={{ gap: 8 }}>
            <span className="label">Time</span>
            <div className="row" style={{ gap: 8 }}>
              <input className="input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Date and time" style={{ flex: 1, minWidth: 200 }} />
              <button className="btn sm" disabled={busy === "move" || at === localInput(when)} onClick={move}>{busy === "move" ? "Moving…" : "Move"}</button>
            </div>
          </section>
        )}

        <section className="stack" style={{ gap: 8 }}>
          <span className="label">Goes to {d.accounts.length} account{d.accounts.length === 1 ? "" : "s"}</span>
          <ul className="panel-accts">
            {d.accounts.map((a) => (
              <li key={a.id}>
                <PlatformLogo id={a.network} size={28} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <b style={{ overflowWrap: "anywhere" }}>{a.name}</b> <span className="muted" style={{ fontSize: 13 }}>· {NETWORK_LABEL[a.network]}</span>
                  {d.needsMedia.includes(a.network) && <div style={{ fontSize: 13 }} className="muted">Needs a picture or video: add it in Compose</div>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {error && <p className="error" role="alert">{error}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}

        {canEdit && (
          <div className="row panel-actions" style={{ gap: 8, marginTop: "auto" }}>
            {d.needsMedia.length === 0 && <button className="btn primary" disabled={!!busy || past || editing || gone.length > 0} onClick={schedule}>{busy === "schedule" ? "Scheduling…" : "Schedule it"}</button>}
            <button className={`btn${d.needsMedia.length ? " primary" : ""}`} disabled={editing} onClick={() => openInCompose(d)}>{d.needsMedia.length ? "Add a picture in Compose →" : "Open in Compose"}</button>
            {confirmDiscard
              ? <><button className="btn danger" disabled={busy === "discard"} onClick={discard}>{busy === "discard" ? "Discarding…" : "Yes, discard"}</button><button className="btn" onClick={() => setConfirmDiscard(false)}>Keep it</button></>
              : <button className="btn" onClick={() => setConfirmDiscard(true)}>Discard</button>}
          </div>
        )}
      </aside>
    </>
  );
}
