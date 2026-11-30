"use client";
// Carousels in Compose: the post's images in order (MediaStrip), reordered by dragging or with the
// arrow buttons (which also work on phones and with the keyboard), and a swipeable preview
// (CarouselPreview) with dots, like Instagram and LinkedIn show it.
import { useEffect, useRef, useState } from "react";

export type StripImage = { id: string; preview: string; library?: boolean };

const move = <T,>(list: T[], from: number, to: number) => {
  if (to < 0 || to >= list.length || from === to) return list;
  const out = [...list];
  const [it] = out.splice(from, 1);
  out.splice(to, 0, it);
  return out;
};

export function MediaStrip({ items, onChange, onKeep, over = 0 }: {
  items: StripImage[];
  onChange: (list: StripImage[]) => void;
  /** Saves one image in the media library. */
  onKeep?: (id: string) => void;
  /** Images past this many are marked: no network in the post takes them (0 = none). */
  over?: number;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const say = (s: string) => setSaid(s);
  return (
    <div className="stack" style={{ gap: 6 }}>
      <ol className="media-strip" aria-label="Images, in the order they show">
        {items.map((m, i) => (
          <li
            key={m.id}
            className={`media-tile${drag === i ? " dragging" : ""}${overIdx === i && drag !== null && drag !== i ? " drop" : ""}${over && i >= over ? " extra" : ""}`}
            draggable
            onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i)); }}
            onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
            onDragLeave={() => setOverIdx((x) => (x === i ? null : x))}
            onDrop={(e) => { e.preventDefault(); if (drag !== null) { onChange(move(items, drag, i)); say(`Image moved to position ${i + 1}.`); } setDrag(null); setOverIdx(null); }}
            onDragEnd={() => { setDrag(null); setOverIdx(null); }}
          >
            <img src={m.preview} alt={`Image ${i + 1}`} draggable={false} />
            <span className="media-n mono" aria-hidden="true">{i + 1}</span>
            {i === 0 && items.length > 1 && <span className="media-first">Cover</span>}
            <span className="media-tools">
              <button type="button" className="btn xs" aria-label={`Move image ${i + 1} left`} disabled={i === 0} onClick={() => { onChange(move(items, i, i - 1)); say(`Image moved to position ${i}.`); }}>←</button>
              <button type="button" className="btn xs" aria-label={`Move image ${i + 1} right`} disabled={i === items.length - 1} onClick={() => { onChange(move(items, i, i + 1)); say(`Image moved to position ${i + 2}.`); }}>→</button>
              <button type="button" className="btn xs" aria-label={`Remove image ${i + 1}`} onClick={() => { onChange(items.filter((x) => x.id !== m.id)); say(`Image ${i + 1} removed.`); }}>×</button>
            </span>
            {onKeep && (m.library
              ? <span className="media-lib" title="In your media library">✓ Library</span>
              : <button type="button" className="media-lib btn xs" onClick={() => onKeep(m.id)}>Save</button>)}
          </li>
        ))}
      </ol>
      <span className="sr-only" role="status" aria-live="polite">{said}</span>
    </div>
  );
}

/** A swipeable preview of several images, with dots and a counter. */
export function CarouselPreview({ images }: { images: string[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  useEffect(() => { setAt((x) => Math.min(x, Math.max(0, images.length - 1))); }, [images.length]);
  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };
  return (
    <div className="carousel-pv">
      <div className="carousel-track" ref={track} onScroll={(e) => { const el = e.currentTarget; setAt(Math.round(el.scrollLeft / Math.max(1, el.clientWidth))); }} tabIndex={0} aria-label={`Carousel, image ${at + 1} of ${images.length}`}>
        {images.map((src, i) => <img key={`${src}${i}`} src={src} alt="" draggable={false} />)}
      </div>
      <span className="carousel-count mono">{at + 1}/{images.length}</span>
      {at > 0 && <button type="button" className="carousel-arrow prev" aria-label="Previous image" onClick={() => go(at - 1)}>‹</button>}
      {at < images.length - 1 && <button type="button" className="carousel-arrow next" aria-label="Next image" onClick={() => go(at + 1)}>›</button>}
      <div className="carousel-dots" aria-hidden="true">{images.map((_, i) => <span key={i} className={i === at ? "on" : ""} />)}</div>
    </div>
  );
}

/** A LinkedIn document post's look: the title bar over the first page. */
export function DocumentPreview({ title, name, bytes }: { title: string; name: string; bytes: number }) {
  return (
    <div className="doc-pv">
      <div className="doc-pv-page" aria-hidden="true"><span className="doc-pv-pdf mono">PDF</span><span className="doc-pv-swipe">Swipe through the pages →</span></div>
      <div className="doc-pv-bar"><b>{title || name.replace(/\.pdf$/i, "")}</b><span className="muted mono" style={{ fontSize: 12 }}>{name} · {bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`}</span></div>
    </div>
  );
}
