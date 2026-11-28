import type { PlatformId } from "@/components/PlatformLogo";
export const SITE_NAME = "Ralvana Social";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://social.ralvana.com";
export const COMPANY_URL = "https://ralvana.com";
export const SITE_DESCRIPTION = "Plan your content on one calendar, write it once, and Ralvana Social publishes it to Instagram, Facebook, LinkedIn, YouTube, Pinterest, right on time.";
// Networks we publish to through each network's official API and sign-in.
// Keep this in step with what the dashboard can really connect.
export type Platform = { id: PlatformId; name: string; status: "live" | "soon"; what: string; note?: string };
export const PLATFORMS: Platform[] = [
  { id: "facebook", name: "Facebook", status: "live", what: "Pages: text and image posts." },
  { id: "instagram", name: "Instagram", status: "live", what: "Business and creator accounts: image posts." },
  { id: "linkedin", name: "LinkedIn", status: "live", what: "Personal profiles: text and image posts.", note: "Company Pages coming soon" },
  { id: "youtube", name: "YouTube", status: "live", what: "Channels: videos and Shorts, with title and privacy." },
  { id: "pinterest", name: "Pinterest", status: "live", what: "Boards: image and video Pins with a link." },
  { id: "bluesky", name: "Bluesky", status: "soon", what: "Being built now." },
  { id: "x", name: "X", status: "soon", what: "Being built now." },
];
export const LIVE_PLATFORMS = PLATFORMS.filter((p) => p.status === "live");
export const NETWORKS = LIVE_PLATFORMS.map((p) => p.name);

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
