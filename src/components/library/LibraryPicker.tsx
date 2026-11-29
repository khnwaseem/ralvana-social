"use client";
// "From library" in Compose and the Calendar: a drawer with the media library (images or videos),
// search and folders, and Upload to add something new on the way. Picking an item hands it back.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePortfolios } from "@/lib/portfolios";
import { useLibrary, type LibraryItem } from "@/lib/library";
import { StorageMeter, Tile, UploadButton, UploadJobs, useUploads } from "./LibraryBits";

export function LibraryPicker({ workspaceId, kind, onPick, onClose, busy = "" }: { workspaceId: string; kind: "image" | "video"; onPick: (item: LibraryItem) => void; onClose: () => void; busy?: string }) {
  const { selected: pf } = usePortfolios();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState<string | undefined>(undefined);
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const { view, error, reload } = useLibrary(workspaceId, { kind, q: query, folderId: folder, portfolioId: pf?.id });
  const added = useCallback((items: LibraryItem[]) => { reload(); if (items.length === 1 && items[0].kind === kind) onPick(items[0]); }, [reload, kind, onPick]);
  const up = useUploads(workspaceId, { folderId: folder || null, portfolioId: pf?.id ?? null }, added);
  // Esc closes only this picker, not the drawer under it (capture, then stop).
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }; window.addEventListener("keydown", k, true); return () => window.removeEventListener("keydown", k, true); }, [onClose]);
  const word = kind === "video" ? "videos" : "images";
  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} style={{ zIndex: 29 }} />
      <aside className="drawer wide" role="dialog" aria-modal="true" aria-labelledby="lib-pick-h" style={{ zIndex: 30 }}>
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="label">Media library{pf ? ` · ${pf.name} and shared` : ""}</span>
            <h2 id="lib-pick-h" style={{ fontSize: 22, textTransform: "uppercase", fontStretch: "125%" }}>Pick {kind === "video" ? "a video" : "an image"}</h2>
          </div>
          <button className="btn sm" type="button" onClick={onClose}>Close <span className="mono" style={{ fontSize: 11 }}>Esc</span></button>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <input className="input" type="search" placeholder={`Search ${word}`} value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${word}`} style={{ flex: "1 1 200px", width: "auto" }} />
          {!!view?.folders.length && (
            <select className="input" aria-label="Folder" value={folder ?? "__all"} onChange={(e) => setFolder(e.target.value === "__all" ? undefined : e.target.value)} style={{ flex: "0 1 200px", width: "auto" }}>
              <option value="__all">All folders</option>
              <option value="">Not in a folder</option>
              {view.folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          )}
          <UploadButton onFiles={up.run} primary={false} accept={kind === "video" ? "video/*,.mkv,.mov" : "image/jpeg,image/png,image/webp"} />
        </div>
        {busy && <p className="notice ok" role="status">{busy}</p>}
        {error && <p className="notice" role="alert">{error}</p>}
        <UploadJobs jobs={up.jobs} onClear={up.clear} />
        {!view ? <p className="muted">Loading…</p> : view.items.length ? (
          <div className="lib-grid">{view.items.map((it) => <Tile key={it.id} item={it} onClick={() => onPick(it)} />)}</div>
        ) : (
          <div className="lib-drop">
            <b>{query ? "Nothing matches." : `No ${word} in the library yet.`}</b>
            <span className="muted">Upload one here, or bring them in from Google Drive and Canva on the <Link href="/dashboard/library">Media library</Link> page.</span>
          </div>
        )}
        {view && <div style={{ marginTop: "auto" }}><StorageMeter s={view.storage} compact /></div>}
      </aside>
    </>
  );
}
