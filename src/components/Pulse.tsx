"use client";
// Counts one page view per page with Ralvana's own visit statistics (ralvana-backend POST /pulse):
// the page, the referrer and the title, nothing else. No cookies of its own, no third-party
// analytics in this counter (Google Tag Manager is separate: GoogleTagManager.tsx). Browsers that send
// Do Not Track or Global Privacy Control are not counted.
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { API_BASE } from "@/lib/api";

export function Pulse() {
  const path = usePathname();
  const last = useRef("");
  useEffect(() => {
    if (!path || last.current === path) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
    if (nav.globalPrivacyControl || nav.doNotTrack === "1" || nav.msDoNotTrack === "1") return;
    // The first page keeps the outside referrer (google.com...); later pages in the app have none.
    const ref = last.current ? "" : document.referrer;
    last.current = path;
    // A moment later, so the title is the new page's after a client-side navigation.
    setTimeout(() => send(JSON.stringify({ p: path, r: ref, t: document.title.slice(0, 120) })), 300);
  }, [path]);
  return null;
}

function send(body: string) {
  try {
    // text/plain needs no CORS preflight; sendBeacon still goes out when the page is closing.
    if (!navigator.sendBeacon?.(`${API_BASE}/pulse`, new Blob([body], { type: "text/plain" }))) {
      fetch(`${API_BASE}/pulse`, { method: "POST", body, credentials: "include", keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => {});
    }
  } catch { /* a lost visit never breaks a page */ }
}
