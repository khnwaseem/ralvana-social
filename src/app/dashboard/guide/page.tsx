"use client";
// Video guide: one narrated walkthrough of the whole dashboard, with English captions and chapters.
// Signed-in people only: the dashboard needs a session, and the API checks it again for the video,
// its poster and captions (GET /guide/social, ralvana-backend routes/guide.js), so the files can't be
// opened from a link without signing in. crossOrigin="use-credentials" sends the session cookie to the
// API host; the API answers with CORS for this site.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";

type Guide = { title: string; durationSec: number | null; chapters: { at: number; title: string }[]; video: string; poster: string; captions: string };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function VideoGuidePage() {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    api<Guide>("/guide/social").then(setGuide).catch((e) => setError(e instanceof ApiError && e.status === 404 ? "The video guide isn't ready yet. Please check back soon." : "We couldn't load the video guide. Please try again."));
  }, []);

  const jump = (at: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = at;
    v.play().catch(() => { /* the person can press play */ });
    v.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  const chapters = guide?.chapters ?? [];
  const playing = chapters.reduce((cur, c, i) => (now >= c.at ? i : cur), -1);

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">Help</span><h1>Video guide</h1></div>
        <Link className="btn" href="/dashboard/support">Contact us</Link>
      </div>
      <p className="muted" style={{ maxWidth: "70ch", marginTop: -8 }}>
        How to use every part of Ralvana Social, start to finish{guide?.durationSec ? ` (${Math.round(guide.durationSec / 60)} minutes)` : ""}. It uses sample brands, so your own accounts and posts stay private. Pick a chapter to jump straight to it. Captions are in English: press CC in the player to turn them off.
      </p>
      {error && <p className="notice" role="status">{error}</p>}
      {!guide && !error && <p className="muted">Loading the video…</p>}
      {guide && (
        <div className="guide-grid">
          <div className="card flat" style={{ padding: 0, background: "#000" }}>
            <video ref={video} controls preload="metadata" playsInline crossOrigin="use-credentials" poster={guide.poster || undefined}
              style={{ display: "block", width: "100%", height: "auto", aspectRatio: "16 / 10", background: "#000" }}
              onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)} aria-label={guide.title}>
              <source src={guide.video} type="video/mp4" />
              {guide.captions && <track kind="captions" src={guide.captions} srcLang="en" label="English" default />}
              Your browser can&apos;t play this video.
            </video>
          </div>
          {chapters.length > 0 && (
            <nav className="card stack" aria-label="Chapters" style={{ gap: 4, padding: 14 }}>
              <span className="label" style={{ padding: "2px 6px 6px" }}>Chapters</span>
              <ol className="guide-chapters">
                {chapters.map((c, i) => (
                  <li key={c.at}>
                    <button type="button" aria-current={i === playing ? "true" : undefined} onClick={() => jump(c.at)}>
                      <span className="mono">{clock(c.at)}</span> {c.title}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </div>
      )}
    </>
  );
}
