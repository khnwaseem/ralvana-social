"use client";
// A success or error message shown right next to the form or button that caused it. When a new
// message appears it scrolls into view and its card flashes briefly, so it's clear where it came from.
import { useEffect, useRef } from "react";

export type Msg = { ok: boolean; text: string } | null;

export function InlineMsg({ msg, children }: { msg: Msg; children?: React.ReactNode }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!msg || !el) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    const card = el.closest(".card") as HTMLElement | null;
    if (!card) return;
    card.classList.remove("flash");
    void card.offsetWidth; // restart the animation
    card.classList.add("flash");
    const t = window.setTimeout(() => card.classList.remove("flash"), 1800);
    return () => window.clearTimeout(t);
  }, [msg]);
  if (!msg) return null;
  return (
    <p ref={ref} className={`notice inline-msg ${msg.ok ? "ok" : "bad"}`} role={msg.ok ? "status" : "alert"}>
      <b aria-hidden="true">{msg.ok ? "✓" : "!"}</b> <span>{msg.text}</span>{children}
    </p>
  );
}
