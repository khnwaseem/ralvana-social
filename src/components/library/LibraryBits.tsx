"use client";
// Pieces shared by the Media library page and the "From library" picker in Compose and the Calendar:
// a grid tile, the storage meter, the upload button with progress, and the Google Drive and Canva imports.
import { useEffect, useRef, useState } from "react";
import { money } from "@/lib/money";
import {
  canvaDesigns, connectCanvaUrl, fmtBytes, fmtSeconds, GB, importCanva, importDriveFile, pickFromDrive, uploadLibraryFile,
  type CanvaDesign, type LibraryItem, type LibraryView,
} from "@/lib/library";

export function Tile({ item, selected, onClick }: { item: LibraryItem; selected?: boolean; onClick: () => void }) {
  const thumb = item.thumbUrl;
  return (
    <button type="button" className="lib-tile" aria-pressed={!!selected} onClick={onClick} title={item.name}>
      <span className="lib-thumb">
        {thumb ? <img src={thumb} alt="" loading="lazy" /> : <span className="vid-ph">{item.kind === "video" ? "VIDEO" : "IMAGE"}</span>}
      </span>
      {item.kind === "video" && <span className="lib-kind">VIDEO</span>}
      {item.kind === "image" && (item.source === "canva" || item.source === "drive" || item.source === "editor") && <span className={`lib-kind ${item.source}`}>{item.source === "canva" ? "CANVA" : item.source === "drive" ? "DRIVE" : "EDITED"}</span>}
      {item.kind === "video" && item.seconds > 0 && <span className="lib-dur">{fmtSeconds(item.seconds)}</span>}
      <span className="lib-meta">
        <b>{item.name}</b>
        <small>{[item.kind === "image" && item.width ? `${item.width}×${item.height}` : "", fmtBytes(item.bytes)].filter(Boolean).join(" · ")}</small>
      </span>
    </button>
  );
}

/** "1.2 GB of 2 GB free used" with a bar; above the free GB, the part that is paid shows in blue. */
export function StorageMeter({ s, compact = false }: { s: LibraryView["storage"]; compact?: boolean }) {
  const max = s.maxGb * GB, free = s.freeGb * GB;
  const pct = Math.min(100, (s.usedBytes / max) * 100);
  const paid = s.usedBytes > free;
  const price = money(s.rate, s.currency, "rate");
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row between" style={{ gap: 8 }}>
        <span><b>{fmtBytes(s.usedBytes)}</b> <span className="muted">used of {s.maxGb} GB · {s.items} item{s.items === 1 ? "" : "s"}</span></span>
        {!compact && <span className="muted" style={{ fontSize: 13 }}>{s.freeGb} GB free, then {price} per GB a month</span>}
      </div>
      <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={s.maxGb} aria-valuenow={Math.round((s.usedBytes / GB) * 10) / 10} aria-label="Media library storage">
        <span className={paid ? "paid" : undefined} style={{ width: `${pct}%` }} />
        {s.freeGb > 0 && s.freeGb < s.maxGb && <i style={{ left: `${(free / max) * 100}%` }} title={`${s.freeGb} GB free`} />}
      </div>
      {!compact && (paid
        ? <small className="muted">You&apos;re {s.billableGb} GB over the free {s.freeGb} GB, about {money(Math.round((s.rate * s.billableGb) / 100), s.currency)} a month, taken from the wallet day by day. Delete what you no longer need to pay less.</small>
        : <small className="muted">Storage is free up to {s.freeGb} GB. Above that, each GB costs {price} a month (counted per day, from the wallet). Images and videos you post from here cost the usual post price.</small>)}
    </div>
  );
}

type Place = { folderId?: string | null; portfolioId?: string | null };
type Job = { name: string; progress: number | null; error?: string };

