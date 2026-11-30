"use client";
// Brand kit: a brand's name, logos, colours, fonts, default hashtags, call to action, sign-off and
// links, kept once and used by post templates ({brand}, {cta}, {hashtags}…). The workspace has one,
// and each client (portfolio) can have its own: anything a client's kit leaves empty comes from the
// workspace's. Logos are kept in the media library (they count towards its storage). Free.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { canPost } from "@/lib/social";
import { Swatch, usePortfolios } from "@/lib/portfolios";
import { KIT_LIMITS, inkOn, useBrandKits, type Kit, type KitBody, type KitColor, type KitLink, type KitLogo } from "@/lib/brand";
import { tidyTags } from "@/lib/snippets";
import { uploadLibraryImage, type LibraryItem } from "@/lib/library";
import { LibraryPicker } from "@/components/library/LibraryPicker";

type Form = { name: string; website: string; links: KitLink[]; logos: KitLogo[]; colors: KitColor[]; heading: string; body: string; cta: string; signature: string; hashtags: string; notes: string };
const toForm = (k: Kit): Form => ({
  name: k.name, website: k.website, links: k.links, logos: k.logos, colors: k.colors, heading: k.fonts.heading, body: k.fonts.body,
  cta: k.cta, signature: k.signature, hashtags: k.hashtags, notes: k.notes,
});
const toBody = (f: Form): KitBody => ({
  name: f.name, website: f.website, links: f.links.filter((l) => l.url.trim()), logos: f.logos.map((l) => ({ id: l.id, label: l.label })),
  colors: f.colors, fonts: { heading: f.heading, body: f.body }, cta: f.cta, signature: f.signature, hashtags: f.hashtags, notes: f.notes,
});
const SUGGEST = ["#3B5BFD", "#0B1B4D", "#14B8A6", "#F59E0B", "#FFFFFF", "#0B1020"];

