"use client";
// "Saved captions" and "Hashtag groups" buttons under a post's text (Compose and the Calendar's
// quick post). One click puts a saved text where the cursor is, or a hashtag set at the end
// (skipping tags already there). The team can also save the text they're writing, or its hashtags,
// for next time. Free.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Swatch, usePortfolios } from "@/lib/portfolios";
import { MAX_TAGS, SNIPPET_NAME_MAX, hashtagsIn, insertSnippet, snippetsFor, useSnippets, type Snippet, type SnippetKind } from "@/lib/snippets";

type Props = {
  workspaceId: string;
  text: string;
  /** The new text, and where the cursor should go. */
  onText: (text: string, caret: number) => void;
  /** The post's text box, so a caption lands at the cursor. */
  textarea?: React.RefObject<HTMLTextAreaElement | null>;
  /** Accounts picked for the post: their portfolios' snippets are offered too. */
  accountIds?: string[];
  /** Owners, admins and editors can save new ones. */
  canSave?: boolean;
};

const LABEL: Record<SnippetKind, string> = { caption: "Saved captions", hashtags: "Hashtag groups" };

export function SnippetPicker({ workspaceId, text, onText, textarea, accountIds = [], canSave = true }: Props) {
  const { snippets, create, markUsed } = useSnippets(workspaceId);
  const { portfolios, selected } = usePortfolios();
  const [open, setOpen] = useState<SnippetKind | null>(null);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const fit = useMemo(() => snippetsFor(snippets ?? [], portfolios, { selectedId: selected?.id, accountIds }), [snippets, portfolios, selected, accountIds]);
  const count = (k: SnippetKind) => fit.filter((s) => s.kind === k).length;
  const list = useMemo(() => {
    if (!open) return [];
    const needle = q.trim().toLowerCase();
    return fit.filter((s) => s.kind === open && (!needle || s.name.toLowerCase().includes(needle) || s.text.toLowerCase().includes(needle)));
  }, [fit, open, q]);
  // Where the person last left the cursor in the text box (only once they've clicked or typed in it).
  const caretRef = useRef<{ start: number; end: number } | null>(null);
  useEffect(() => {
    const el = textarea?.current;
    if (!el) return;
    const keep = () => { caretRef.current = { start: el.selectionStart, end: el.selectionEnd }; };
    const evs = ["select", "keyup", "click", "input"] as const;
    evs.forEach((e) => el.addEventListener(e, keep));
    return () => evs.forEach((e) => el.removeEventListener(e, keep));
  }, [textarea, snippets]);
  const pfOf = (s: Snippet) => (s.portfolioId ? portfolios?.find((p) => p.id === s.portfolioId) : undefined);

  if (!snippets) return null;
  const toggle = (k: SnippetKind) => { setOpen((o) => (o === k ? null : k)); setQ(""); setMsg(""); setSaving(false); };

  const use = (s: Snippet) => {
    const el = textarea?.current;
    const r = insertSnippet(text, s, el && el.value === text ? caretRef.current : null);
    if (r.text === text) { setMsg(`Every hashtag in ${s.name} is already in the post.`); return; }
    onText(r.text, r.caret);
    markUsed(s.id);
    setMsg(s.kind === "hashtags"
      ? `Added ${s.name}${r.skipped ? ` (${r.skipped} already in the post)` : ""}.`
      : `Added ${s.name}.`);
    caretRef.current = { start: r.caret, end: r.caret };
    requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(r.caret, r.caret); } });
  };

  const tagsHere = hashtagsIn(text);
  const canSaveNow = open === "hashtags" ? tagsHere.length > 0 : text.trim().length > 0;

  return (
    <div className="snip" role="group" aria-label="Saved captions and hashtag groups">
      <div className="row" style={{ gap: 8, alignItems: "center" }}>
        {(["caption", "hashtags"] as SnippetKind[]).map((k) => (
          <button key={k} type="button" className="chip-btn snip-btn" aria-expanded={open === k} aria-pressed={open === k} onClick={() => toggle(k)}>
            <span aria-hidden="true" className="snip-ico">{k === "caption" ? "❝" : "#"}</span>
            {LABEL[k]} <span className="snip-n">{count(k)}</span>
          </button>
        ))}
        <Link href="/dashboard/saved" className="link" style={{ fontSize: 14 }}>Manage</Link>
      </div>

      {open && (
        <div className="snip-panel">
          {fit.filter((s) => s.kind === open).length > 6 && (
            <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${LABEL[open].toLowerCase()}`} aria-label={`Search ${LABEL[open].toLowerCase()}`} />
          )}
          {list.length ? (
            <ul className="snip-list">
              {list.map((s) => {
                const pf = pfOf(s);
                return (
                  <li key={s.id}>
                    <button type="button" className="snip-item" onClick={() => use(s)} title={s.text}>
                      <span className="snip-name">
                        {pf && <Swatch color={pf.color} size={10} />}
                        <b>{s.name}</b>
                        {pf && <span className="muted" style={{ fontWeight: 500 }}>· {pf.name}</span>}
                        <span className="snip-add" aria-hidden="true">+ Add</span>
                      </span>
                      <span className="snip-text">{s.kind === "hashtags" ? `${(s.tags ?? []).length} tags · ${s.text}` : s.text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              {q ? "Nothing matches that." : open === "caption"
                ? "No saved captions yet. Save lines you use often, like an offer, a sign-off or a call to action."
                : "No hashtag groups yet. Save sets of hashtags you use often, like one per client or topic."}
            </p>
          )}
          {canSave && (saving
            ? <SaveForm kind={open} text={open === "hashtags" ? tagsHere.join(" ") : text.trim()} accountIds={accountIds}
                onCancel={() => setSaving(false)}
                onSave={async (b) => { const s = await create(b); setSaving(false); setMsg(`Saved ${s.name}.`); }} />
            : <button type="button" className="btn sm" disabled={!canSaveNow} onClick={() => { setSaving(true); setMsg(""); }} title={canSaveNow ? undefined : open === "hashtags" ? "Write some #hashtags in the post first" : "Write the post first"}>
                {open === "hashtags" ? `Save this post's hashtags${tagsHere.length ? ` (${tagsHere.length})` : ""}` : "Save this text as a caption"}
              </button>)}
        </div>
      )}
      {msg && <small className="muted" role="status">{msg}</small>}
    </div>
  );
}