/** "Upload" with drag and drop: images and videos, several at once, with progress for each. */
export function useUploads(workspaceId: string, place: Place, onAdded: (items: LibraryItem[]) => void) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const run = async (files: File[]) => {
    const list = files.filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/") || /\.(mkv|mov|avi|3gp)$/i.test(f.name));
    if (!list.length) return;
    setJobs((j) => [...j, ...list.map((f) => ({ name: f.name, progress: null }))]);
    const added: LibraryItem[] = [];
    for (const f of list) {
      try {
        const item = await uploadLibraryFile(workspaceId, f, (p) => setJobs((j) => j.map((x) => (x.name === f.name ? { ...x, progress: p } : x))), place);
        added.push(item);
        setJobs((j) => j.filter((x) => x.name !== f.name));
      } catch (e) {
        setJobs((j) => j.map((x) => (x.name === f.name ? { ...x, error: (e as Error).message } : x)));
      }
    }
    if (added.length) onAdded(added);
  };
  return { jobs, run, clear: () => setJobs((j) => j.filter((x) => !x.error)) };
}

export function UploadJobs({ jobs, onClear }: { jobs: Job[]; onClear: () => void }) {
  if (!jobs.length) return null;
  return (
    <div className="card flat lib-uploads" role="status">
      {jobs.map((j) => (
        <div key={j.name} className="stack" style={{ gap: 2 }}>
          <span className="row between" style={{ gap: 8 }}><span style={{ overflowWrap: "anywhere" }}>{j.name}</span>{!j.error && <span className="muted mono" style={{ fontSize: 12 }}>{j.progress === null ? "Uploading…" : `${Math.round(j.progress * 100)}%`}</span>}</span>
          {j.error ? <small className="error">{j.error}</small> : <progress max={1} value={j.progress ?? undefined} aria-label={`Uploading ${j.name}`} />}
        </div>
      ))}
      {jobs.some((j) => j.error) && <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={onClear}>Clear errors</button>}
    </div>
  );
}

export function UploadButton({ onFiles, primary = true, accept = "image/jpeg,image/png,image/webp,video/*,.mkv,.mov" }: { onFiles: (f: File[]) => void; primary?: boolean; accept?: string }) {
  return (
    <label className={primary ? "btn primary" : "btn"}>
      Upload
      <input type="file" accept={accept} multiple hidden onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
    </label>
  );
}

/** Imports from Google Drive (Picker) and Canva, shown only once switched on in the admin panel. */
export function ImportButtons({ workspaceId, view, place, onAdded, onError, onCanva }: { workspaceId: string; view: LibraryView; place: Place; onAdded: (items: LibraryItem[]) => void; onError: (m: string) => void; onCanva: () => void }) {
  const [busy, setBusy] = useState("");
  const drive = view.imports.drive, canva = view.imports.canva;
  const fromDrive = async () => {
    if (!drive) return;
    onError("");
    try {
      const picked = await pickFromDrive(drive);
      if (!picked?.files.length) return;
      const added: LibraryItem[] = [];
      for (const [i, f] of picked.files.entries()) {
        setBusy(`Copying ${i + 1} of ${picked.files.length} from Google Drive…`);
        try { added.push(await importDriveFile(workspaceId, f.id, picked.token, place)); } catch (e) { onError(`${f.name}: ${(e as Error).message}`); }
      }
      if (added.length) onAdded(added);
    } catch (e) { onError((e as Error).message); }
    finally { setBusy(""); }
  };
  if (!drive && !canva) return null;
  return (
    <>
      {drive && <button type="button" className="btn" onClick={fromDrive} disabled={!!busy}><DriveIcon /> {busy || "Google Drive"}</button>}
      {canva && (canva.connected
        ? <button type="button" className="btn" onClick={onCanva}><CanvaIcon /> Canva</button>
        : <a className="btn" href={connectCanvaUrl(workspaceId)}><CanvaIcon /> Connect Canva</a>)}
    </>
  );
}

const DriveIcon = () => <svg width="18" height="16" viewBox="0 0 87.3 78" aria-hidden="true"><path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L27.5 53H0c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" /><path d="M43.65 25 29.9 1.2c-1.35.8-2.5 1.9-3.3 3.3L1.2 48.5A9 9 0 0 0 0 53h27.5z" fill="#00ac47" /><path d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.5z" fill="#ea4335" /><path d="M43.65 25 57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" /><path d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" /><path d="M73.4 26.5 60.7 4.5c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" /></svg>;
const CanvaIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#7d2ae8" /><path d="M15.6 14.9c-.9 1.4-2.3 2.4-3.9 2.4-2.2 0-3.4-2-3.1-4.4.5-3.6 3.1-6.3 5.5-6.3 1.2 0 1.8.8 1.6 2-.2 1.6-1.5 2.4-2 2.2-.3-.1-.1-.8-.1-.8.4-1.7-.1-2.2-.6-2.2-1.3 0-2.6 2.4-2.9 4.4-.2 1.6.4 2.9 1.7 2.9 1 0 1.9-.6 2.8-1.5.4-.3.8.1.5.6z" fill="#fff" /></svg>;

