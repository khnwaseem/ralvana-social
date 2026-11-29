import type { MetadataRoute } from "next";
import { BLOG_LIVE, BLOG_PATH, PLATFORMS, SITE_URL } from "@/lib/site";
import { liveFeatures } from "@/lib/content";
import { getPricing, priceFacts } from "@/lib/pricing-live";

// Public pages only. /dashboard is the signed-in app and stays out (see robots.ts).
// Blog posts at /blog/<slug> are added here by the blog code when it lands.
type Freq = "daily" | "weekly" | "monthly";
const pages = (features: string[]): { path: string; priority: number; changeFrequency: Freq }[] => [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/features", priority: 0.9, changeFrequency: "monthly" },
  ...features.map((slug) => ({ path: `/features/${slug}`, priority: 0.7, changeFrequency: "monthly" as Freq })),
  { path: "/platforms", priority: 0.9, changeFrequency: "monthly" },
  ...PLATFORMS.filter((p) => p.status === "live").map((p) => ({ path: `/platforms/${p.id}`, priority: 0.8, changeFrequency: "monthly" as Freq })),
  { path: "/pricing", priority: 0.9, changeFrequency: "weekly" },
  { path: "/agencies", priority: 0.8, changeFrequency: "monthly" },
  { path: "/how-it-works", priority: 0.7, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.7, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
  ...(BLOG_LIVE ? [{ path: BLOG_PATH, priority: 0.8, changeFrequency: "daily" as Freq }] : []),
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const features = liveFeatures(priceFacts(await getPricing())).map((f) => f.slug);
  return pages(features).map((p) => ({ url: `${SITE_URL}${p.path === "/" ? "" : p.path}`, lastModified, changeFrequency: p.changeFrequency, priority: p.priority }));
}
