"use client";
// Image editor for Compose and the Media library: pick a network's shape (crop by dragging and
// zooming the photo, or fit it whole on a colour or blurred background), add text, add a logo or
// watermark (brand kit, media library or a file), and pick a filter look. Saving keeps a new copy
// in the media library (the original is untouched), which counts toward the library's storage.
// Built on fabric.js (MIT), loaded only when the editor opens.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Canvas, FabricImage, FabricObject, Textbox } from "fabric";
import { LibraryPicker } from "@/components/library/LibraryPicker";
import { uploadLibraryImage, type LibraryItem } from "@/lib/library";
import {
  blobToCanvas, brandBits, clearWhite, COLORS, FONTS, hasWhiteCorners, loadPicture, loadWebFont, LOOKS, rotated, shapeOf, SHAPES, toJpeg,
  type BrandBits, type ShapeId, type TextFont,
} from "@/lib/imageEditor";
import "./ImageEditor.css";

type Fabric = typeof import("fabric");
type Tab = "size" | "text" | "logo" | "look";
type Kind = "text" | "logo";
type LogoMeta = { orig: HTMLCanvasElement; clear: HTMLCanvasElement | null; see: boolean };

export type ImageEditorProps = {
  workspaceId: string;
  /** The picture to edit (a library URL, a post image URL or a blob: URL). */
  src: string;
  name: string;
  /** Shape to start with, e.g. the one that suits the post's networks. */
  start?: ShapeId;
  /** Shown under the shapes in Compose: which networks the post goes to. */
  hint?: string;
  place?: { folderId?: string | null; portfolioId?: string | null };
  onSaved: (item: LibraryItem) => void;
  onClose: () => void;
};

const MAX_SIDE = 2048;
const kindOf = (o: FabricObject | null | undefined): Kind | null => (o ? ((o as unknown as { rk?: Kind }).rk ?? null) : null);

