"use client";
// "Need help?": the support email and, once a number is set in the admin panel (Integrations →
// Support contact), a WhatsApp chat link (chat only, no call link). Read from GET /api/v1/support once per page load.
// The WhatsApp button stays hidden while no number is set.
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export type SupportContact = { email: string; whatsapp: string; whatsappUrl: string };
const FALLBACK: SupportContact = { email: "support@ralvana.com", whatsapp: "", whatsappUrl: "" };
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

const mailto = (email: string, workspace?: string) =>
  `mailto:${email}?subject=${encodeURIComponent(`Help with Ralvana Social${workspace ? ` (${workspace})` : ""}`)}`;
const waLink = (url: string, workspace?: string) =>
  `${url}?text=${encodeURIComponent(`Hi Ralvana, I need help with Social${workspace ? ` (workspace: ${workspace})` : ""}.`)}`;
// +91 86188 80544 for Indian numbers, +<digits> for the rest.
const pretty = (n: string) => (/^91\d{10}$/.test(n) ? `+91 ${n.slice(2, 7)} ${n.slice(7)}` : `+${n}`);

export const MailIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" /><path d="m3 6 9 7 9-7" /></svg>
);
export const WhatsAppIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.1-1.3A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3a8.2 8.2 0 1 1 6.9 3.8Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3c.2-.6.2-1.1.2-1.3-.1-.1-.3-.2-.5-.3Z" /></svg>
);

/** The full card, for Home and Settings. */
export function SupportCard({ workspace }: { workspace?: string }) {
  const c = useSupport();
  return (
    <section className="card support-card" aria-labelledby="support-h">
      <div className="stack" style={{ gap: 6, flex: "1 1 280px" }}>
        <span className="kicker">Support</span>
        <h2 id="support-h">Need help?</h2>
        <p className="muted" style={{ fontSize: 14.5 }}>
          Stuck on a post, a connection or your wallet? Write to us{c.whatsappUrl ? " or chat with us on WhatsApp" : ""}, and a person on the Ralvana team will get back to you.{c.whatsappUrl && " WhatsApp is for chat only, not calls."}
        </p>
      </div>
      <div className="support-actions">
        <a className="btn" href={mailto(c.email, workspace)}><MailIcon /> {c.email}</a>
        {c.whatsappUrl && <a className="btn wa" href={waLink(c.whatsappUrl, workspace)} target="_blank" rel="noreferrer"><WhatsAppIcon /> WhatsApp chat · {pretty(c.whatsapp)}</a>}
      </div>
    </section>
  );
}

/** The small version at the bottom of the dashboard menu. */
export function SupportLinks({ workspace }: { workspace?: string }) {
  const c = useSupport();
  return (
    <div className="support-side" aria-label="Need help?" role="group">
      <span className="support-side-h">Need help?</span>
      <a href={mailto(c.email, workspace)}><MailIcon /> Email us</a>
      {c.whatsappUrl && <a href={waLink(c.whatsappUrl, workspace)} target="_blank" rel="noreferrer"><WhatsAppIcon /> WhatsApp chat</a>}
    </div>
  );
}
