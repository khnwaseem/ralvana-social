"use client";
// Post templates: reusable posts with the brand kit built in. Text with placeholders ({brand},
// {cta}, {hashtags}… from the brand kit) and blanks ({text}, {Product}…) filled in each time, plus
// the accounts and image the post usually has. Use one in Compose or the Calendar ("Start from a
// template"), or name it in the "template" column of a bulk upload. Free, up to the workspace's limit.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { canPost, useAccounts, NETWORK_LABEL } from "@/lib/social";
import { Swatch, usePortfolios } from "@/lib/portfolios";
import { KIT_LIMITS, KIT_PLACEHOLDERS, blanksIn, previewTemplate, useBrandKits, useTemplates, type Template, type TemplateBody } from "@/lib/brand";
import { AccountPicker } from "@/components/AccountPicker";
import { LibraryPicker } from "@/components/library/LibraryPicker";
import type { LibraryItem } from "@/lib/library";

type Draft = { name: string; text: string; portfolioId: string; accountIds: string[]; image: { id: string; url: string; name: string } | null; useLogo: boolean; needsImage: boolean };
const EMPTY: Draft = { name: "", text: "{text}\n\n{cta}\n{hashtags}", portfolioId: "", accountIds: [], image: null, useLogo: false, needsImage: false };
const STARTERS: { name: string; text: string }[] = [
  { name: "New product", text: "New at {brand}: {Product} 🎉\n\n{text}\n\n{cta}\n{hashtags}" },
  { name: "Offer", text: "{Offer} until {Ends}.\n\n{text}\n\nShop now: {link}\n{hashtags}" },
  { name: "Weekly tip", text: "Tip of the week from {brand}:\n\n{text}\n\n{signature}\n{hashtags}" },
];

