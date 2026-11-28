import type { MetadataRoute } from "next";
import { BLOG_LIVE, BLOG_PATH, SITE_URL } from "@/lib/site";

// Public pages only. /dashboard is the signed-in app and stays out (see robots.ts).
// Blog posts at /blog/<slug> are added here by the blog code when it lands.
const PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/features", priority: 0.9, changeFrequency: "monthly" },
  { path: "/pricing", priority: 0.9, changeFrequency: "monthly" },
  ...(BLOG_LIVE ? [{ path: BLOG_PATH, priority: 0.8, changeFrequency: "daily" as const }] : []),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  return PAGES.map((p) => ({ url: `${SITE_URL}${p.path === "/" ? "" : p.path}`, lastModified, changeFrequency: p.changeFrequency, priority: p.priority }));
}
