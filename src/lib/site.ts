export const SITE_NAME = "Ralvana Social";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://social.ralvana.com";
export const COMPANY_URL = "https://ralvana.com";
export const SITE_DESCRIPTION = "Plan your content on one calendar, write it once, and Ralvana Social publishes it to Instagram, Facebook, LinkedIn, YouTube, Threads and more, right on time.";
// Networks we publish to through each network's official API and sign-in.
export const NETWORKS = ["Instagram", "Facebook", "LinkedIn", "X", "YouTube", "TikTok", "Pinterest", "Threads"];
// Only same-site paths, so ?next= can't send people to another site.
export const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");