function SaveForm({ kind, text, accountIds, onSave, onCancel }: {
  kind: SnippetKind; text: string; accountIds: string[];
  onSave: (b: { kind: SnippetKind; name: string; text: string; portfolioId: string | null }) => Promise<void>; onCancel: () => void;
}) {
  const { portfolios, selected } = usePortfolios();
  // Suggest the client this post is for: the sidebar's portfolio, else the one holding every picked account.
  const guess = selected?.id ?? (portfolios ?? []).find((p) => accountIds.length > 0 && accountIds.every((a) => p.accountIds.includes(a)))?.id ?? "";
  const [name, setName] = useState("");
  const [pf, setPf] = useState(guess);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tooMany = kind === "hashtags" && text.split(/\s+/).length > MAX_TAGS;
  // Not a <form>: this sits inside the post's own form, and forms can't nest.
  const save = async () => {
    if (busy || !name.trim() || tooMany) return;
    setBusy(true); setError("");
    try { await onSave({ kind, name: name.trim(), text, portfolioId: pf || null }); } catch (err) { setError((err as Error).message); setBusy(false); }
  };
  return (
    <div className="snip-save" role="group" aria-label={kind === "hashtags" ? "Save hashtag group" : "Save caption"}>
      <span className="snip-text" style={{ WebkitLineClamp: 2 }}>{text}</span>
      <div className="row" style={{ gap: 8, alignItems: "flex-end" }}>
        <label className="field" style={{ margin: 0, flex: "1 1 180px" }}>Name
          <input value={name} maxLength={SNIPPET_NAME_MAX} required autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }} placeholder={kind === "hashtags" ? "e.g. Bakery tags" : "e.g. Weekend offer"} />
        </label>
        {!!portfolios?.length && (
          <label className="field" style={{ margin: 0, flex: "1 1 160px" }}>For
            <select value={pf} onChange={(e) => setPf(e.target.value)}>
              <option value="">Every client</option>
              {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
      </div>
      {tooMany && <small className="error">A group holds up to {MAX_TAGS} hashtags. Only the first {MAX_TAGS} can be saved, so remove a few first.</small>}
      {error && <small className="error" role="alert">{error}</small>}
      <div className="row" style={{ gap: 8 }}>
        <button type="button" className="btn sm primary" disabled={busy || !name.trim() || tooMany} onClick={save}>{busy ? "Saving…" : "Save"}</button>
        <button type="button" className="btn sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
