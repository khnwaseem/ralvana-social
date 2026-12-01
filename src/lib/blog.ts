// The public blog at /blog. Articles are written and published by the Ralvana API twice a day
// (morning and evening, India time) and managed on the admin Blog page; this site only reads them
// (GET /blog/...), on the server, and builds the pages again every few minutes (ISR).
import { API_BASE } from "./api";

/** How often blog pages read the API again, in seconds. */
export const BLOG_REVALIDATE = 300;

export type BlogSummary = { slug: string; title: string; description: string; excerpt: string; tags: string[]; publishedAt: string; updatedAt: string; readMinutes: number };
export type BlogPost = BlogSummary & { body: string; faq: { q: string; a: string }[] };
export type BlogPage = { posts: BlogSummary[]; page: number; pages: number; total: number };

async function get<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(`${API_BASE}/blog${path}`, { next: { revalidate: BLOG_REVALIDATE } });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export const listPosts = (page = 1, tag = "") => get<BlogPage>(`/posts?page=${page}&perPage=12${tag ? `&tag=${encodeURIComponent(tag)}` : ""}`);
export const getPost = (slug: string) => get<{ post: BlogPost; related: BlogSummary[]; newer: BlogSummary | null; older: BlogSummary | null }>(`/posts/${encodeURIComponent(slug)}`);
export const postIndex = async () => (await get<{ posts: { slug: string; title: string; description: string; publishedAt: string; updatedAt: string }[] }>("/index"))?.posts ?? [];

/** "1 December 2026", in India time. */
export const postDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