function TemplateForm({ workspaceId, start, submitLabel, onSave, onCancel }: { workspaceId: string; start: Draft; submitLabel: string; onSave: (d: Draft) => Promise<void>; onCancel: () => void }) {
  const { portfolios } = usePortfolios();
  const { accounts } = useAccounts(workspaceId);
  const { kits } = useBrandKits(workspaceId);
  const active = useMemo(() => (accounts ?? []).filter((a) => a.status === "active"), [accounts]);
  const [d, setD] = useState<Draft>(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [libOpen, setLibOpen] = useState(false);
  const [preview, setPreview] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const blanks = blanksIn(d.text);
  // Preview with the chosen client's kit (or the workspace's), blanks shown as they are.
  useEffect(() => {
    const t = setTimeout(() => {
      const values = Object.fromEntries(blanks.map((b) => [b.key, `[${b.label}]`]));
      previewTemplate(workspaceId, { text: d.text, portfolioId: d.portfolioId || null, values }).then((r) => setPreview(r.text)).catch(() => setPreview(""));
    }, 300);
    return () => clearTimeout(t);
  }, [d.text, d.portfolioId, workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps
  const kit = !kits ? null : d.portfolioId ? kits.portfolios[d.portfolioId]?.effective : kits.workspace;
  const insert = (token: string) => {
    const el = textRef.current;
    const s = el ? el.selectionStart : d.text.length, e = el ? el.selectionEnd : d.text.length;
    const next = d.text.slice(0, s) + token + d.text.slice(e);
    setD({ ...d, text: next });
    requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(s + token.length, s + token.length); } });
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await onSave({ ...d, name: d.name.trim() }); } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  const pickPortfolio = (id: string) => {
    const p = portfolios?.find((x) => x.id === id);
    setD({ ...d, portfolioId: id, accountIds: !d.accountIds.length && p ? p.accountIds.filter((a) => active.some((x) => x.id === a)) : d.accountIds });
  };
  return (
    <form className="stack" onSubmit={save}>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <label className="field" style={{ margin: 0, flex: "1 1 240px" }}>Name
          <input value={d.name} maxLength={KIT_LIMITS.templateName} required autoFocus onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="e.g. New product" />
        </label>
        {!!portfolios?.length && (
          <label className="field" style={{ margin: 0, flex: "1 1 200px" }}>For
            <select value={d.portfolioId} onChange={(e) => pickPortfolio(e.target.value)}>
              <option value="">Every client</option>
              {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name} only</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="tpl-edit">
        <div className="stack" style={{ gap: 8 }}>
          <label className="field" style={{ margin: 0 }}>Text
            <textarea ref={textRef} rows={8} value={d.text} maxLength={KIT_LIMITS.templateText} onChange={(e) => setD({ ...d, text: e.target.value })} />
          </label>
          <div className="tpl-chips" role="group" aria-label="Add from the brand kit">
            <span className="muted" style={{ fontSize: 13 }}>Brand kit:</span>
            {KIT_PLACEHOLDERS.map((p) => <button key={p.key} type="button" className="chip-btn" title={p.label} onClick={() => insert(`{${p.key}}`)}>{`{${p.key}}`}</button>)}
          </div>
          <div className="tpl-chips" role="group" aria-label="Add a blank">
            <span className="muted" style={{ fontSize: 13 }}>Blanks:</span>
            <button type="button" className="chip-btn" onClick={() => insert("{text}")}>{"{text}"}</button>
            <button type="button" className="chip-btn" onClick={() => insert("{Product}")}>{"{Product}"}</button>
            <button type="button" className="chip-btn" onClick={() => insert("{Price}")}>{"{Price}"}</button>
          </div>
          <small className="muted">Write <code>{"{text}"}</code> where each post&apos;s own words go, and any other <code>{"{Word}"}</code> for something to fill in each time{blanks.length ? `: ${blanks.map((b) => b.label).join(", ")}` : ""}.</small>
        </div>
        <div className="tpl-preview">
          <span className="label">Preview{kit?.name ? ` · ${kit.name}` : ""}</span>
          <pre className="tpl-text">{preview || " "}</pre>
          {kit && !kit.name && !kit.cta && !kit.hashtags && <small className="muted">The brand kit is empty, so its placeholders stay blank. <Link className="link" href="/dashboard/brand">Fill in the brand kit</Link>.</small>}
        </div>
      </div>

      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="label" style={{ marginBottom: 8 }}>Accounts it usually goes to <span className="muted" style={{ textTransform: "none", letterSpacing: 0 }}>· optional, picked when a post has none</span></legend>
        {!accounts ? <p className="muted">Loading accounts…</p> : active.length ? <AccountPicker accounts={active} chosen={d.accountIds} onChange={(ids) => setD({ ...d, accountIds: ids })} portfolios={portfolios ?? undefined} /> : <p className="muted">No connected accounts yet.</p>}
      </fieldset>

      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
        <legend className="label" style={{ marginBottom: 8 }}>Image</legend>
        <div className="seg" role="radiogroup" aria-label="Image" style={{ margin: 0 }}>
          <button type="button" role="radio" aria-checked={!d.image && !d.useLogo} aria-pressed={!d.image && !d.useLogo} onClick={() => setD({ ...d, image: null, useLogo: false })}>None</button>
          <button type="button" role="radio" aria-checked={d.useLogo} aria-pressed={d.useLogo} onClick={() => setD({ ...d, image: null, useLogo: true, needsImage: false })}>Brand logo</button>
          <button type="button" role="radio" aria-checked={!!d.image} aria-pressed={!!d.image} onClick={() => setLibOpen(true)}>{d.image ? "Library image" : "From library…"}</button>
        </div>
        {d.image && <div className="row" style={{ gap: 10 }}><img src={d.image.url} alt="" className="tpl-thumb" /><span>{d.image.name}</span><button type="button" className="btn sm" onClick={() => setLibOpen(true)}>Change</button></div>}
        {d.useLogo && (kit?.logos[0] ? <div className="row" style={{ gap: 10 }}><img src={kit.logos[0].url} alt="" className="tpl-thumb" /><span className="muted">The main logo in the brand kit</span></div> : <small className="muted">The brand kit has no logo yet. <Link className="link" href="/dashboard/brand">Add one</Link>.</small>)}
        {!d.image && !d.useLogo && (
          <label className="row" style={{ gap: 8, alignItems: "center", fontSize: 14 }}>
            <input type="checkbox" checked={d.needsImage} onChange={(e) => setD({ ...d, needsImage: e.target.checked })} /> Remind us to add an image (a new one each post)
          </label>
        )}
      </fieldset>

      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="btn primary" disabled={busy || !d.name.trim() || !d.text.trim()}>{busy ? "Saving…" : submitLabel}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
      {libOpen && <LibraryPicker workspaceId={workspaceId} kind="image" onPick={(it: LibraryItem) => { setD({ ...d, image: { id: it.id, url: it.url ?? it.thumbUrl ?? "", name: it.name }, useLogo: false, needsImage: false }); setLibOpen(false); }} onClose={() => setLibOpen(false)} />}
    </form>
  );
}

const toDraft = (t: Template): Draft => ({ name: t.name, text: t.text, portfolioId: t.portfolioId ?? "", accountIds: t.accountIds, image: t.image ? { id: t.image.id, url: t.image.url, name: t.image.name } : null, useLogo: t.useLogo, needsImage: t.needsImage });
const toBody = (d: Draft): TemplateBody => ({ name: d.name, text: d.text, portfolioId: d.portfolioId || null, accountIds: d.accountIds, imageId: d.image?.id ?? null, useLogo: d.useLogo, needsImage: d.needsImage });

type Api = ReturnType<typeof useTemplates>;
function TemplateCard({ t, editable, workspaceId, api, onUse }: { t: Template; editable: boolean; workspaceId: string; api: Pick<Api, "update" | "remove" | "duplicate">; onUse: () => void }) {
  const { portfolios } = usePortfolios();
  const { accounts } = useAccounts(workspaceId);
  const pf = t.portfolioId ? portfolios?.find((p) => p.id === t.portfolioId) : undefined;
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nets = [...new Set(t.accountIds.map((id) => accounts?.find((a) => a.id === id)?.network).filter(Boolean))] as (keyof typeof NETWORK_LABEL)[];
  if (mode === "edit") {
    return (
      <section className="card saved-card tpl-card-edit" aria-label={`Edit ${t.name}`}>
        <h3>Edit {t.name}</h3>
        <TemplateForm workspaceId={workspaceId} start={toDraft(t)} submitLabel="Save changes" onCancel={() => setMode("view")} onSave={async (d) => { await api.update(t.id, toBody(d)); setMode("view"); }} />
      </section>
    );
  }
  return (
    <section className="card saved-card" aria-label={t.name}>
      <div className="top">
        <h3>{t.name}</h3>
        {pf ? <span className="badge"><Swatch color={pf.color} size={10} />{pf.name}</span> : <span className="badge">Every client</span>}
      </div>
      <div className="tpl-card-body">
        {(t.image || t.useLogo) && <span className="tpl-img-tag">{t.image ? <img src={t.image.url} alt="" /> : <span className="badge teal">Logo</span>}</span>}
        <p className="saved-body" style={{ margin: 0 }}>{t.text}</p>
      </div>
      <div className="tag-list">
        {t.blanks.map((b) => <span key={b.key} className="badge amber">Fill: {b.label}</span>)}
        {nets.map((n) => <span key={n} className="badge">{NETWORK_LABEL[n]}</span>)}
        {t.needsImage && <span className="badge">Needs an image</span>}
      </div>
      <small className="muted">{t.uses ? `Used ${t.uses} time${t.uses === 1 ? "" : "s"}` : "Not used yet"}{t.createdByName ? ` · Made by ${t.createdByName}` : ""}</small>
      {mode === "delete" ? (
        <div className="pf-confirm" role="alertdialog" aria-label={`Delete ${t.name}?`}>
          <span>Delete <b>{t.name}</b>? Posts made with it stay as they are.</span>
          {error && <span className="error">{error}</span>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm dark" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await api.remove(t.id); } catch (e) { setError((e as Error).message); setBusy(false); } }}>{busy ? "Deleting…" : "Delete"}</button>
            <button className="btn sm" onClick={() => setMode("view")}>Keep it</button>
          </div>
        </div>
      ) : (
        <div className="row" style={{ gap: 8, marginTop: "auto" }}>
          {editable && <button className="btn sm primary" onClick={onUse}>Use in a post</button>}
          {editable && <button className="btn sm" onClick={() => setMode("edit")}>Edit</button>}
          {editable && <button className="btn sm" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await api.duplicate(t.id); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}>Copy</button>}
          {editable && <button className="btn sm" onClick={() => setMode("delete")}>Delete</button>}
          {error && <small className="error">{error}</small>}
        </div>
      )}
    </section>
  );
}

export default function TemplatesPage() {
  const { current } = useAuth();
  const w = current!;
  const router = useRouter();
  const editable = canPost(w.role);
  const { templates, limits, error, create, update, remove, duplicate } = useTemplates(w.id);
  const { portfolios, selected } = usePortfolios();
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState<Draft | null>(null);
  const [made, setMade] = useState("");
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (templates ?? []).filter((t) => filter === "all" || (filter === "" ? !t.portfolioId : t.portfolioId === filter))
      .filter((t) => !n || t.name.toLowerCase().includes(n) || t.text.toLowerCase().includes(n));
  }, [templates, filter, q]);
  const full = !!limits && limits.used >= limits.max;
  const start = (s?: { name: string; text: string }) => { setAdding({ ...EMPTY, ...(s ?? {}), name: s?.name ?? "", portfolioId: selected?.id ?? "", accountIds: selected?.accountIds ?? [] }); setMade(""); };

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Post templates</h1></div>
        <div className="row" style={{ gap: 8 }}>
          <Link className="btn" href="/dashboard/brand">Brand kit</Link>
          {editable && !adding && <button className="btn primary" disabled={full} onClick={() => start()}>New template</button>}
        </div>
      </div>
      <p className="muted" style={{ maxWidth: "70ch" }}>
        Save the posts you write again and again, like a new product, an offer or a weekly tip. The brand kit fills in the name, call to action and hashtags; you fill in the blanks each time.
        Use one from &ldquo;Start from a template&rdquo; in Compose or the Calendar, or name it in the <b>template</b> column of a <Link className="link" href="/dashboard/compose/bulk">bulk upload</Link>. Free.
      </p>

      <div className="row" style={{ gap: 12, alignItems: "center" }}>
        {limits && <span className={`badge${full ? " amber" : ""}`}>{limits.used} of {limits.max} templates</span>}
        {!!portfolios?.length && (
          <select className="input" aria-label="Client" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto", minWidth: 180 }}>
            <option value="all">All clients</option>
            <option value="">Every client (shared)</option>
            {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name} only</option>)}
          </select>
        )}
        {(templates?.length ?? 0) > 6 && <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search" style={{ width: "auto", flex: "1 1 180px", maxWidth: 320 }} />}
      </div>
      {full && <p className="notice" style={{ margin: 0 }}>This workspace has all {limits?.max} templates it can keep. Delete one you no longer use, or write to support@ralvana.com for more.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {made && <p className="notice ok" role="status">{made}</p>}

      {adding && (
        <section className="card stack" aria-label="New template">
          <h2>New template</h2>
          <TemplateForm workspaceId={w.id} start={adding} submitLabel="Save template" onCancel={() => setAdding(null)}
            onSave={async (d) => { const t = await create(toBody(d)); setAdding(null); setMade(`${t.name} is saved. Find it under “Start from a template” in Compose.`); }} />
        </section>
      )}

      {!templates ? <p className="muted">Loading…</p> : !templates.length ? (
        !adding && (
          <section className="card stack" style={{ alignItems: "flex-start" }}>
            <h2>No templates yet</h2>
            <p className="muted" style={{ margin: 0 }}>Start from one of these, then change it to suit you.</p>
            <div className="tpl-starters">
              {STARTERS.map((s) => (
                <button key={s.name} type="button" className="snip-item" disabled={!editable} onClick={() => start(s)}>
                  <span className="snip-name"><b>{s.name}</b><span className="snip-add" aria-hidden="true">Start →</span></span>
                  <span className="snip-text">{s.text}</span>
                </button>
              ))}
            </div>
            {!editable && <p className="muted">Ask a workspace editor or admin to add some.</p>}
          </section>
        )
      ) : !list.length ? <p className="muted">Nothing matches.</p> : (
        <div className="saved-list">
          {list.map((t) => <TemplateCard key={t.id} t={t} editable={editable} workspaceId={w.id} api={{ update, remove, duplicate }} onUse={() => router.push(`/dashboard/compose?template=${encodeURIComponent(t.id)}`)} />)}
        </div>
      )}
    </>
  );
}
