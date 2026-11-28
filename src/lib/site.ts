export const SITE_NAME = "Ralvana Social";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://social.ralvana.com";
export const COMPANY_URL = "https://ralvana.com";
export const SITE_DESCRIPTION = "Plan your content on one calendar, write it once, and Ralvana Social publishes it to Instagram, Facebook, LinkedIn, YouTube, Threads and more, right on time.";
// Networks we publish to through each network's official API and sign-in.
export const NETWORKS = ["Instagram", "Facebook", "LinkedIn", "X", "YouTube", "TikTok", "Pinterest", "Threads"];

// Sign-in and sign-up live on ralvana.com for every Ralvana product. They send people back to
// `next` afterwards, and the session cookie on .ralvana.com signs them in here too.
export const ACCOUNT_URL = (process.env.NEXT_PUBLIC_ACCOUNT_URL ?? COMPANY_URL).replace(/\/$/, "");
/** ralvana.com/login or /signup, returning to `path` on this site. Extra params (type, currency) pass through. */
export function accountUrl(page: "login" | "signup", path = "/dashboard", extra: Record<string, string> = {}) {
  const here = typeof window !== "undefined" ? window.location.origin : SITE_URL;
  const q = new URLSearchParams({ ...extra, next: `${here}${path.startsWith("/") ? path : "/dashboard"}`, product: "social" });
  return `${ACCOUNT_URL}/${page}?${q}`;
}