/** Canva designs to pick from, then "Add as image" (a JPG per page) or "Add as video" (MP4). */
export function CanvaDrawer({ workspaceId, place, name, onAdded, onClose, onDisconnect }: { workspaceId: string; place: Place; name?: string; onAdded: (items: LibraryItem[]) => void; onClose: () => void; onDisconnect: () => void }) {
  const [q, setQ] = useState("");
  const [designs, setDesigns] = useState<CanvaDesign[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [pick, setPick] = useState<CanvaDesign | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const load = async (query: string, cont = "") => {
    try { const r = await canvaDesigns(workspaceId, query, cont); setDesigns((d) => (cont ? [...(d ?? []), ...r.designs] : r.designs)); setNext(r.continuation); setError(""); }
    catch (e) { setError((e as Error).message); setDesigns((d) => d ?? []); }
  };
  useEffect(() => { load(""); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const search = (v: string) => { setQ(v); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => load(v), 350); };
  const add = async (kind: "image" | "video") => {
    if (!pick) return;
    setBusy(kind === "video" ? "Canva is making the video. This can take a minute…" : "Canva is exporting the pages…"); setError("");
    try { onAdded(await importCanva(workspaceId, { designId: pick.id, kind, title: pick.title, vertical: pick.height > pick.width, ...place })); onClose(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(""); }
  };
  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer wide" role="dialog" aria-modal="true" aria-labelledby="canva-h">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="label">Import from Canva{name ? ` · ${name}` : ""}</span>
            <h2 id="canva-h" style={{ fontSize: 22, textTransform: "uppercase", fontStretch: "125%" }}>Your designs</h2>
          </div>
          <button className="btn sm" type="button" onClick={onClose}>Close <span className="mono" style={{ fontSize: 11 }}>Esc</span></button>
        </div>
        <input className="input" type="search" placeholder="Search your Canva designs" value={q} onChange={(e) => search(e.target.value)} aria-label="Search Canva designs" />
        {error && <p className="notice" role="alert">{error}</p>}
        {designs === null ? <p className="muted">Loading your designs…</p> : !designs.length ? <p className="muted">{q ? "No designs match." : "No designs in this Canva account yet."}</p> : (
          <div className="canva-grid">
            {designs.map((d) => (
              <button key={d.id} type="button" className="lib-tile" aria-pressed={pick?.id === d.id} onClick={() => setPick(d)}>
                <span className="lib-thumb">{d.thumbUrl ? <img src={d.thumbUrl} alt="" loading="lazy" /> : <span className="vid-ph">DESIGN</span>}</span>
                <span className="lib-meta"><b>{d.title}</b><small>{d.pages} page{d.pages === 1 ? "" : "s"}</small></span>
              </button>
            ))}
          </div>
        )}
        {next && <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => load(q, next)}>Show more</button>}
        <div className="card flat stack" style={{ position: "sticky", bottom: -24, gap: 10 }}>
          {pick ? <span><b>{pick.title}</b> <span className="muted">· {pick.pages} page{pick.pages === 1 ? "" : "s"}</span></span> : <span className="muted">Pick a design.</span>}
          {busy ? <span className="muted" role="status">{busy}</span> : (
            <div className="row">
              <button type="button" className="btn primary" disabled={!pick} onClick={() => add("image")}>Add as image{pick && pick.pages > 1 ? `s (${Math.min(10, pick.pages)} pages)` : ""}</button>
              <button type="button" className="btn" disabled={!pick} onClick={() => add("video")}>Add as video (MP4)</button>
            </div>
          )}
          <small className="muted">Paid Canva elements need a Canva plan that includes them. <button type="button" className="linkish" onClick={onDisconnect}>Disconnect Canva</button></small>
        </div>
      </aside>
    </>
  );
}
