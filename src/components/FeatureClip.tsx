"use client";
// A short, silent loop of the real app (recorded with sample data, never customer data).
// Nothing downloads until the clip scrolls near the screen; it plays only while visible.
// With "reduce motion" switched on, it shows a still frame and plays only if the visitor asks.
import { useEffect, useRef, useState } from "react";

export type Clip = { name: string; alt: string };

export function FeatureClip({ name, alt }: Clip) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false); // paused by the visitor, or by reduce motion
  const held = useRef(false); // the same, for the scroll observer

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { held.current = true; setPaused(true); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { if (!held.current) v.play().catch(() => {}); }
      else v.pause();
    }, { rootMargin: "200px 0px", threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  function toggle() {
    const v = ref.current;
    if (!v) return;
    if (v.paused) { held.current = false; setPaused(false); v.play().catch(() => {}); }
    else { held.current = true; setPaused(true); v.pause(); }
  }

  return (
    <figure className="clip">
      <video
        ref={ref} muted loop playsInline preload="none" width={960} height={640}
        poster={`/media/features/${name}.jpg`} aria-label={alt}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      >
        <source src={`/media/features/${name}.webm`} type="video/webm" />
        <source src={`/media/features/${name}.mp4`} type="video/mp4" />
      </video>
      <button type="button" className="clip-btn" onClick={toggle} aria-label={playing ? `Pause: ${alt}` : `Play: ${alt}`}>
        <span aria-hidden="true">{playing ? "❚❚" : "▶"}</span>
      </button>
    </figure>
  );
}
