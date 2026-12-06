"use client";
// "How-to videos": a button at the top right of every dashboard page that opens a library of short feature videos.
// The list is managed in Ralvana Admin → How-to videos (site "social") and read from the public API
// (GET /learn?site=social). The button only shows once at least one video is published.
// Videos for the page you're on come first. Watched videos are remembered on this browser.
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "@/lib/api";
import { SUPPORT_EMAIL } from "@/lib/site";

export type LearnVideo = {
  id: string; title: string; summary: string; category: string; page: string; steps: string[]; durationSec: number | null;
  youtube: string; video: string; poster: string; captions: string;
};

let cached: Promise<LearnVideo[]> | null = null;
const loadVideos = () => (cached ??= api<{ videos: LearnVideo[] }>("/learn?site=social").then((r) => r.videos ?? []).catch(() => { cached = null; return []; }));
const minutes = (s: number | null) => (s ? `${Math.max(1, Math.round(s / 60))} min` : "");
const thumb = (v: LearnVideo) => v.poster || (v.youtube ? `https://i.ytimg.com/vi/${v.youtube}/mqdefault.jpg` : "");

const SEEN = "social.learn.seen";
const onPage = (v: LearnVideo, path: string) => !!v.page && (v.page === "/dashboard" ? path === v.page : path === v.page || path.startsWith(v.page + "/"));
const PlayIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>;

/** Until a video is published it shows `fallback` (the Watch tutorial link) instead. `phone` is the icon-only button beside Menu. */
export function LearnButton({ fallback = null, phone = false }: { fallback?: React.ReactNode; phone?: boolean }) {
  const [open, setOpen] = useState(false);
  const [videos, setVideos] = useState<LearnVideo[] | null>(null);
  useEffect(() => { loadVideos().then(setVideos); }, []);
  if (!videos) return null;
  if (!videos.length) return <>{fallback}</>;
  return (
    <>
      {phone
        ? <button type="button" className="btn sm learn-btn learn-phone" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label="How-to videos" title="How-to videos"><PlayIcon /></button>
        : <button type="button" className="btn sm learn-btn" onClick={() => setOpen(true)} aria-haspopup="dialog"><PlayIcon />How-to videos</button>}
      {/* On the page body, not inside the menu (on phones the button sits in the dark sidebar). */}
      {open && createPortal(<LearnLibrary videos={videos} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function LearnLibrary({ videos, onClose }: { videos: LearnVideo[]; onClose: () => void }) {
  const path = usePathname() ?? "/dashboard";
  const sorted = useMemo(() => [...videos.filter((v) => onPage(v, path)), ...videos.filter((v) => !onPage(v, path))], [videos, path]);
  const cats = useMemo(() => ["All", ...Array.from(new Set(videos.map((v) => v.category)))], [videos]);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<string>(() => sorted[0]?.id ?? "");
  const [seen, setSeen] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(SEEN) ?? "[]"); } catch { return []; } });
  const markSeen = (id: string) => setSeen((s) => { if (s.includes(id)) return s; const n = [...s, id]; localStorage.setItem(SEEN, JSON.stringify(n)); return n; });
  const list = sorted.filter((v) => (cat === "All" || v.category === cat) && (!q || `${v.title} ${v.summary}`.toLowerCase().includes(q.toLowerCase())));
  const v = videos.find((x) => x.id === pick) ?? sorted[0];
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    box.current?.focus();
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <button type="button" className="scrim learn-scrim" aria-label="Close" onClick={onClose} />
      <div className="learn" role="dialog" aria-modal="true" aria-label="How-to videos" tabIndex={-1} ref={box}>
        <header className="learn-h">
          <div className="stack" style={{ gap: 4 }}>
            <span className="kicker">Learn Ralvana Social</span>
            <h2>How-to videos</h2>
          </div>
          <span className="muted learn-count">{seen.filter((id) => videos.some((x) => x.id === id)).length} of {videos.length} watched</span>
          <button type="button" className="btn sm" onClick={onClose}>Close</button>
        </header>
        <div className="learn-body">
          <section className="learn-player" aria-live="polite">
            {v && (
              <>
                <div className="learn-frame">
                  {v.youtube
                    ? <iframe key={v.id} src={`https://www.youtube-nocookie.com/embed/${v.youtube}?autoplay=1&rel=0&modestbranding=1&cc_load_policy=1`} title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen onLoad={() => markSeen(v.id)} />
                    : <video key={v.id} controls autoPlay playsInline preload="metadata" crossOrigin="anonymous" poster={v.poster || undefined} onPlay={() => markSeen(v.id)}>
                        <source src={v.video} type="video/mp4" />
                        {v.captions && <track kind="captions" src={v.captions} srcLang="en" label="English" default />}
                      </video>}
                </div>
                <div className="row between" style={{ gap: 10 }}>
                  <span className="row" style={{ gap: 6 }}><span className="badge blue">{v.category}</span>{v.durationSec ? <span className="badge mono">{minutes(v.durationSec)}</span> : null}{onPage(v, path) && <span className="badge teal">This page</span>}</span>
                </div>
                <h3>{v.title}</h3>
                <p className="muted">{v.summary}</p>
                {!!v.steps?.length && <ol className="learn-steps">{v.steps.map((s) => <li key={s}>{s}</li>)}</ol>}
              </>
            )}
          </section>
          <aside className="learn-list">
            <input className="input" type="search" placeholder="Search videos" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search videos" />
            <div className="learn-cats" role="group" aria-label="Topic">
              {cats.map((c) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
            </div>
            <ul>
              {list.map((x) => (
                <li key={x.id}>
                  <button type="button" className="learn-item" aria-current={x.id === v?.id ? "true" : undefined} onClick={() => setPick(x.id)}>
                    <span className="learn-thumb" style={thumb(x) ? { backgroundImage: `url(${thumb(x)})` } : undefined}><PlayIcon /></span>
                    <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                      <b>{x.title}</b>
                      <span className="muted">{[minutes(x.durationSec), onPage(x, path) ? "This page" : ""].filter(Boolean).join(" · ")}</span>
                    </span>
                    {seen.includes(x.id) && <span className="learn-seen" title="Watched">✓</span>}
                  </button>
                </li>
              ))}
              {!list.length && <li className="muted" style={{ padding: 12 }}>No videos match.</li>}
            </ul>
          </aside>
        </div>
        <footer className="learn-f muted">Still stuck? Write to <a className="link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</footer>
      </div>
    </>
  );
}
