// Google Tag Manager on every page of this site. Every Ralvana site (ralvana.com, social.ralvana.com
// and every future product subdomain) has this same file, rendered in the root layout: never on the
// admin panel. The container ID is set in Admin → Integrations → Google Tag Manager and read from
// GET /api/v1/site/tags (ralvana-backend DEPLOY.md, "Google Tag Manager on every Ralvana site").
import { API_BASE } from "@/lib/api";

/** Used when the API can't be reached, so a site never goes out without its tags. */
export const DEFAULT_GTM_ID = "GTM-K4QBCB8K";
const VALID = /^GTM-[A-Z0-9]{4,12}$/;

/** The container to load, or null when it is switched off in the admin panel. Read again every 10 minutes. */
export async function getGtmId(): Promise<string | null> {
  try {
    const r = await fetch(`${API_BASE}/site/tags`, { next: { revalidate: 600 } });
    if (r.ok) {
      const { gtmId } = (await r.json()) as { gtmId?: string | null };
      return typeof gtmId === "string" && VALID.test(gtmId) ? gtmId : null;
    }
  } catch { /* API down: use the default below */ }
  return DEFAULT_GTM_ID;
}

/** Goes in <head>. */
export function GoogleTagManager({ id }: { id: string | null }) {
  if (!id) return null;
  return (
    <>
      <script async src={`https://www.googletagmanager.com/gtm.js?id=${id}`} />
      <script dangerouslySetInnerHTML={{ __html: "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());" }} />
    </>
  );
}

/** Goes first thing in <body>, for browsers without JavaScript. */
export function GoogleTagManagerNoScript({ id }: { id: string | null }) {
  if (!id) return null;
  return (
    <noscript>
      <iframe src={`https://www.googletagmanager.com/ns.html?id=${id}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} title="Google Tag Manager" />
    </noscript>
  );
}