export default function ImageEditor({ workspaceId, src, name, start = "original", hint, place = {}, onSaved, onClose }: ImageEditorProps) {
  const holder = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const F = useRef<Fabric | null>(null);
  const cv = useRef<Canvas | null>(null);
  const photo = useRef<FabricImage | null>(null);
  const blurBg = useRef<FabricImage | null>(null);
  const source = useRef<HTMLCanvasElement | null>(null);
  const original = useRef<HTMLCanvasElement | null>(null);
  const size = useRef({ w: 1080, h: 1080 });
  const logos = useRef(new WeakMap<FabricObject, LogoMeta>());

  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [tab, setTab] = useState<Tab>("size");
  const [shape, setShape] = useState<ShapeId>(start);
  const [fit, setFit] = useState<"fill" | "fit">("fill");
  const fitRef = useRef<"fill" | "fit">("fill");
  const [bg, setBg] = useState<"blur" | string>("blur");
  const [zoom, setZoom] = useState(1);
  const [look, setLook] = useState("none");
  const [adj, setAdj] = useState({ bright: 0, contrast: 0, sat: 0 });
  const [sel, setSel] = useState<FabricObject | null>(null);
  const [, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  const [brand, setBrand] = useState<BrandBits>({ logos: [], colors: [], fonts: [] });
  const [libOpen, setLibOpen] = useState(false);
  const [fonts, setFonts] = useState<TextFont[]>(FONTS);

  // ---------- layout ----------
  /** Fits the canvas on screen; the scene keeps the output's real pixel size. */
  const fitView = useCallback(() => {
    const c = cv.current, box = stage.current;
    if (!c || !box) return;
    const { w, h } = size.current;
    const cs = getComputedStyle(box);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 10, padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 10; // + border and shadow
    const s = Math.min((box.clientWidth - padX) / w, (box.clientHeight - padY) / h, 1);
    c.setDimensions({ width: Math.max(1, Math.floor(w * s)), height: Math.max(1, Math.floor(h * s)) });
    c.setZoom(s);
    c.requestRenderAll();
  }, []);

  /** Places the photo: covering the frame (crop) or whole inside it (fit), at the zoom. */
  const placePhoto = useCallback((recentre: boolean, z = zoom, mode = fit) => {
    const p = photo.current, el = source.current;
    if (!p || !el) return;
    const { w, h } = size.current;
    const base = mode === "fill" ? Math.max(w / el.width, h / el.height) : Math.min(w / el.width, h / el.height);
    fitRef.current = mode;
    p.set({ scaleX: base * z, scaleY: base * z });
    if (recentre) p.set({ left: w / 2, top: h / 2 });
    clampPhoto();
    p.setCoords();
    const b = blurBg.current;
    if (b) {
      const cover = Math.max(w / el.width, h / el.height) * 1.08;
      b.set({ scaleX: cover, scaleY: cover, left: w / 2, top: h / 2, visible: mode === "fit" && bg === "blur" });
    }
    cv.current?.requestRenderAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, fit, bg]);

  /** In crop mode the photo can't be dragged so far that the frame shows an empty edge. */
  function clampPhoto() {
    const p = photo.current;
    if (!p || fitRef.current !== "fill") return;
    const { w, h } = size.current;
    const pw = p.getScaledWidth(), ph = p.getScaledHeight();
    const minX = w - pw / 2, maxX = pw / 2, minY = h - ph / 2, maxY = ph / 2;
    p.set({ left: Math.min(maxX, Math.max(minX, p.left)), top: Math.min(maxY, Math.max(minY, p.top)) });
  }

  /** Sets the output size for a shape, keeping text and logos in the same relative place. */
  const applyShape = useCallback((id: ShapeId) => {
    const el = source.current, c = cv.current;
    if (!el || !c) return;
    const s = shapeOf(id);
    const old = size.current;
    const next = id === "original" ? (() => { const k = Math.min(1, MAX_SIDE / Math.max(el.width, el.height)); return { w: Math.round(el.width * k), h: Math.round(el.height * k) }; })() : { w: s.w, h: s.h };
    const k = Math.min(next.w, next.h) / Math.min(old.w, old.h);
    for (const o of c.getObjects()) {
      if (!kindOf(o)) continue;
      o.set({ left: (o.left / old.w) * next.w, top: (o.top / old.h) * next.h, scaleX: o.scaleX * k, scaleY: o.scaleY * k });
      if (kindOf(o) === "text") (o as Textbox).set({ width: Math.min((o as Textbox).width ?? next.w, next.w * 0.92 / o.scaleX) });
      o.setCoords();
    }
    size.current = next;
    fitView();
    placePhoto(true);
    refresh();
  }, [fitView, placePhoto]);

  // ---------- start ----------
  useEffect(() => {
    let dead = false;
    let ro: ResizeObserver | null = null;
    (async () => {
      try {
        const [fab, pic] = await Promise.all([import("fabric"), loadPicture(src, MAX_SIDE)]);
        await Promise.all(FONTS.slice(0, 3).map((f) => document.fonts.load(`${f.weight} 40px "${f.family}"`).catch(() => null)));
        if (dead || !holder.current) return;
        F.current = fab; source.current = pic; original.current = pic;
        const el = document.createElement("canvas");
        holder.current.appendChild(el);
        const c = new fab.Canvas(el, { preserveObjectStacking: true, selection: false, backgroundColor: "#ffffff", enableRetinaScaling: true });
        cv.current = c;
        const b = new fab.FabricImage(pic, { selectable: false, evented: false, visible: false });
        b.filters = [new fab.filters.Blur({ blur: 0.45 }), new fab.filters.Brightness({ brightness: -0.06 })];
        b.applyFilters();
        blurBg.current = b;
        const p = new fab.FabricImage(pic, { hasControls: false, hasBorders: false, lockRotation: true, hoverCursor: "grab", moveCursor: "grabbing" });
        photo.current = p;
        c.add(b, p);
        c.on("object:moving", (e) => { if (e.target === photo.current) clampPhoto(); });
        const pick = () => { const o = c.getActiveObject() ?? null; setSel(kindOf(o) ? o : null); if (kindOf(o) === "text") setTab("text"); else if (kindOf(o) === "logo") setTab("logo"); };
        c.on("selection:created", pick); c.on("selection:updated", pick); c.on("selection:cleared", () => setSel(null));
        c.on("object:modified", refresh); c.on("text:changed", refresh);
        ro = new ResizeObserver(() => fitView());
        if (stage.current) ro.observe(stage.current);
        setReady(true);
      } catch (e) { if (!dead) setErr((e as Error).message || "The editor couldn't start. Try again."); }
    })();
    brandBits(workspaceId, place.portfolioId).then(async (b) => {
      if (dead) return;
      setBrand(b);
      const extra: TextFont[] = [];
      for (const f of b.fonts) if (!FONTS.some((x) => x.family === f) && (await loadWebFont(f))) extra.push({ label: `${f} (brand)`, family: f, weight: 700 });
      if (!dead && extra.length) setFonts([...extra, ...FONTS]);
    });
    return () => { dead = true; ro?.disconnect(); cv.current?.dispose(); cv.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  // First layout once fabric is up.
  useEffect(() => { if (ready) applyShape(shape); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ready]);

  // Fit mode background.
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    c.backgroundColor = fit === "fit" && bg !== "blur" ? bg : "#ffffff";
    placePhoto(false);
  }, [fit, bg, placePhoto]);

  // Filters on the photo (and the blurred background, so they match).
  useEffect(() => {
    const fab = F.current, p = photo.current;
    if (!fab || !p) return;
    const f = fab.filters;
    const list: InstanceType<typeof f.BaseFilter>[] = [];
    if (look === "bright") list.push(new f.Brightness({ brightness: 0.08 }), new f.Contrast({ contrast: 0.08 }));
    if (look === "warm") list.push(new f.ColorMatrix({ matrix: [1.08, 0, 0, 0, 0.02, 0, 1.02, 0, 0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 1, 0] }));
    if (look === "cool") list.push(new f.ColorMatrix({ matrix: [0.92, 0, 0, 0, 0, 0, 1.0, 0, 0, 0, 0, 0, 1.1, 0, 0.03, 0, 0, 0, 1, 0] }));
    if (look === "vivid") list.push(new f.Saturation({ saturation: 0.35 }), new f.Contrast({ contrast: 0.1 }));
    if (look === "fade") list.push(new f.Contrast({ contrast: -0.15 }), new f.Brightness({ brightness: 0.06 }), new f.Saturation({ saturation: -0.2 }));
    if (look === "mono") list.push(new f.Grayscale());
    if (look === "vintage") list.push(new f.Sepia(), new f.Contrast({ contrast: -0.05 }));
    if (adj.bright) list.push(new f.Brightness({ brightness: adj.bright / 100 }));
    if (adj.contrast) list.push(new f.Contrast({ contrast: adj.contrast / 100 }));
    if (adj.sat) list.push(new f.Saturation({ saturation: adj.sat / 100 }));
    p.filters = list;
    p.applyFilters();
    cv.current?.requestRenderAll();
  }, [look, adj, ready]);

  // Delete removes the chosen text or logo (not while typing).
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (libOpen) return;
      const t = e.target as HTMLElement;
      const typing = t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable || (sel as unknown as { isEditing?: boolean })?.isEditing;
      if (e.key === "Escape" && !typing) { e.stopPropagation(); onClose(); }
      if ((e.key === "Delete" || e.key === "Backspace") && sel && !typing) { e.preventDefault(); removeSel(); }
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, libOpen, onClose]);

  // ---------- size tools ----------
  const chooseShape = (id: ShapeId) => { setShape(id); setZoom(1); applyShape(id); };
  const turn = () => {
    const p = photo.current, b = blurBg.current;
    if (!source.current || !p || !b) return;
    source.current = rotated(source.current);
    p.setElement(source.current); b.setElement(source.current);
    p.applyFilters(); b.applyFilters();
    if (shape === "original") applyShape("original"); else placePhoto(true);
  };
  const flip = () => { const p = photo.current; if (!p) return; p.set({ flipX: !p.flipX }); cv.current?.requestRenderAll(); refresh(); };

  // ---------- text ----------
  const addText = () => {
    const fab = F.current, c = cv.current;
    if (!fab || !c) return;
    const { w, h } = size.current;
    const font = fonts[0];
    const t = new fab.Textbox("Your text here", {
      left: w / 2, top: h * 0.16, width: w * 0.8, textAlign: "center", fontFamily: font.family, fontWeight: font.weight,
      fontSize: Math.round(Math.min(w, h) * 0.085), fill: "#FFFFFF", lineHeight: 1.1, splitByGrapheme: false,
      shadow: new fab.Shadow({ color: "rgba(0,0,0,0.45)", blur: 14, offsetX: 0, offsetY: 2 }),
      borderColor: "#3B5BFD", cornerColor: "#3B5BFD", cornerStyle: "rect", transparentCorners: false, cornerSize: 14,
    });
    (t as unknown as { rk: Kind }).rk = "text";
    c.add(t); c.setActiveObject(t); c.requestRenderAll();
    setSel(t); setTab("text");
  };
  const setText = (patch: Partial<Textbox>) => { if (!sel || kindOf(sel) !== "text") return; sel.set(patch); sel.setCoords(); cv.current?.requestRenderAll(); refresh(); };

  // ---------- logo ----------
  const addLogo = async (load: () => Promise<HTMLCanvasElement>) => {
    const fab = F.current, c = cv.current;
    if (!fab || !c) return;
    setBusy("Adding the logo…"); setErr("");
    try {
      const orig = await load();
      const white = hasWhiteCorners(orig);
      const clear = white ? clearWhite(orig) : null;
      const { w, h } = size.current;
      const scale = (Math.min(w, h) * 0.22) / Math.max(orig.width, orig.height);
      const img = new fab.FabricImage(clear ?? orig, {
        scaleX: scale, scaleY: scale, opacity: 0.9, lockUniScaling: true,
        borderColor: "#3B5BFD", cornerColor: "#3B5BFD", cornerStyle: "rect", transparentCorners: false, cornerSize: 14,
      });
      img.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false });
      (img as unknown as { rk: Kind }).rk = "logo";
      logos.current.set(img, { orig, clear, see: !!clear });
      c.add(img);
      placeAt(img, "br");
      c.setActiveObject(img); c.requestRenderAll();
      setSel(img); setTab("logo");
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(""); }
  };
  const placeAt = (o: FabricObject, spot: string) => {
    const { w, h } = size.current;
    const m = Math.min(w, h) * 0.04;
    const ow = o.getScaledWidth(), oh = o.getScaledHeight();
    const x = spot.includes("l") ? m + ow / 2 : spot.includes("r") ? w - m - ow / 2 : w / 2;
    const y = spot.includes("t") ? m + oh / 2 : spot.includes("b") ? h - m - oh / 2 : h / 2;
    o.set({ left: x, top: y }); o.setCoords(); cv.current?.requestRenderAll(); refresh();
  };
  const logoSize = (pct: number) => {
    if (!sel) return;
    const el = (sel as FabricImage).getElement() as HTMLCanvasElement;
    const { w, h } = size.current;
    const s = (Math.min(w, h) * pct / 100) / Math.max(el.width, el.height);
    sel.set({ scaleX: s, scaleY: s }); sel.setCoords(); cv.current?.requestRenderAll(); refresh();
  };
  const seeThrough = (on: boolean) => {
    const m = sel && logos.current.get(sel);
    if (!m) return;
    if (on && !m.clear) m.clear = clearWhite(m.orig);
    m.see = on;
    (sel as FabricImage).setElement(on ? m.clear! : m.orig);
    sel!.setCoords(); cv.current?.requestRenderAll(); refresh();
  };

  // ---------- layers ----------
  function removeSel() {
    const c = cv.current;
    if (!c || !sel) return;
    c.remove(sel); c.discardActiveObject(); c.requestRenderAll(); setSel(null);
  }
  const front = () => { const c = cv.current; if (c && sel) { c.bringObjectToFront(sel); c.requestRenderAll(); } };

  const reset = () => {
    const c = cv.current, p = photo.current, b = blurBg.current;
    if (!c || !p || !b || !original.current) return;
    for (const o of [...c.getObjects()]) if (kindOf(o)) c.remove(o);
    source.current = original.current;
    p.setElement(source.current); b.setElement(source.current); p.set({ flipX: false });
    setLook("none"); setAdj({ bright: 0, contrast: 0, sat: 0 }); setFit("fill"); setBg("blur"); setZoom(1); setSel(null);
    setShape(start); applyShape(start);
  };

  // ---------- save ----------
  const save = async () => {
    const c = cv.current;
    if (!c) return;
    setBusy("Saving a copy to your media library…"); setErr("");
    try {
      c.discardActiveObject();
      // Draw at the full output size (not the on-screen size), then fit the view again.
      const { w, h } = size.current;
      c.setDimensions({ width: w, height: h }); c.setZoom(1);
      const out = c.toCanvasElement(1);
      fitView();
      const jpeg = await toJpeg(out);
      const sh = shapeOf(shape);
      const label = shape === "original" ? "edited" : `${sh.label.toLowerCase()} ${sh.ratio}`;
      const file = new File([jpeg], `${name.replace(/\s*\((edited|[a-z]+ [\d.:]+)\)$/i, "")} (${label}).jpg`, { type: "image/jpeg" });
      const item = await uploadLibraryImage(workspaceId, file, place, "editor");
      onSaved(item);
    } catch (e) { setErr((e as Error).message); setBusy(""); }
  };

  const isText = kindOf(sel) === "text", isLogo = kindOf(sel) === "logo";
  const t = isText ? (sel as Textbox) : null;
  const logoMeta = isLogo && sel ? logos.current.get(sel) : undefined;
  const logoPct = isLogo && sel ? Math.round((Math.max(sel.getScaledWidth(), sel.getScaledHeight()) / Math.min(size.current.w, size.current.h)) * 100) : 22;
  const palette = [...new Set([...brand.colors.map((x) => x.toUpperCase()), ...COLORS])];
  const sh = shapeOf(shape);

  return (
    <div className="ie" role="dialog" aria-modal="true" aria-labelledby="ie-h">
      <header className="ie-top">
        <div className="stack" style={{ gap: 2, minWidth: 0 }}>
          <span className="label">Image editor</span>
          <h2 id="ie-h" className="ie-name">{name}</h2>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <button type="button" className="btn sm" onClick={reset} disabled={!ready || !!busy}>Start over</button>
          <button type="button" className="btn sm" onClick={onClose} disabled={!!busy && busy.startsWith("Saving")}>Cancel</button>
          <button type="button" className="btn sm primary" onClick={save} disabled={!ready || !!busy}>{busy.startsWith("Saving") ? "Saving…" : "Save copy"}</button>
        </div>
      </header>

      <div className="ie-body">
        <div className="ie-stage" ref={stage} onPointerDown={(e) => { if (e.target === e.currentTarget) { cv.current?.discardActiveObject(); cv.current?.requestRenderAll(); } }}>
          <div ref={holder} className="ie-canvas" />
          {!ready && !err && <p className="muted ie-wait">Loading the editor…</p>}
          {ready && <span className="ie-dims mono">{size.current.w}×{size.current.h}</span>}
        </div>

        <aside className="ie-panel">
          <div className="ie-tabs" role="tablist" aria-label="Tools">
            {([["size", "Size"], ["text", "Text"], ["logo", "Logo"], ["look", "Filters"]] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
          {err && <p className="notice" role="alert" style={{ margin: 0 }}>{err}</p>}
          {busy && !busy.startsWith("Saving") && <p className="notice ok" role="status" style={{ margin: 0 }}>{busy}</p>}

          {tab === "size" && (
            <div className="stack ie-sec">
              <span className="label">Shape</span>
              <div className="ie-shapes">
                {SHAPES.map((s) => (
                  <button key={s.id} type="button" aria-pressed={shape === s.id} onClick={() => chooseShape(s.id)} disabled={!ready} title={s.nets}>
                    <i style={s.w ? { aspectRatio: `${s.w} / ${s.h}` } : { aspectRatio: "4 / 3", borderStyle: "dashed" }} />
                    <b>{s.label}</b><small className="mono">{s.ratio}</small>
                  </button>
                ))}
              </div>
              <p className="muted ie-note">{sh.nets}{sh.w ? `, ${sh.w}×${sh.h}.` : "."}{sh.note ? ` ${sh.note}` : ""}{hint ? <><br />{hint}</> : null}</p>
              <span className="label">Photo</span>
              <div className="seg" role="group" aria-label="How the photo fills the shape">
                <button type="button" aria-pressed={fit === "fill"} onClick={() => { setFit("fill"); setZoom(1); placePhoto(true, 1, "fill"); }}>Crop to fill</button>
                <button type="button" aria-pressed={fit === "fit"} onClick={() => { setFit("fit"); setZoom(1); placePhoto(true, 1, "fit"); }}>Fit whole photo</button>
              </div>
              <label className="field">Zoom <input type="range" min={fit === "fill" ? 1 : 0.4} max={3} step={0.01} value={zoom} onChange={(e) => { const z = +e.target.value; setZoom(z); placePhoto(false, z); }} /></label>
              <p className="muted ie-note">{fit === "fill" ? "Drag the photo to choose what stays in the frame." : "The whole photo shows; the rest of the frame is filled."}</p>
              {fit === "fit" && (
                <div className="stack" style={{ gap: 8 }}>
                  <span className="label">Background</span>
                  <div className="ie-swatches">
                    <button type="button" className="ie-blur" aria-pressed={bg === "blur"} onClick={() => setBg("blur")} title="Blurred photo">Blur</button>
                    {palette.map((c) => <button key={c} type="button" aria-pressed={bg === c} style={{ background: c }} onClick={() => setBg(c)} aria-label={`Colour ${c}`} />)}
                    <input type="color" aria-label="Other colour" value={bg.startsWith("#") ? bg : "#ffffff"} onChange={(e) => setBg(e.target.value)} />
                  </div>
                </div>
              )}
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn sm" onClick={turn} disabled={!ready}>Rotate ↻</button>
                <button type="button" className="btn sm" onClick={flip} disabled={!ready}>Flip ⇋</button>
              </div>
            </div>
          )}

          {tab === "text" && (
            <div className="stack ie-sec">
              <button type="button" className="btn primary" onClick={addText} disabled={!ready}>+ Add text</button>
              {t ? (
                <>
                  <label className="field">Text
                    <textarea rows={2} value={t.text ?? ""} onFocus={(e) => { if (e.target.value === "Your text here") e.target.select(); }} onChange={(e) => setText({ text: e.target.value })} />
                  </label>
                  <label className="field">Font
                    <select value={t.fontFamily as string} onChange={(e) => { const f = fonts.find((x) => x.family === e.target.value)!; setText({ fontFamily: f.family, fontWeight: f.weight }); }}>
                      {fonts.map((f) => <option key={f.family} value={f.family}>{f.label}</option>)}
                    </select>
                  </label>
                  <label className="field">Size <input type="range" min={12} max={Math.round(Math.min(size.current.w, size.current.h) * 0.25)} value={Math.round((t.fontSize ?? 40) * (t.scaleX ?? 1))} onChange={(e) => setText({ fontSize: +e.target.value / (t.scaleX ?? 1) })} /></label>
                  <span className="label">Colour</span>
                  <div className="ie-swatches">
                    {palette.map((c) => <button key={c} type="button" aria-pressed={String(t.fill).toUpperCase() === c} style={{ background: c }} onClick={() => setText({ fill: c })} aria-label={`Text colour ${c}`} />)}
                    <input type="color" aria-label="Other text colour" value={String(t.fill).startsWith("#") ? String(t.fill) : "#ffffff"} onChange={(e) => setText({ fill: e.target.value })} />
                  </div>
                  <span className="label">Style</span>
                  <div className="row" style={{ gap: 6 }}>
                    <div className="seg" role="group" aria-label="Align">
                      {(["left", "center", "right"] as const).map((a) => <button key={a} type="button" aria-pressed={t.textAlign === a} onClick={() => setText({ textAlign: a })}>{a === "left" ? "Left" : a === "center" ? "Centre" : "Right"}</button>)}
                    </div>
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <button type="button" className="btn sm" aria-pressed={!!t.textBackgroundColor} onClick={() => setText({ textBackgroundColor: t.textBackgroundColor ? "" : String(t.fill).toUpperCase() === "#FFFFFF" ? "#0F1B3D" : "#FFFFFF" })}>{t.textBackgroundColor ? "Remove band" : "Add band behind"}</button>
                    <button type="button" className="btn sm" aria-pressed={!!t.shadow} onClick={() => setText({ shadow: t.shadow ? null : new F.current!.Shadow({ color: "rgba(0,0,0,0.45)", blur: 14, offsetX: 0, offsetY: 2 }) })}>{t.shadow ? "No shadow" : "Shadow"}</button>
                  </div>
                  <LayerButtons onFront={front} onRemove={removeSel} />
                </>
              ) : <p className="muted ie-note">Add text, or tap text on the picture to change it. Drag to move; pull a corner to resize or turn it.</p>}
            </div>
          )}

          {tab === "logo" && (
            <div className="stack ie-sec">
              {brand.logos.length > 0 && (
                <>
                  <span className="label">Brand kit</span>
                  <div className="ie-logos">
                    {brand.logos.map((l) => <button key={l.id} type="button" onClick={() => addLogo(() => loadPicture(l.url, 1024))} disabled={!ready || !!busy} title={l.label}><img src={l.url} alt={l.label} /></button>)}
                  </div>
                </>
              )}
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn sm" onClick={() => setLibOpen(true)} disabled={!ready || !!busy}>From library</button>
                <label className="btn sm">Upload a logo
                  <input type="file" hidden accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) addLogo(() => blobToCanvas(f, 1024)); }} />
                </label>
              </div>
              {!brand.logos.length && <p className="muted ie-note">Logos saved in your brand kit show here. A PNG with a see-through background looks best.</p>}
              {isLogo && sel ? (
                <>
                  <span className="label">Position</span>
                  <div className="ie-grid9" role="group" aria-label="Position">
                    {["tl", "t", "tr", "l", "c", "r", "bl", "b", "br"].map((p) => <button key={p} type="button" onClick={() => placeAt(sel, p)} aria-label={`Move to ${p}`}><i /></button>)}
                  </div>
                  <label className="field">Size <input type="range" min={5} max={80} value={logoPct} onChange={(e) => logoSize(+e.target.value)} /></label>
                  <label className="field">Opacity <input type="range" min={10} max={100} value={Math.round((sel.opacity ?? 1) * 100)} onChange={(e) => { sel.set({ opacity: +e.target.value / 100 }); cv.current?.requestRenderAll(); refresh(); }} /></label>
                  <label className="row" style={{ gap: 8, fontWeight: 600, fontSize: 14 }}>
                    <input type="checkbox" checked={!!logoMeta?.see} onChange={(e) => seeThrough(e.target.checked)} /> Remove white background
                  </label>
                  <LayerButtons onFront={front} onRemove={removeSel} />
                </>
              ) : <p className="muted ie-note">Pick a logo to add it. Tap it on the picture to move, resize or fade it into a watermark.</p>}
            </div>
          )}

          {tab === "look" && (
            <div className="stack ie-sec">
              <span className="label">Look</span>
              <div className="ie-looks">
                {LOOKS.map((l) => <button key={l.id} type="button" aria-pressed={look === l.id} onClick={() => setLook(l.id)} disabled={!ready}><i className={`ie-look-${l.id}`} />{l.label}</button>)}
              </div>
              <label className="field">Brightness <input type="range" min={-40} max={40} value={adj.bright} onChange={(e) => setAdj((a) => ({ ...a, bright: +e.target.value }))} /></label>
              <label className="field">Contrast <input type="range" min={-40} max={40} value={adj.contrast} onChange={(e) => setAdj((a) => ({ ...a, contrast: +e.target.value }))} /></label>
              <label className="field">Saturation <input type="range" min={-100} max={60} value={adj.sat} onChange={(e) => setAdj((a) => ({ ...a, sat: +e.target.value }))} /></label>
              <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => { setLook("none"); setAdj({ bright: 0, contrast: 0, sat: 0 }); }}>Clear filters</button>
            </div>
          )}

          <p className="muted ie-note ie-foot">Saving keeps a new copy in your media library; the original stays as it is. It counts toward your library storage. Editing is free.</p>
        </aside>
      </div>
      {busy.startsWith("Saving") && <div className="ie-saving" role="status"><span className="notice ok">{busy}</span></div>}
      {libOpen && <LibraryPicker workspaceId={workspaceId} kind="image" onClose={() => setLibOpen(false)} onPick={(it) => { setLibOpen(false); if (it.url) addLogo(() => loadPicture(it.url!, 1024)); }} />}
    </div>
  );
}

function LayerButtons({ onFront, onRemove }: { onFront: () => void; onRemove: () => void }) {
  return (
    <div className="row" style={{ gap: 8 }}>
      <button type="button" className="btn sm" onClick={onFront}>Bring to front</button>
      <button type="button" className="btn sm danger" onClick={onRemove}>Delete</button>
    </div>
  );
}
