"use client";
// Media library: images and videos kept once and used again in any post. Folders on the left (a
// menu on phones), search and a filter for images or videos, drag and drop to upload, imports from
// Google Drive and Canva, and the storage the workspace uses against its free and most GB. With a
// portfolio chosen in the sidebar, it shows that portfolio's items and the shared ones, and new
// uploads belong to that portfolio.
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { canPost } from "@/lib/social";
import { usePortfolios, Swatch, type Portfolio } from "@/lib/portfolios";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { InlineMsg } from "@/components/InlineMsg";
import {
  createFolder, deleteFolder, deleteItem, disconnectCanva, fmtBytes, fmtSeconds, playUrl, renameFolder, SOURCE_LABEL, updateItem, useLibrary,
  type LibraryItem,
} from "@/lib/library";
import { LazyImageEditor } from "@/components/editor/LazyImageEditor";
import { CanvaDrawer, ImportButtons, StorageMeter, Tile, UploadButton, UploadJobs, useUploads } from "@/components/library/LibraryBits";

const ALL = "__all";

export default function Library() {
  const { current, user } = useAuth();
  const w = current!;
  const { portfolios, selected: pf } = usePortfolios();
  const [folder, setFolder] = useState<string>(ALL); // ALL, "" (not in a folder) or a folder id
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"" | "image" | "video">("");
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const { view, error, reload } = useLibrary(w.id, { folderId: folder === ALL ? undefined : folder, q: query, kind, portfolioId: pf?.id });
  const [open, setOpen] = useState<LibraryItem | null>(null);
  const [editing, setEditing] = useState<LibraryItem | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [canvaOpen, setCanvaOpen] = useState(false);
  const [over, setOver] = useState(false);
  const editor = canPost(w.role);
  const place = { folderId: folder === ALL || !folder ? null : folder, portfolioId: pf?.id ?? null };
  const added = useCallback((items: LibraryItem[]) => { setMsg({ ok: true, text: `Added ${items.length === 1 ? `"${items[0].name}"` : `${items.length} items`} to the library.` }); reload(); }, [reload]);
  const up = useUploads(w.id, place, added);

  // Back from Canva sign-in: ?canva=ok|cancelled|error&reason=
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get("canva");
    if (!c) return;
    if (c === "ok") { setMsg({ ok: true, text: `Canva is connected${p.get("name") ? ` (${p.get("name")})` : ""}. Pick a design to add.` }); setCanvaOpen(true); }
    else if (c === "error") setMsg({ ok: false, text: p.get("reason") || "Canva couldn't be connected. Please try again." });
    window.history.replaceState(null, "", "/dashboard/library");
  }, []);

  const folders = view?.folders ?? [];
  const folderName = folder === ALL ? "All media" : folder === "" ? "Not in a folder" : folders.find((f) => f.id === folder)?.name ?? "Folder";

  // Folder names are typed in place: "new" in the folder list, "rename" above the grid.
  const [naming, setNaming] = useState<"new" | "rename" | null>(null);
  const [fname, setFname] = useState("");
  const startNaming = (m: "new" | "rename") => { setNaming(m); setFname(m === "rename" ? folders.find((x) => x.id === folder)?.name ?? "" : ""); };
  const saveFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fname.trim()) return;
    try {
      if (naming === "new") { const f = await createFolder(w.id, fname.trim(), pf?.id); setFolder(f.id); }
      else await renameFolder(w.id, folder, fname.trim());
      setNaming(null); reload();
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
  };
  const deleteThis = async () => {
    const f = folders.find((x) => x.id === folder);
    if (!f || !window.confirm(`Delete the folder "${f.name}"? What's in it stays in the library.`)) return;
    try { await deleteFolder(w.id, f.id); setFolder(ALL); reload(); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  };
  const nameForm = (
    <form className="stack" style={{ gap: 6, padding: 6 }} onSubmit={saveFolder}>
      <input className="input" autoFocus maxLength={120} placeholder="Folder name" aria-label="Folder name" value={fname} onChange={(e) => setFname(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setNaming(null); }} />
      <div className="row" style={{ gap: 6 }}><button className="btn sm primary" disabled={!fname.trim()}>{naming === "new" ? "Add folder" : "Save"}</button><button type="button" className="btn sm" onClick={() => setNaming(null)}>Cancel</button></div>
    </form>
  );

  if (!user?.emailVerified) return <><div className="page-h"><h1>Media library</h1></div><NeedsVerifiedEmail what="keep images and videos in the media library" /></>;

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">{pf ? <><Swatch color={pf.color} /> {pf.name} and shared</> : "Every portfolio"}</span>
          <h1>Media library</h1>
        </div>
        {editor && view && (
          <div className="row">
            <UploadButton onFiles={up.run} />
            <ImportButtons workspaceId={w.id} view={view} place={place} onAdded={added} onError={(m) => setMsg(m ? { ok: false, text: m } : null)} onCanva={() => setCanvaOpen(true)} />
          </div>
        )}
      </div>
      <p className="muted" style={{ marginTop: -8, maxWidth: 760 }}>Save images and videos once and use them in any post. Pick them from here in Compose and the Calendar with <b>From library</b>.</p>

      <InlineMsg msg={msg} />
      {error && <p className="notice" role="alert">{error}</p>}
      {view && <div className="card flat"><StorageMeter s={view.storage} /></div>}
      <UploadJobs jobs={up.jobs} onClear={up.clear} />

      <div className="lib">
        <nav className="lib-folders" aria-label="Folders">
          <button type="button" aria-pressed={folder === ALL} onClick={() => setFolder(ALL)}>All media</button>
          <button type="button" aria-pressed={folder === ""} onClick={() => setFolder("")}>Not in a folder</button>
          <span className="label">Folders</span>
          {folders.map((f) => <button key={f.id} type="button" aria-pressed={folder === f.id} onClick={() => setFolder(f.id)}>{f.name}{f.portfolioId && !pf && <PfDot id={f.portfolioId} portfolios={portfolios} />}</button>)}
          {!folders.length && <span className="muted" style={{ fontSize: 13, padding: "0 10px 6px" }}>No folders yet.</span>}
          {editor && (naming === "new" ? nameForm : <button type="button" onClick={() => startNaming("new")} style={{ color: "var(--blue)", fontWeight: 600 }}>+ New folder</button>)}
        </nav>

        <div className="stack" style={{ gap: 16, minWidth: 0 }}
          onDragOver={(e) => { if (editor) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (editor) up.run([...e.dataTransfer.files]); }}>
          <div className="lib-select row" style={{ gap: 8 }}>
            <select className="input" aria-label="Folder" value={folder} onChange={(e) => setFolder(e.target.value)} style={{ flex: 1 }}>
              <option value={ALL}>All media</option>
              <option value="">Not in a folder</option>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            {editor && <button type="button" className="btn sm" onClick={() => startNaming("new")}>New folder</button>}
          </div>
          {naming === "new" && <div className="lib-select">{nameForm}</div>}
          <div className="lib-bar">
            <h2 style={{ fontSize: 20, textTransform: "uppercase", fontStretch: "125%" }}>{folderName}</h2>
            <div className="row" style={{ gap: 8, flex: "1 1 320px", justifyContent: "flex-end" }}>
              <input className="input" type="search" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the library" />
              <div className="seg" role="group" aria-label="Show">
                {([["", "All"], ["image", "Images"], ["video", "Videos"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}
              </div>
            </div>
          </div>
          {editor && folder !== ALL && folder !== "" && (naming === "rename" ? <div style={{ maxWidth: 360 }}>{nameForm}</div> : (
            <div className="row" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => startNaming("rename")}>Rename folder</button><button type="button" className="btn sm danger" onClick={deleteThis}>Delete folder</button></div>
          ))}

          {!view ? <p className="muted">Loading…</p> : view.items.length ? (
            <div className="lib-grid">{view.items.map((it) => <Tile key={it.id} item={it} selected={open?.id === it.id} onClick={() => setOpen(it)} />)}</div>
          ) : (
            <div className={`lib-drop${over ? " over" : ""}`}>
              <b>{query || kind ? "Nothing matches." : folder === ALL ? "Your library is empty." : "This folder is empty."}</b>
              {editor && !query && <span className="muted">Drop images or videos here, or use Upload{view.imports.drive || view.imports.canva ? ", Google Drive or Canva" : ""}.</span>}
              {editor && !query && <UploadButton onFiles={up.run} primary={false} />}
            </div>
          )}
          {view && view.items.length > 0 && editor && <div className={`lib-drop${over ? " over" : ""}`} style={{ padding: 14 }}><span className="muted">Drop more images or videos here to add them{folder !== ALL && folder ? ` to ${folderName}` : ""}.</span></div>}
        </div>
      </div>

      {open && <ItemPanel key={open.id} workspaceId={w.id} portfolios={portfolios} item={open} folders={folders} editor={editor} onClose={() => setOpen(null)} onChanged={(it) => { setOpen(it); reload(); }} onEdit={() => setEditing(open)} onDeleted={() => { setOpen(null); setMsg({ ok: true, text: `Deleted "${open.name}".` }); reload(); }} />}
      {editing?.url && (
        <LazyImageEditor workspaceId={w.id} src={editing.url} name={editing.name} place={{ folderId: editing.folderId, portfolioId: editing.portfolioId }}
          onClose={() => setEditing(null)}
          onSaved={(it) => { setEditing(null); setOpen(it); setMsg({ ok: true, text: `Saved "${it.name}" as a new copy. The original is unchanged.` }); reload(); }} />
      )}
      {canvaOpen && view?.imports.canva?.connected && (
        <CanvaDrawer workspaceId={w.id} place={place} name={view.imports.canva.name} onAdded={added} onClose={() => setCanvaOpen(false)}
          onDisconnect={async () => { await disconnectCanva(w.id).catch(() => null); setCanvaOpen(false); setMsg({ ok: true, text: "Canva is disconnected." }); reload(); }} />
      )}
    </>
  );
}

function ItemPanel({ workspaceId, item, folders, portfolios, editor, onClose, onChanged, onDeleted, onEdit }: { workspaceId: string; item: LibraryItem; folders: { id: string; name: string }[]; portfolios: Portfolio[] | null; editor: boolean; onClose: () => void; onChanged: (i: LibraryItem) => void; onDeleted: () => void; onEdit: () => void }) {
  const [name, setName] = useState(item.name);
  const [video, setVideo] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (item.kind === "video") playUrl(workspaceId, item.id).then(setVideo).catch(() => null); }, [item]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const save = async (body: Parameters<typeof updateItem>[2]) => {
    setErr("");
    try { onChanged(await updateItem(workspaceId, item.id, body)); } catch (e) { setErr((e as Error).message); }
  };
  const remove = async () => {
    if (!window.confirm(`Delete "${item.name}" from the library?${item.uses ? " Posts already made with it keep it." : ""}`)) return;
    setBusy(true); setErr("");
    try { await deleteItem(workspaceId, item.id); onDeleted(); } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  const facts = useMemo(() => [
    ["Type", item.kind === "video" ? `Video${item.seconds ? `, ${fmtSeconds(item.seconds)}` : ""}` : "Image (JPEG)"],
    ["Size", `${item.width ? `${item.width}×${item.height} · ` : ""}${fmtBytes(item.bytes)}`],
    ["From", SOURCE_LABEL[item.source]],
    ["Added", `${new Date(item.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}${item.createdByName ? ` by ${item.createdByName}` : ""}`],
    ["Used", item.uses ? `in ${item.uses} post${item.uses === 1 ? "" : "s"}${item.lastUsedAt ? `, last on ${new Date(item.lastUsedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}` : ""}` : "Not yet"],
  ], [item]);
  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="item-h">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div className="stack" style={{ gap: 6, minWidth: 0 }}>
            <span className="label">{item.kind === "video" ? "Video" : "Image"}</span>
            <h2 id="item-h" style={{ fontSize: 20, overflowWrap: "anywhere" }}>{item.name}</h2>
          </div>
          <button className="btn sm" type="button" onClick={onClose}>Close <span className="mono" style={{ fontSize: 11 }}>Esc</span></button>
        </div>
        <div className="lib-preview">
          {item.kind === "video" ? (video ? <video src={video} controls playsInline poster={item.thumbUrl ?? undefined} /> : <span className="muted" style={{ padding: 40 }}>Loading the video…</span>) : <img src={item.url!} alt={item.name} />}
        </div>
        <div className="row">
          <Link className="btn primary" href={`/dashboard/compose?library=${item.id}`}>Use in a post</Link>
          {item.kind === "image" && editor && item.url && <button type="button" className="btn" onClick={onEdit}>Edit image</button>}
          {item.kind === "image" && <a className="btn" href={item.url!} target="_blank" rel="noreferrer">Open full size</a>}
        </div>
        {err && <p className="notice" role="alert">{err}</p>}
        {editor ? (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); if (name.trim() && name.trim() !== item.name) save({ name: name.trim() }); }}>
            <label className="field">Name
              <span className="row" style={{ flexWrap: "nowrap" }}><input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /><button className="btn" disabled={!name.trim() || name.trim() === item.name}>Save</button></span>
            </label>
            <label className="field">Folder
              <select value={item.folderId ?? ""} onChange={(e) => save({ folderId: e.target.value || null })}>
                <option value="">Not in a folder</option>
                {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </label>
            {!!portfolios?.length && (
              <label className="field">Portfolio
                <select value={item.portfolioId ?? ""} onChange={(e) => save({ portfolioId: e.target.value || null })}>
                  <option value="">Shared with every portfolio</option>
                  {portfolios.map((p) => <option key={p.id} value={p.id}>{p.name} only</option>)}
                </select>
                <small>A client&apos;s logos and photos can stay with that client&apos;s portfolio.</small>
              </label>
            )}
          </form>
        ) : <p className="muted">You can use this in posts. Ask an admin for an editor seat to rename or delete library items.</p>}
        <dl className="lib-facts">{facts.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}</dl>
        {editor && <button type="button" className="btn danger" style={{ alignSelf: "flex-start" }} onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Delete from library"}</button>}
      </aside>
    </>
  );
}

function PfDot({ id, portfolios }: { id: string; portfolios: { id: string; color: "blue" | "teal" | "amber" | "midnight"; name: string }[] | null }) {
  const p = portfolios?.find((x) => x.id === id);
  return p ? <span title={p.name}><Swatch color={p.color} size={10} /></span> : null;
}
