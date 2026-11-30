"use client";
// "Start from a template" above a post's text (Compose and the Calendar's quick post). Pick a saved
// template, fill in its blanks ({text}, {Product}…), and the post gets the template's text with the
// brand kit's name, call to action, hashtags and so on, plus its accounts and image when the post has
// none yet. Free.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Swatch, usePortfolios } from "@/lib/portfolios";
import { templatesFor, useTemplates, type Rendered, type Template } from "@/lib/brand";

type Props = {
  workspaceId: string;
  /** The post's text so far: it goes in the template's {text} blank. */
  text: string;
  accountIds?: string[];
  onApply: (r: Rendered, t: Template) => void;
  /** Open this template's form straight away (Compose ?template=). */
  startWith?: string | null;
};

export function TemplatePicker({ workspaceId, text, accountIds = [], onApply, startWith }: Props) {
  const { templates, render } = useTemplates(workspaceId);
  const { portfolios, selected } = usePortfolios();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<Template | null>(null);
  const [msg, setMsg] = useState("");
  const fit = useMemo(() => templatesFor(templates ?? [], portfolios, { selectedId: selected?.id, accountIds }), [templates, portfolios, selected, accountIds]);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return fit.filter((t) => !n || t.name.toLowerCase().includes(n) || t.text.toLowerCase().includes(n));
  }, [fit, q]);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (started || !startWith || !templates) return;
    setStarted(true);
    const t = templates.find((x) => x.id === startWith);
    if (t) { setOpen(true); setPick(t); }
  }, [started, startWith, templates]);

  if (!templates) return null;
  const pfOf = (t: Template) => (t.portfolioId ? portfolios?.find((p) => p.id === t.portfolioId) : undefined);

  return (
    <div className="snip tpl" role="group" aria-label="Post templates">
      <div className="row" style={{ gap: 8, alignItems: "center" }}>
        <button type="button" className="chip-btn snip-btn" aria-expanded={open} aria-pressed={open} onClick={() => { setOpen((o) => !o); setPick(null); setMsg(""); }}>
          <span aria-hidden="true" className="snip-ico">▦</span>Start from a template <span className="snip-n">{fit.length}</span>
        </button>
        <Link href="/dashboard/templates" className="link" style={{ fontSize: 14 }}>Manage</Link>
      </div>
      {open && !pick && (
        <div className="snip-panel">
          {fit.length > 6 && <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates" aria-label="Search templates" />}
          {list.length ? (
            <ul className="snip-list">
              {list.map((t) => {
                const pf = pfOf(t);
                return (
                  <li key={t.id}>
                    <button type="button" className="snip-item" onClick={() => { setPick(t); setMsg(""); }} title={t.text}>
                      <span className="snip-name">
                        {pf && <Swatch color={pf.color} size={10} />}
                        <b>{t.name}</b>
                        {pf && <span className="muted" style={{ fontWeight: 500 }}>· {pf.name}</span>}
                        <span className="snip-add" aria-hidden="true">Use →</span>
                      </span>
                      <span className="snip-text">{t.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              {q ? "Nothing matches that." : <>No templates yet. <Link className="link" href="/dashboard/templates">Make one</Link> for posts you write again and again, like a new product, an offer or a weekly tip.</>}
            </p>
          )}
        </div>
      )}
      {open && pick && (
        <FillForm key={pick.id} t={pick} text={text} onCancel={() => setPick(null)}
          onUse={async (values) => {
            const r = await render(pick.id, { values, accountIds, portfolioId: selected?.id ?? null });
            onApply(r, pick);
            setOpen(false); setPick(null);
            setMsg(`Used ${pick.name}.${r.logoMissing ? " The brand kit has no logo yet, so no image was added." : r.needsImage ? " Add an image: this template needs one." : ""}`);
          }} />
      )}
      {msg && <small className="muted" role="status">{msg}</small>}
    </div>
  );
}

function FillForm({ t, text, onUse, onCancel }: { t: Template; text: string; onUse: (values: Record<string, string>) => Promise<void>; onCancel: () => void }) {
  const [values, setValues] = useState<Record<string, string>>(() => (t.blanks.some((b) => b.key === "text") ? { text } : ({} as Record<string, string>)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const replaces = !!text.trim() && !t.blanks.some((b) => b.key === "text");
  // Not a <form>: this sits inside the post's own form, and forms can't nest.
  const use = async () => {
    setBusy(true); setError("");
    try { await onUse(values); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <div className="snip-panel tpl-fill" role="group" aria-label={`Use ${t.name}`}>
      <div className="row between" style={{ alignItems: "baseline" }}><b>{t.name}</b><button type="button" className="link" style={{ background: "none", border: 0, cursor: "pointer", padding: 0 }} onClick={onCancel}>← All templates</button></div>
      <pre className="tpl-text">{t.text}</pre>
      {t.blanks.map((b) => (
        <label key={b.key} className="field" style={{ margin: 0 }}>{b.label}
          {b.key === "text"
            ? <textarea rows={3} value={values[b.key] ?? ""} onChange={(e) => setValues({ ...values, [b.key]: e.target.value })} placeholder="Your words for this post" />
            : <input value={values[b.key] ?? ""} onChange={(e) => setValues({ ...values, [b.key]: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); use(); } }} />}
        </label>
      ))}
      {replaces && <small className="muted">This replaces the text you&apos;ve written so far.</small>}
      {(t.image || t.useLogo) && <small className="muted">Adds {t.useLogo ? "the brand's logo" : `the image “${t.image?.name}”`} if the post has no image yet.</small>}
      {error && <small className="error" role="alert">{error}</small>}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn sm primary" disabled={busy} onClick={use}>{busy ? "Filling in…" : "Use template"}</button>
        <button type="button" className="btn sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
