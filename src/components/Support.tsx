"use client";
// "Need help?": the support email (set in the admin panel, Integrations → Support contact) and a
// link to the Contact us page, where customers chat with the Ralvana team (components/SupportChat.tsx).
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export type SupportContact = { email: string };
const FALLBACK: SupportContact = { email: "support@ralvana.com" };
let cached: Promise<SupportContact> | null = null;

export function useSupport(): SupportContact {
  const [c, setC] = useState<SupportContact>(FALLBACK);
  useEffect(() => {
    let live = true;
    cached ??= api<SupportContact>("/support").then((r) => (r?.email ? r : FALLBACK)).catch(() => { cached = null; return FALLBACK; });
    cached.then((r) => { if (live) setC(r); });
    return () => { live = false; };
  }, []);
  return c;
}

export const mailto = (email: string, workspace?: string) =>
  `mailto:${email}?subject=${encodeURIComponent(`Help with Ralvana Social${workspace ? ` (${workspace})` : ""}`)}`;

export const MailIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" /><path d="m3 6 9 7 9-7" /></svg>
);
export const ChatIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
);

/** The card on Home. */
export function SupportCard({ workspace }: { workspace?: string }) {
  const c = useSupport();
  return (
    <section className="card support-card" aria-labelledby="support-h">
      <div className="stack" style={{ gap: 6, flex: "1 1 280px" }}>
        <span className="kicker">Support</span>
        <h2 id="support-h">Need help?</h2>
        <p className="muted" style={{ fontSize: 14.5 }}>
          Stuck on a post, a connection or your wallet? Send us a message and a person on the Ralvana team will answer here and by email.
        </p>
      </div>
      <div className="support-actions">
        <Link className="btn primary" href="/dashboard/support"><ChatIcon /> Contact us</Link>
        <a className="btn" href={mailto(c.email, workspace)}><MailIcon /> {c.email}</a>
      </div>
    </section>
  );
}
