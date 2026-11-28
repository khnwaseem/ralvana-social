export const SITE_NAME = "Ralvana Social";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://social.ralvana.com";
export const COMPANY_URL = "https://ralvana.com";
export const SITE_DESCRIPTION = "Plan your content on one calendar, write it once, and Ralvana Social publishes it to Instagram, Facebook, LinkedIn, YouTube and Pinterest, right on time.";
// Networks we publish to through each network's official API and sign-in.
export const NETWORKS = ["Instagram", "Facebook", "LinkedIn", "YouTube", "Pinterest"];
// Being built; shown as "coming soon", never as available.
export const COMING_SOON = ["Bluesky", "X", "TikTok"];

// Sign-in and sign-up live on ralvana.com for every Ralvana product. They send people back to
// `next` afterwards, and the session cookie on .ralvana.com signs them in here too.
export const ACCOUNT_URL = (process.env.NEXT_PUBLIC_ACCOUNT_URL ?? COMPANY_URL).replace(/\/$/, "");
/** ralvana.com/login or /signup, returning to `path` on this site. Extra params (type, currency) pass through. */
export function accountUrl(page: "login" | "signup", path = "/dashboard", extra: Record<string, string> = {}) {
  const q = new URLSearchParams({ ...extra, next: `${SITE_URL}${path.startsWith("/") ? path : "/dashboard"}`, product: "social" });
  return `${ACCOUNT_URL}/${page}?${q}`;
}

// The public blog (posts come from a private, headless WordPress; never link to blog.ralvana.com).
// Flip BLOG_LIVE to true when /blog ships: it adds the blog to the header, footer, sitemap and llms.txt.
export const BLOG_PATH = "/blog";
export const BLOG_LIVE = false;
export const SUPPORT_EMAIL = "support@ralvana.com";
