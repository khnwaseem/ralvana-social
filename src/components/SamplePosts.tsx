"use client";
// Ready-made posts to start from, grouped by kind of business. Picking one either opens Compose with it
// (Home, Get started) or puts its text in the post being written (Compose).
import { useEffect, useState } from "react";
import { SAMPLES, SAMPLE_KINDS, placeholders, saveKind, savedKind, takeSampleHint, type Sample, type SampleKind } from "@/lib/onboarding";

export function SamplePosts({ onPick, pickLabel = "Use this", compact = false }: { onPick: (s: Sample) => void; pickLabel?: string; compact?: boolean }) {
  const [kind, setKind] = useState<SampleKind>(() => savedKind() ?? "shop");
  const choose = (k: SampleKind) => { setKind(k); saveKind(k); };
  const list = SAMPLES.filter((s) => s.kind === kind);
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="row" role="group" aria-label="Kind of business" style={{ gap: 8 }}>
        {SAMPLE_KINDS.map((k) => (
          <button key={k.id} type="button" className="chip-btn" aria-pressed={kind === k.id} onClick={() => choose(k.id)}>{k.label}</button>
        ))}
      </div>
      <div className={`sample-grid${compact ? " compact" : ""}`}>
        {list.map((s) => (
          <div key={s.id} className="sample">
            <span className="label">{s.title}</span>
            <p>{s.text}</p>
            <button type="button" className="btn sm primary" onClick={() => onPick(s)}>{pickLabel}</button>
          </div>
        ))}
      </div>
      <small className="muted">Change the words in [brackets] to your own before it goes out.</small>
    </div>
  );
}

/**
 * Under the text in Compose: while it's empty, "Start from a sample post"; while a sample's [words] are
 * still in it, a reminder to change them. Opened from a sample (Home, Get started), it says so once.
 */
export function SampleHelp({ text, onUse }: { text: string; onUse: (t: string) => void }) {
  const [open, setOpen] = useState(false);
  const [fromSample, setFromSample] = useState(false);
  useEffect(() => { setFromSample(!!takeSampleHint()); }, []);
  const left = placeholders(text);
  return (
    <>
      {left.length > 0 && (
        <p className="notice" role="status">
          {fromSample ? "Here's your sample post, set for tomorrow at 10:00 (change the time below if you like). " : ""}Change {left.length === 1 ? "this" : "these"} to your own words before it goes out: {left.map((p, i) => <span key={p}>{i ? ", " : ""}<b>{p}</b></span>)}.
        </p>
      )}
      {!text.trim() && (
        open ? (
          <div className="card flat stack">
            <div className="row between"><span className="label">Start from a sample post</span><button type="button" className="btn sm" onClick={() => setOpen(false)}>Close</button></div>
            <SamplePosts compact pickLabel="Use this text" onPick={(s) => { onUse(s.text); setOpen(false); }} />
          </div>
        ) : (
          <button type="button" className="link" style={{ alignSelf: "flex-start", background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => setOpen(true)}>Need an idea? Start from a sample post →</button>
        )
      )}
    </>
  );
}
