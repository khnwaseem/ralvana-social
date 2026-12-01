// The public blog at /blog. Articles live in the shared Ralvana WordPress (blog.ralvana.com, the
// same setup as eSkillsfy's sites): articles are published there in WordPress, and each product site shows only its own category. This site shows "social"
// (and any category under it). blog.ralvana.com itself is kept out of search engines, so every
// article has one public address: social.ralvana.com/blog/<slug>.
// Read on the server only (WORDPRESS_API_URL), built again every few minutes (ISR).
import { cleanWpHtml } from "./wpHtml";

const API = (process.env.WORDPRESS_API_URL || "https://blog.ralvana.com/wp-json/wp/v2").replace(/\/$/, "");
export const BLOG_CATEGORY = "social";
/** How often blog pages read WordPress again, in seconds. */
export const BLOG_REVALIDATE = 300;
export const PER_PAGE = 12;

export type BlogSummary = { slug: string; title: string; excerpt: string; publishedAt: string; updatedAt: string };
export type BlogPost = BlogSummary & { html: string; tags: string[]; readMinutes: number; faq: { q: string; a: string }[]; toc: { id: string; text: string }[] };

type WpPost = { slug: string; date_gmt: string; modified_gmt: string; title: { rendered: string }; excerpt: { rendered: string }; categories: number[]; tags?: number[]; content?: { rendered: string } };
const FIELDS = "slug,date_gmt,modified_gmt,title,excerpt,categories";

const decode = (s: string) => s
  .replace(/&#8217;|&rsquo;|&#039;|&#39;/g, "'").replace(/&#8216;|&lsquo;/g, "'")
  .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;|&quot;/g, '"')
  .replace(/&#8211;|&ndash;/g, "–").replace(/&#8212;|&mdash;/g, "—").replace(/&#8230;|&hellip;/g, "…")
  .replace(/&#038;|&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
export const strip = (html: string) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\[…\]|\[\.\.\.\]/g, "").replace(/\s+/g, " ").trim();
const slugify = (s: string) => strip(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

// A plain User-Agent: some hosting firewalls turn away requests that only say "node".
const HEADERS = { Accept: "application/json", "User-Agent": "RalvanaSocial/1.0 (+https://social.ralvana.com/blog)" };

async function wp<T>(path: string, fresh = false): Promise<{ data: T; totalPages: number } | null> {
  try {
    // blog.ralvana.com sits behind Hostinger's CDN, which keeps old REST answers (a new article
    // stayed missing for hours). A key that changes with each refresh window gets a fresh answer.
    const url = `${API}${path}${path.includes("?") ? "&" : "?"}_fresh=${fresh ? Date.now() : Math.floor(Date.now() / (BLOG_REVALIDATE * 1000))}`;
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15_000),
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: BLOG_REVALIDATE, tags: ["wordpress"] } }),
    });
    if (!res.ok) {
      console.error(JSON.stringify({ severity: "WARNING", msg: "blog: WordPress answered an error", detail: `${res.status} ${path}` }));
      return null;
    }
    const text = await res.text();
    try {
      return { data: JSON.parse(text) as T, totalPages: Number(res.headers.get("x-wp-totalpages") ?? 1) || 1 };
    } catch {
      console.error(JSON.stringify({ severity: "WARNING", msg: "blog: WordPress answered something that isn't JSON", detail: `${path} ${text.slice(0, 200)}` }));
      return null;
    }
  } catch (e) {
    console.error(JSON.stringify({ severity: "WARNING", msg: "blog: WordPress could not be reached", detail: `${path} ${String((e as Error)?.message ?? e)}` }));
    return null;
  }
}

type Cat = { id: number; slug: string; parent: number };
const CATS = "/categories?per_page=100&_fields=id,slug,parent";

/** Ids of the "social" category and every category under it. Null when WordPress can't be read. */
async function categoryIds(): Promise<number[] | null> {
  let cats = (await wp<Cat[]>(CATS))?.data;
  // A saved answer from before the category existed (or a failed read): ask WordPress again, uncached.
  if (!Array.isArray(cats) || !cats.some((c) => c.slug === BLOG_CATEGORY)) cats = (await wp<Cat[]>(CATS, true))?.data;
  if (!Array.isArray(cats)) return null;
  const root = cats.find((c) => c.slug === BLOG_CATEGORY);
  if (!root) return [];
  const ids = new Set([root.id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const c of cats) if (ids.has(c.parent) && !ids.has(c.id)) { ids.add(c.id); grew = true; }
  }
  return [...ids];
}

