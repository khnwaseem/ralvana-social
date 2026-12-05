"use client";
// Import from another app: Eskillsfy Media Studio (media.eskillsfy.com) opens this page in a new tab
// with "Send to Ralvana" and hands over the finished image or video with window.postMessage. Nothing
// goes through a server in between: the file is uploaded from this browser into the workspace's
// media library (the normal library upload), then Compose opens with it and the suggested caption.
//
// Messages (only from the tab that opened this one, and only from IMPORT_ORIGINS):
//   this page → opener   { type: "ralvana:ready" }            sent on load (and again after login)
//   opener → this page   { type: "ralvana:files", source, files: [{ name, blob, caption? }] }
//   this page → opener   { type: "ralvana:done", ok }          after the upload, so the other app can say so
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { canPost } from "@/lib/social";
import { saveDraft } from "@/lib/calendar";
import { fmtBytes, uploadLibraryFile, type LibraryItem } from "@/lib/library";
import { usePortfolios } from "@/lib/portfolios";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { InlineMsg } from "@/components/InlineMsg";

/** Apps allowed to hand files to Ralvana. NEXT_PUBLIC_IMPORT_ORIGINS adds more (comma-separated), for local testing. */
const IMPORT_ORIGINS = ["https://media.eskillsfy.com", ...(process.env.NEXT_PUBLIC_IMPORT_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean)];
const SOURCE_NAME: Record<string, string> = { "https://media.eskillsfy.com": "Eskillsfy Media Studio" };
const MAX_BYTES = 1024 * 1024 * 1024; // 1 GB, as the library takes
const OK_TYPE = /^(image\/(jpeg|png|webp|gif|avif)|video\/(mp4|webm|quicktime))$/;

type Incoming = { name: string; file: File; url: string; caption: string; kind: "image" | "video" };

export default function ImportPage() {
  const { current, user } = useAuth();
  const w = current!;
  const router = useRouter();
  const { selected: pf } = usePortfolios();
  const [from, setFrom] = useState("");
  const [items, setItems] = useState<Incoming[]>([]);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState("");
  const [waited, setWaited] = useState(false);
  const opener = useRef<{ win: Window; origin: string } | null>(null);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (!IMPORT_ORIGINS.includes(e.origin) || !window.opener || e.source !== window.opener) return;
      const d = e.data as { type?: string; files?: { name?: unknown; blob?: unknown; caption?: unknown }[] };
      if (d?.type !== "ralvana:files" || !Array.isArray(d.files)) return;
      const got: Incoming[] = [];
      for (const f of d.files.slice(0, 10)) {
        if (!(f.blob instanceof Blob) || !OK_TYPE.test(f.blob.type) || f.blob.size > MAX_BYTES) continue;
        const name = String(f.name ?? "file").replace(/[\\/:*?"<>|]+/g, " ").slice(0, 120) || "file";
        const file = new File([f.blob], name, { type: f.blob.type });
        got.push({ name, file, url: URL.createObjectURL(file), caption: String(f.caption ?? "").slice(0, 5000), kind: f.blob.type.startsWith("video/") ? "video" : "image" });
      }
      if (!got.length) { setErr("The file couldn't be read. Images (JPG, PNG, WebP) and videos (MP4, WebM, MOV) can be imported."); return; }
      opener.current = { win: e.source as Window, origin: e.origin };
      setFrom(SOURCE_NAME[e.origin] ?? new URL(e.origin).host);
      setItems(got);
      setCaption(got.find((g) => g.caption)?.caption ?? "");
      setErr("");
    };
    window.addEventListener("message", onMsg);
    // Tell the app that opened us we're ready. postMessage needs the exact origin, so try each allowed one.
    if (window.opener) for (const o of IMPORT_ORIGINS) { try { window.opener.postMessage({ type: "ralvana:ready" }, o); } catch { /* other origin */ } }
    const t = setTimeout(() => setWaited(true), 4000);
    return () => { window.removeEventListener("message", onMsg); clearTimeout(t); };
  }, []);
  useEffect(() => () => items.forEach((i) => URL.revokeObjectURL(i.url)), [items]);

  if (!user?.emailVerified) return <><div className="page-h"><h1>Import</h1></div><NeedsVerifiedEmail what="import images and videos into the media library" /></>;

  const save = async (compose: boolean) => {
    if (!items.length || busy) return;
    setBusy(true); setErr(""); setProgress(0);
    try {
      const done: LibraryItem[] = [];
      for (const [i, it] of items.entries()) {
        done.push(await uploadLibraryFile(w.id, it.file, (p) => setProgress((i + p) / items.length), { portfolioId: pf?.id ?? null }));
      }
      try { opener.current?.win.postMessage({ type: "ralvana:done", ok: true }, opener.current.origin); } catch { /* the other tab is gone */ }
      if (compose) {
        if (caption.trim()) saveDraft({ text: caption.trim(), accountIds: [] });
        router.push(`/dashboard/compose?library=${encodeURIComponent(done[0].id)}${caption.trim() ? "&draft=1" : ""}`);
      } else router.push("/dashboard/library");
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-h"><h1>Import{from ? ` from ${from}` : ""}</h1></div>
      {!items.length ? (
        <div className="card">
          {err ? <InlineMsg msg={{ ok: false, text: err }} /> : !waited || window.opener ? <p className="muted">Waiting for the file from the other tab…</p> : (
            <p className="muted">Nothing to import here. In Eskillsfy Media Studio, finish an image or video and click <b>Send to Ralvana</b>; it opens this page with the file.</p>
          )}
        </div>
      ) : (
        <div className="card">
          <div className="row" style={{ gap: 14, flexWrap: "wrap", alignItems: "flex-start" }}>
            {items.map((it) => (
              <figure key={it.url} style={{ margin: 0, width: 240 }}>
                {it.kind === "video" ? <video src={it.url} controls playsInline style={{ width: "100%", maxHeight: 320, background: "#000" }} />
                  : <img src={it.url} alt={it.name} style={{ width: "100%", maxHeight: 320, objectFit: "contain", border: "1px solid var(--line)" }} />}
                <figcaption className="muted" style={{ fontSize: 12, marginTop: 6 }}>{it.name} · {fmtBytes(it.file.size)}</figcaption>
              </figure>
            ))}
          </div>
          <label className="field" style={{ marginTop: 16 }}>
            Caption (optional, you can change it in Compose)
            <textarea rows={3} value={caption} maxLength={5000} onChange={(e) => setCaption(e.target.value)} />
          </label>
          <InlineMsg msg={err ? { ok: false, text: err } : null} />
          {!canPost(w.role) ? <p className="muted">Your role in {w.name} can&apos;t add to the media library. Ask an owner or admin.</p> : (
            <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <button type="button" className="btn primary" disabled={busy} onClick={() => save(true)}>{busy ? `Uploading… ${Math.round(progress * 100)}%` : "Add to library and write a post"}</button>
              <button type="button" className="btn" disabled={busy} onClick={() => save(false)}>Add to library only</button>
            </div>
          )}
          <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>Saved to the {w.name} media library{pf ? ` (${pf.name})` : ""}. Schedule and post it from Ralvana as usual.</p>
        </div>
      )}
    </>
  );
}