export default function BrandKitPage() {
  const { current } = useAuth();
  const w = current!;
  const editable = canPost(w.role);
  const { portfolios, selected } = usePortfolios();
  const { kits, error, save, reset } = useBrandKits(w.id);
  const [which, setWhich] = useState<string>(""); // "" = the workspace's kit
  useEffect(() => { if (selected?.id) setWhich(selected.id); }, [selected?.id]);
  const pf = which ? portfolios?.find((p) => p.id === which) : undefined;
  const own = !kits ? null : which ? kits.portfolios[which]?.own ?? null : kits.workspace;
  const base = kits?.workspace ?? null; // what a client's empty parts use
  const [form, setForm] = useState<Form | null>(null);
  const [saved, setSaved] = useState<Form | null>(null);
  useEffect(() => { if (own) { const f = toForm(own); setForm(f); setSaved(f); } }, [own]);
  const dirty = !!form && !!saved && JSON.stringify(form) !== JSON.stringify(saved);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [libOpen, setLibOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // What the preview shows: the form, with the workspace's kit for a client's empty parts.
  const view = useMemo(() => {
    if (!form) return null;
    const ws = which && base ? toForm(base) : null;
    const pick = <K extends keyof Form>(k: K): Form[K] => {
      const v = form[k];
      const empty = Array.isArray(v) ? !v.length : !v;
      return empty && ws ? ws[k] : v;
    };
    return { name: pick("name"), website: pick("website"), logos: pick("logos"), colors: pick("colors"), heading: pick("heading"), body: pick("body"), cta: pick("cta"), signature: pick("signature"), hashtags: pick("hashtags") };
  }, [form, base, which]);

  if (!kits || !form || !view) return <><div className="page-h"><h1>Brand kit</h1></div>{error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>}</>;
  const set = (patch: Partial<Form>) => { setForm({ ...form, ...patch }); setMsg(null); };
  const fromWs = (k: keyof Form) => (which && base ? (() => { const v = toForm(base)[k]; return Array.isArray(v) ? (v.length ? `${v.length} from the workspace kit` : "") : v ? String(v) : ""; })() : "");
  const tags = form.hashtags.trim() ? tidyTags(form.hashtags) : [];

  const doSave = async () => {
    setBusy(true); setMsg(null);
    try { await save(which || null, toBody(form)); setMsg({ ok: true, text: `Saved the brand kit for ${pf ? pf.name : w.name}.` }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(false); }
  };
  const addLogo = (it: LibraryItem) => {
    if (form.logos.some((l) => l.id === it.id)) { setLibOpen(false); return; }
    set({ logos: [...form.logos, { id: it.id, label: form.logos.length ? "" : "Main", url: it.url ?? it.thumbUrl ?? "", width: it.width, height: it.height }] });
    setLibOpen(false);
  };
  const upload = async (f?: File) => {
    if (!f) return;
    setUploading(true); setMsg(null);
    try { addLogo(await uploadLibraryImage(w.id, f, { portfolioId: which || null })); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setUploading(false); }
  };

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Brand kit</h1></div>
        <Link className="btn" href="/dashboard/templates">Post templates →</Link>
      </div>
      <p className="muted" style={{ maxWidth: "70ch" }}>
        Keep each brand&apos;s name, logos, colours, fonts, hashtags and sign-off in one place. Post templates fill them in for you, so every post looks and sounds like the brand.
        {portfolios?.length ? " Give a client its own kit: anything you leave empty comes from the workspace's kit." : ""} Free; logos are kept in the media library.
      </p>

      {!!portfolios?.length && (
        <div className="kit-tabs" role="tablist" aria-label="Whose brand kit">
          <button role="tab" aria-selected={!which} onClick={() => { if (!dirty || confirm("Leave without saving your changes?")) setWhich(""); }}>Workspace</button>
          {portfolios.map((p) => (
            <button key={p.id} role="tab" aria-selected={which === p.id} onClick={() => { if (!dirty || confirm("Leave without saving your changes?")) setWhich(p.id); }}>
              <Swatch color={p.color} size={10} />{p.name}{kits.portfolios[p.id]?.own.updatedAt ? "" : <span className="muted" style={{ fontWeight: 500 }}> · uses workspace</span>}
            </button>
          ))}
        </div>
      )}

      {which && pf && (
        <p className="notice" style={{ margin: 0 }}>
          {pf.name}&apos;s kit. Anything left empty uses the workspace&apos;s kit, shown in grey.
          {kits.portfolios[which]?.own.updatedAt && editable && (confirmReset
            ? <> Remove {pf.name}&apos;s own kit? <button className="btn sm dark" onClick={async () => { await reset(which); setConfirmReset(false); setMsg({ ok: true, text: `${pf.name} uses the workspace's kit again.` }); }}>Remove</button> <button className="btn sm" onClick={() => setConfirmReset(false)}>Keep</button></>
            : <> <button className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => setConfirmReset(true)}>Use only the workspace kit</button></>)}
        </p>
      )}

      <div className="kit-grid">
        <div className="stack" style={{ gap: 16 }}>
          <section className="card stack" aria-labelledby="k-name">
            <h2 id="k-name">Name and links</h2>
            <label className="field">Brand name
              <input value={form.name} maxLength={KIT_LIMITS.name} disabled={!editable} onChange={(e) => set({ name: e.target.value })} placeholder={fromWs("name") || "e.g. Corner Bakery"} />
              <small>Fills <code>{"{brand}"}</code> in templates.</small>
            </label>
            <label className="field">Website
              <input value={form.website} inputMode="url" disabled={!editable} onChange={(e) => set({ website: e.target.value })} placeholder={fromWs("website") || "cornerbakery.in"} />
              <small>Fills <code>{"{website}"}</code>.</small>
            </label>
            <div className="stack" style={{ gap: 8 }}>
              <span className="label">More links <span className="muted" style={{ textTransform: "none", letterSpacing: 0 }}>· the first fills <code>{"{link}"}</code></span></span>
              {form.links.map((l, i) => (
                <div key={i} className="kit-row">
                  <input className="input" aria-label="Link name" value={l.label} disabled={!editable} placeholder="Shop" style={{ flex: "0 1 140px" }} onChange={(e) => set({ links: form.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                  <input className="input" aria-label="Link address" value={l.url} disabled={!editable} placeholder="https://…" inputMode="url" onChange={(e) => set({ links: form.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} />
                  {editable && <button type="button" className="btn sm" aria-label={`Remove link ${l.label || i + 1}`} onClick={() => set({ links: form.links.filter((_, j) => j !== i) })}>✕</button>}
                </div>
              ))}
              {editable && form.links.length < KIT_LIMITS.links && <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => set({ links: [...form.links, { label: "", url: "" }] })}>+ Add a link</button>}
              {!form.links.length && fromWs("links") && <small className="muted">{fromWs("links")}</small>}
            </div>
          </section>

          <section className="card stack" aria-labelledby="k-logo">
            <h2 id="k-logo">Logos</h2>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>The first logo is the main one: a template can add it as the post&apos;s image. Up to {KIT_LIMITS.logos}.</p>
            <div className="kit-logos">
              {form.logos.map((l, i) => (
                <figure key={l.id} className="kit-logo">
                  <img src={l.url} alt={l.label || `Logo ${i + 1}`} />
                  {i === 0 && <span className="badge blue">Main</span>}
                  <input className="input" aria-label="Logo name" value={l.label} disabled={!editable} placeholder={i === 0 ? "Main" : "e.g. White"} onChange={(e) => set({ logos: form.logos.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
                  {editable && (
                    <div className="row" style={{ gap: 6 }}>
                      {i > 0 && <button type="button" className="btn sm" onClick={() => set({ logos: [l, ...form.logos.filter((_, j) => j !== i)] })}>Make main</button>}
                      <button type="button" className="btn sm" onClick={() => set({ logos: form.logos.filter((_, j) => j !== i) })}>Remove</button>
                    </div>
                  )}
                </figure>
              ))}
              {!form.logos.length && (which && base?.logos.length
                ? <p className="muted" style={{ margin: 0 }}>Uses the workspace&apos;s {base.logos.length === 1 ? "logo" : `${base.logos.length} logos`}.</p>
                : <p className="muted" style={{ margin: 0 }}>No logo yet.</p>)}
            </div>
            {editable && form.logos.length < KIT_LIMITS.logos && (
              <div className="row" style={{ gap: 8 }}>
                <label className="btn sm primary" style={{ cursor: uploading ? "wait" : "pointer" }}>
                  {uploading ? "Uploading…" : "Upload a logo"}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={(e) => upload(e.target.files?.[0])} />
                </label>
                <button type="button" className="btn sm" onClick={() => setLibOpen(true)}>From library</button>
              </div>
            )}
            <small className="muted">Logos are saved in the media library as JPEG, on white. Use a version made for light backgrounds.</small>
          </section>

          <section className="card stack" aria-labelledby="k-colors">
            <h2 id="k-colors">Colours</h2>
            <div className="kit-colors">
              {form.colors.map((c, i) => (
                <div key={i} className="kit-color">
                  <label className="kit-chip" style={{ background: c.hex, color: inkOn(c.hex) }} title="Change colour">
                    <input type="color" value={c.hex} disabled={!editable} aria-label={`Colour ${i + 1}`} onChange={(e) => set({ colors: form.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value.toUpperCase() } : x)) })} />
                    <span className="mono">{c.hex}</span>
                  </label>
                  <input className="input" aria-label="Colour name" value={c.name} disabled={!editable} placeholder="Name" onChange={(e) => set({ colors: form.colors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                  {editable && <button type="button" className="btn sm" aria-label={`Remove ${c.hex}`} onClick={() => set({ colors: form.colors.filter((_, j) => j !== i) })}>✕</button>}
                </div>
              ))}
            </div>
            {!form.colors.length && fromWs("colors") && <small className="muted">Uses the workspace&apos;s colours.</small>}
            {editable && form.colors.length < KIT_LIMITS.colors && (
              <div className="row" style={{ gap: 6, alignItems: "center" }}>
                <button type="button" className="btn sm" onClick={() => set({ colors: [...form.colors, { hex: SUGGEST.find((h) => !form.colors.some((c) => c.hex === h)) ?? "#3B5BFD", name: "" }] })}>+ Add a colour</button>
                <small className="muted">Paste a hex code in the picker, like #3B5BFD.</small>
              </div>
            )}
          </section>

          <section className="card stack" aria-labelledby="k-fonts">
            <h2 id="k-fonts">Fonts</h2>
            <div className="kit-row">
              <label className="field" style={{ margin: 0, flex: 1 }}>Headings<input value={form.heading} disabled={!editable} onChange={(e) => set({ heading: e.target.value })} placeholder={fromWs("heading") || "e.g. Archivo"} /></label>
              <label className="field" style={{ margin: 0, flex: 1 }}>Body text<input value={form.body} disabled={!editable} onChange={(e) => set({ body: e.target.value })} placeholder={fromWs("body") || "e.g. Inter"} /></label>
            </div>
            <small className="muted">For your designers and image tools to match. Posts on social networks use each network&apos;s own font.</small>
          </section>

          <section className="card stack" aria-labelledby="k-words">
            <h2 id="k-words">Words</h2>
            <label className="field">Call to action
              <textarea rows={2} value={form.cta} maxLength={KIT_LIMITS.cta} disabled={!editable} onChange={(e) => set({ cta: e.target.value })} placeholder={fromWs("cta") || "Order by Friday for weekend delivery. Link in bio!"} />
              <small>Fills <code>{"{cta}"}</code>.</small>
            </label>
            <label className="field">Sign-off
              <textarea rows={2} value={form.signature} maxLength={KIT_LIMITS.signature} disabled={!editable} onChange={(e) => set({ signature: e.target.value })} placeholder={fromWs("signature") || "With love from the Corner Bakery team"} />
              <small>Fills <code>{"{signature}"}</code>.</small>
            </label>
            <label className="field">Default hashtags
              <input value={form.hashtags} disabled={!editable} onChange={(e) => set({ hashtags: e.target.value })} placeholder={fromWs("hashtags") || "#bakery #freshbread #mumbaifood"} />
              <small className={tags.length > 30 ? "error" : undefined}>Fills <code>{"{hashtags}"}</code>. {tags.length} of 30; the # is added for you.</small>
            </label>
            <label className="field">Notes for the team
              <textarea rows={3} value={form.notes} maxLength={KIT_LIMITS.notes} disabled={!editable} onChange={(e) => set({ notes: e.target.value })} placeholder={fromWs("notes") || "Tone: warm and simple. Say “fresh”, never “cheap”. No emojis on LinkedIn."} />
            </label>
          </section>
        </div>

        <aside className="kit-side">
          <section className="card stack kit-preview" aria-label="Preview">
            <span className="label">Preview</span>
            <div className="kit-post">
              <div className="kit-post-h">
                {view.logos[0] ? <img src={view.logos[0].url} alt="" /> : <span className="kit-post-av" style={{ background: view.colors[0]?.hex ?? "var(--blue)", color: inkOn(view.colors[0]?.hex ?? "#3B5BFD") }}>{(view.name || "B").slice(0, 1).toUpperCase()}</span>}
                <b style={view.heading ? { fontFamily: `'${view.heading}', var(--display)` } : undefined}>{view.name || "Your brand"}</b>
              </div>
              <div className="kit-post-img" style={{ background: view.colors.length > 1 ? `linear-gradient(135deg, ${view.colors[0].hex}, ${view.colors[1].hex})` : view.colors[0]?.hex ?? "var(--soft)" }}>
                {view.logos[0] && <img src={view.logos[0].url} alt="" />}
              </div>
              <p style={view.body ? { fontFamily: `'${view.body}', var(--sans)` } : undefined}>
                Our new plum cake is here.{view.cta ? <><br /><br />{view.cta}</> : null}{view.signature ? <><br />{view.signature}</> : null}
                {view.website ? <><br /><span className="kit-link">{view.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span></> : null}
                {view.hashtags ? <><br /><span className="kit-link">{view.hashtags}</span></> : null}
              </p>
            </div>
            {!!view.colors.length && <div className="kit-bar" aria-hidden="true">{view.colors.map((c) => <span key={c.hex} style={{ background: c.hex }} />)}</div>}
          </section>
          {editable && (
            <div className="kit-save">
              {msg && <p className={msg.ok ? "notice ok" : "error"} role={msg.ok ? "status" : "alert"} style={{ margin: 0 }}>{msg.text}</p>}
              <button className="btn primary" disabled={busy || !dirty || tags.length > 30} onClick={doSave}>{busy ? "Saving…" : dirty ? "Save brand kit" : "Saved"}</button>
              {dirty && <button className="btn" onClick={() => { setForm(saved); setMsg(null); }}>Undo changes</button>}
            </div>
          )}
          {own?.updatedAt && <small className="muted">Last changed {new Date(own.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}{own.updatedByName ? ` by ${own.updatedByName}` : ""}.</small>}
        </aside>
      </div>
      {libOpen && <LibraryPicker workspaceId={w.id} kind="image" onPick={addLogo} onClose={() => setLibOpen(false)} />}
    </>
  );
}
