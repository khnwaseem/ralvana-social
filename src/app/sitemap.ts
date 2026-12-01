import type { MetadataRoute } from "next";
import { BLOG_LIVE, BLOG_PATH, PLATFORMS, SITE_URL } from "@/lib/site";
import { liveFeatures } from "@/lib/content";
import { getPricing, priceFacts } from "@/lib/pricing-live";
import { postIndex } from "@/lib/blog";

// Public pages only. /dashboard is the signed-in app and stays out (see robots.ts).
// Every published blog article (/blog/<slug>) is listed too, read from the API; rebuilt every 5 minutes.
export const revalidate = 300;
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
  const posts = BLOG_LIVE ? await postIndex() : [];
  return [
    ...pages(features).map((p) => ({ url: `${SITE_URL}${p.path === "/" ? "" : p.path}`, lastModified: p.path === BLOG_PATH && posts[0] ? new Date(posts[0].publishedAt) : lastModified, changeFrequency: p.changeFrequency, priority: p.priority })),
    ...posts.map((p) => ({ url: `${SITE_URL}${BLOG_PATH}/${p.slug}`, lastModified: new Date(p.updatedAt), changeFrequency: "monthly" as Freq, priority: 0.6 })),
  ];
}
