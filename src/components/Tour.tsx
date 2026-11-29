"use client";
// A short guided tour of the dashboard menu: each step lights up one menu item (data-tour="…" in the
// dashboard layout) and says what it's for. Steps whose item isn't in the menu are skipped. On phones,
// where the menu is folded away, the steps show in the middle of the screen without the light.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { NAV_REVEAL } from "@/lib/onboarding";

type Step = { target?: string; title: string; body: string };
const STEPS: Step[] = [
  { title: "Welcome to Ralvana Social", body: "A quick look around, then we'll get your first post scheduled. It takes about two minutes." },
  { target: "settings", title: "Connect your channels", body: "Settings is where you connect Instagram, Facebook, LinkedIn, YouTube and the rest, and invite your team." },
  { target: "compose", title: "Write once, post everywhere", body: "Compose takes one post to every channel you tick, now or at a time you pick. Stuck for words? Start from a sample post." },
  { target: "calendar", title: "Plan the month", body: "The Calendar shows everything that's planned. Drag a post to move it, or click a day to add one." },
  { target: "queue", title: "Keep an eye on it", body: "The Queue lists what's scheduled, published or failed, with a Retry button if a network says no." },
  { target: "analytics", title: "See what works", body: "Analytics shows reach and engagement for each channel once your posts are out." },
  { target: "billing", title: "Pay only for what you use", body: "Every month starts with a free allowance. Beyond it, posts come off your prepaid wallet, and Usage & billing shows each one." },
];

const visible = (el: Element | null): el is HTMLElement => !!el && (el as HTMLElement).offsetParent !== null && el.getBoundingClientRect().width > 0;
const find = (t?: string) => (t ? document.querySelector(`[data-tour="${t}"]`) : null);

export function Tour({ onClose }: { onClose: () => void }) {
  // Skip steps whose menu item this person doesn't have (Usage & billing is for managers only).
  const [steps] = useState(() => STEPS.filter((s) => !s.target || find(s.target)));
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const step = steps[i];
  const last = i === steps.length - 1;

  const measure = useCallback(() => {
    const el = find(step.target);
    if (visible(el)) { el.scrollIntoView({ block: "nearest" }); setBox(el.getBoundingClientRect()); }
    else setBox(null);
  }, [step]);
  // Menu items sit in groups that open and close: open the one holding this step's item, then light it.
  useLayoutEffect(() => {
    if (step.target) window.dispatchEvent(new CustomEvent(NAV_REVEAL, { detail: step.target }));
    measure();
    const f = requestAnimationFrame(() => requestAnimationFrame(measure));
    return () => cancelAnimationFrame(f);
  }, [measure, step]);
  useEffect(() => {
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [measure]);
  useEffect(() => { card.current?.focus(); }, [i]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, steps.length - 1));
      else if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, steps.length]);

  // Beside the lit item (the menu is on the left), or in the middle when nothing is lit.
  const pos: React.CSSProperties = box
    ? { left: Math.min(box.right + 18, window.innerWidth - 376), top: Math.max(16, Math.min(box.top - 12, window.innerHeight - 260)) }
    : { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {box ? <div className="tour-light" style={{ left: box.left - 4, top: box.top - 4, width: box.width + 8, height: box.height + 8 }} /> : <div className="tour-scrim" />}
      <div ref={card} tabIndex={-1} className="tour-card card stack" style={pos}>
        <div className="row between"><span className="label">Step {i + 1} of {steps.length}</span><button type="button" className="btn sm" onClick={onClose}>Skip tour</button></div>
        <h2 id="tour-title">{step.title}</h2>
        <p className="muted">{step.body}{step.target && !box ? " You'll find it under Menu at the top." : ""}</p>
        <div className="tour-dots" aria-hidden="true">{steps.map((_, n) => <span key={n} className={n === i ? "on" : ""} />)}</div>
        <div className="row between">
          <button type="button" className="btn sm" onClick={() => setI(i - 1)} disabled={i === 0}>Back</button>
          <button type="button" className="btn sm primary" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? "Let's go" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