const toSummary = (p: WpPost): BlogSummary => ({ slug: p.slug, title: strip(p.title.rendered), excerpt: strip(p.excerpt.rendered), publishedAt: `${p.date_gmt}Z`, updatedAt: `${p.modified_gmt}Z` });

/** One page of articles, newest first. Null when WordPress can't be reached. */
export async function listPosts(page = 1): Promise<{ posts: BlogSummary[]; page: number; pages: number } | null> {
  const ids = await categoryIds();
  if (!ids) return null;
  if (!ids.length) return { posts: [], page: 1, pages: 1 };
  const n = Math.max(1, Math.min(500, Math.floor(page) || 1));
  const r = await wp<WpPost[]>(`/posts?per_page=${PER_PAGE}&page=${n}&categories=${ids.join(",")}&_fields=${FIELDS}`);
  if (!r) return n > 1 ? { posts: [], page: n, pages: n - 1 } : null;
  return { posts: r.data.map(toSummary), page: n, pages: r.totalPages };
}

/** Every article, small (sitemap, RSS, llms.txt). */
export async function postIndex(): Promise<(BlogSummary & { description: string })[]> {
  const ids = await categoryIds();
  if (!ids?.length) return [];
  const out: (BlogSummary & { description: string })[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await wp<WpPost[]>(`/posts?per_page=100&page=${page}&categories=${ids.join(",")}&_fields=${FIELDS}`);
    if (!r?.data.length) break;
    out.push(...r.data.map((p) => { const s = toSummary(p); return { ...s, description: s.excerpt }; }));
    if (page >= r.totalPages) break;
  }
  return out;
}

/** Gives every h2/h3 an id (table of contents) and reads the FAQ ("Questions people ask": h3 + answer). */
function shape(html: string) {
  const seen = new Set<string>();
  const toc: { id: string; text: string }[] = [];
  const out = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/g, (m, level: string, attrs: string, inner: string) => {
    let id = /\sid="([^"]+)"/.exec(attrs)?.[1] ?? "";
    if (!id) { id = slugify(inner) || "section"; while (seen.has(id)) id += "-2"; attrs = `${attrs} id="${id}"`; }
    seen.add(id);
    if (level === "2") toc.push({ id, text: strip(inner) });
    return `<h${level}${attrs}>${inner}</h${level}>`;
  });
  const faq: { q: string; a: string }[] = [];
  const at = out.search(/<h2[^>]*>\s*(Questions people ask|FAQs?|Frequently asked questions)\s*<\/h2>/i);
  if (at >= 0) {
    const tail = out.slice(at).replace(/^<h2[\s\S]*?<\/h2>/, "");
    const end = tail.search(/<h2[\s>]/);
    for (const m of (end >= 0 ? tail.slice(0, end) : tail).matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>\s*([\s\S]*?)(?=<h3[\s>]|$)/g)) {
      const q = strip(m[1]), a = strip(m[2]);
      if (q && a) faq.push({ q, a });
    }
  }
  return { html: out, toc, faq };
}

/** One article of this site's category, or null. */
export async function getPost(slug: string): Promise<{ post: BlogPost; related: BlogSummary[] } | null> {
  if (!/^[a-z0-9%-]{1,200}$/i.test(slug)) return null;
  const [r, ids] = await Promise.all([wp<WpPost[]>(`/posts?slug=${encodeURIComponent(slug)}&_fields=${FIELDS},tags,content`), categoryIds()]);
  const p = r?.data[0];
  if (!p?.content || !ids || !p.categories.some((c) => ids.includes(c))) return null;
  const tagNames = p.tags?.length ? ((await wp<{ name: string }[]>(`/tags?include=${p.tags.join(",")}&_fields=name`))?.data ?? []).map((t) => decode(t.name)) : [];
  const { html, toc, faq } = shape(cleanWpHtml(p.content.rendered));
  const words = strip(html).split(" ").length;
  const latest = (await listPosts(1))?.posts ?? [];
  return {
    post: { ...toSummary(p), html, toc, faq, tags: tagNames, readMinutes: Math.max(1, Math.round(words / 220)) },
    related: latest.filter((x) => x.slug !== p.slug).slice(0, 3),
  };
}

/** "1 December 2026", in India time. */
export const postDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
