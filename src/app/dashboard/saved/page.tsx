"use client";
// Saved: the team's saved captions and hashtag groups. Write them once here (or save them from
// Compose), then add them to any post with one click under the post's text. One can be kept for a
// single client (portfolio): it's offered only while that client is picked. Free.
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { saveDraft } from "@/lib/calendar";
import { Swatch, usePortfolios } from "@/lib/portfolios";
import { canPost } from "@/lib/social";
import { MAX_TAGS, SNIPPET_NAME_MAX, SNIPPET_TEXT_MAX, tidyTags, useSnippets, type Snippet, type SnippetKind } from "@/lib/snippets";

type Draft = { name: string; text: string; portfolioId: string };
const TAB_LABEL: Record<SnippetKind, string> = { caption: "Captions", hashtags: "Hashtag groups" };

function SnippetForm({ kind, start, submitLabel, onSave, onCancel }: {
  kind: SnippetKind; start: Draft; submitLabel: string; onSave: (d: Draft) => Promise<void>; onCancel: () => void;
}) {
  const { portfolios } = usePortfolios();
  const [d, setD] = useState<Draft>(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tags = kind === "hashtags" ? tidyTags(d.text) : [];
  const over = kind === "hashtags" ? tags.length > MAX_TAGS : d.text.length > SNIPPET_TEXT_MAX;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await onSave({ ...d, name: d.name.trim() }); } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  return (
    <form className="stack" onSubmit={save}>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <label className="field" style={{ margin: 0, flex: "1 1 240px" }}>Name
          <input value={d.name} maxLength={SNIPPET_NAME_MAX} required autoFocus onChange={(e) => setD({ ...d, name: e.target.value })} placeholder={kind === "hashtags" ? "e.g. Bakery tags" : "e.g. Weekend offer"} />
        </label>
        {!!portfolios?.length && (
          <label className="field" style={{ margin: 0, flex: "1 1 200px" }}>For
            <select value={d.portfolioId} onChange={(e) => setD({ ...d, portfolioId: e.target.value })}>
              <option value="">Every client</option>
              {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name} only</option>)}
            </select>
          </label>
        )}
      </div>
      <label className="field">{kind === "hashtags" ? "Hashtags" : "Text"}
        <textarea rows={kind === "hashtags" ? 3 : 5} value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })}
          placeholder={kind === "hashtags" ? "#bakery #freshbread #mumbaifood, or paste a list" : "Order by Friday for weekend delivery. Link in bio!"} />
        <small className={over ? "error" : undefined}>
          {kind === "hashtags"
            ? `${tags.length} of ${MAX_TAGS} hashtags. Separate them with spaces, commas or new lines; the # is added for you.`
            : `${d.text.length.toLocaleString()} of ${SNIPPET_TEXT_MAX.toLocaleString()} characters.`}
        </small>
      </label>
      {kind === "hashtags" && tags.length > 0 && (
        <div className="tag-list" aria-label="Will be saved as">{tags.slice(0, MAX_TAGS).map((t) => <span key={t} className="badge blue">{t}</span>)}</div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="btn primary" disabled={busy || !d.name.trim() || !d.text.trim() || over}>{busy ? "Saving…" : submitLabel}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

type Api = ReturnType<typeof useSnippets>;
function SnippetCard({ s, editable, onUse, api }: { s: Snippet; editable: boolean; onUse: () => void; api: Pick<Api, "update" | "remove"> }) {
  const { portfolios } = usePortfolios();
  const pf = s.portfolioId ? portfolios?.find((p) => p.id === s.portfolioId) : undefined;
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (mode === "edit") {
    return (
      <section className="card saved-card" aria-label={`Edit ${s.name}`}>
        <h3>Edit {s.name}</h3>
        <SnippetForm kind={s.kind} start={{ name: s.name, text: s.text, portfolioId: s.portfolioId ?? "" }} submitLabel="Save changes" onCancel={() => setMode("view")}
          onSave={async (d) => { await api.update(s.id, { name: d.name, text: d.text, portfolioId: d.portfolioId || null }); setMode("view"); }} />
      </section>
    );
  }
  return (
    <section className="card saved-card" aria-label={s.name}>
      <div className="top">
        <h3>{s.name}</h3>
        {pf ? <span className="badge" title={`Only offered for ${pf.name}`}><Swatch color={pf.color} size={10} />{pf.name}</span> : <span className="badge">Every client</span>}
      </div>
      {s.kind === "hashtags"
        ? <div className="tag-list">{(s.tags ?? []).map((t) => <span key={t} className="badge blue">{t}</span>)}</div>
        : <p className="saved-body" style={{ margin: 0 }}>{s.text}</p>}
      <small className="muted">
        {s.uses ? `Used ${s.uses} time${s.uses === 1 ? "" : "s"}${s.lastUsedAt ? `, last on ${when(s.lastUsedAt)}` : ""}` : "Not used yet"}
        {s.createdByName ? ` · Saved by ${s.createdByName}` : ""}
      </small>
      {mode === "delete" ? (
        <div className="pf-confirm" role="alertdialog" aria-label={`Delete ${s.name}?`}>
          <span>Delete <b>{s.name}</b>? Posts that already use it stay as they are.</span>
          {error && <span className="error">{error}</span>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm dark" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await api.remove(s.id); } catch (e) { setError((e as Error).message); setBusy(false); } }}>{busy ? "Deleting…" : "Delete"}</button>
            <button className="btn sm" onClick={() => setMode("view")}>Keep it</button>
          </div>
        </div>
      ) : (
        <div className="row" style={{ gap: 8, marginTop: "auto" }}>
          {editable && <button className="btn sm primary" onClick={onUse}>Use in a post</button>}
          <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(s.text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* no clipboard */ } }}>{copied ? "Copied" : "Copy"}</button>
          {editable && <button className="btn sm" onClick={() => setMode("edit")}>Edit</button>}
          {editable && <button className="btn sm" onClick={() => setMode("delete")}>Delete</button>}
        </div>
      )}
    </section>
  );
}

export default function SavedPage() {
  const { current } = useAuth();
  const w = current!;
  const router = useRouter();
  const editable = canPost(w.role);
  const { snippets, error, create, update, remove, markUsed } = useSnippets(w.id);
  const { portfolios, selected } = usePortfolios();
  const [tab, setTab] = useState<SnippetKind>("caption");
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [made, setMade] = useState("");

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (snippets ?? []).filter((s) => s.kind === tab)
      .filter((s) => filter === "all" || (filter === "" ? !s.portfolioId : s.portfolioId === filter))
      .filter((s) => !needle || s.name.toLowerCase().includes(needle) || s.text.toLowerCase().includes(needle));
  }, [snippets, tab, filter, q]);
  const count = (k: SnippetKind) => (snippets ?? []).filter((s) => s.kind === k).length;

  const use = (s: Snippet) => {
    markUsed(s.id);
    saveDraft({ text: s.text, accountIds: s.portfolioId ? portfolios?.find((p) => p.id === s.portfolioId)?.accountIds ?? [] : [] });
    router.push("/dashboard/compose?draft=1");
  };

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Captions &amp; hashtags</h1></div>
        {editable && !adding && <button className="btn primary" onClick={() => { setAdding(true); setMade(""); }}>{tab === "hashtags" ? "New hashtag group" : "New caption"}</button>}
      </div>
      <p className="muted" style={{ maxWidth: "68ch" }}>
        Save texts you use often, like an offer, a sign-off or a call to action, and sets of hashtags. Add them to any post with one click under the post&apos;s text in Compose or the Calendar.
        Keep one for a single client and it&apos;s offered only while that client is picked. Free, for the whole team.
      </p>

      <div className="row" style={{ gap: 12, alignItems: "center" }}>
        <div className="seg" role="group" aria-label="Show" style={{ margin: 0 }}>
          {(["caption", "hashtags"] as SnippetKind[]).map((k) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => { setTab(k); setAdding(false); setMade(""); }}>{TAB_LABEL[k]} ({count(k)})</button>
          ))}
        </div>
        {!!portfolios?.length && (
          <select className="input" aria-label="Client" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: "auto", minWidth: 180 }}>
            <option value="all">All clients</option>
            <option value="">Every client (shared)</option>
            {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name} only</option>)}
          </select>
        )}
        {count(tab) > 6 && <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search" style={{ width: "auto", flex: "1 1 180px", maxWidth: 320 }} />}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {made && <p className="notice ok" role="status">{made}</p>}

      {adding && (
        <section className="card stack" aria-label={tab === "hashtags" ? "New hashtag group" : "New caption"}>
          <h2>{tab === "hashtags" ? "New hashtag group" : "New caption"}</h2>
          <SnippetForm kind={tab} start={{ name: "", text: "", portfolioId: selected?.id ?? "" }} submitLabel="Save" onCancel={() => setAdding(false)}
            onSave={async (d) => { const s = await create({ kind: tab, name: d.name, text: d.text, portfolioId: d.portfolioId || null }); setAdding(false); setMade(`${s.name} is saved. Find it under the text box in Compose.`); }} />
        </section>
      )}

      {!snippets ? <p className="muted">Loading…</p> : !count(tab) ? (
        !adding && (
          <section className="card stack" style={{ alignItems: "flex-start" }}>
            <h2>{tab === "hashtags" ? "No hashtag groups yet" : "No saved captions yet"}</h2>
            <p className="muted">{tab === "hashtags"
              ? "Make a set for each client or topic, like “Bakery” with #bakery #freshbread #mumbaifood, and add the whole set to a post in one click."
              : "Save the lines you type again and again, like “Order by Friday for weekend delivery. Link in bio!”, and add them to a post in one click."}</p>
            {editable ? <button className="btn primary" onClick={() => setAdding(true)}>{tab === "hashtags" ? "Make your first hashtag group" : "Save your first caption"}</button> : <p className="muted">Ask a workspace editor or admin to add some.</p>}
          </section>
        )
      ) : !list.length ? <p className="muted">Nothing matches.</p> : (
        <div className="saved-list">
          {list.map((s) => <SnippetCard key={s.id} s={s} editable={editable} onUse={() => use(s)} api={{ update, remove }} />)}
        </div>
      )}
    </>
  );
}
