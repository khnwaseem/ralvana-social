import type { Metadata } from "next";
import Link from "next/link";
import { listPosts, postDate } from "@/lib/blog";
import { JsonLd, pageMeta } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { Cta, PageHero } from "@/components/SitePage";

// New articles go up twice a day (from blog.ralvana.com); the list is built again every few minutes.
export const revalidate = 300;
type Props = { searchParams: Promise<{ page?: string }> };

const DESCRIPTION = "Practical guides on social media planning and scheduling: content calendars, best times to post, ideas, analytics, and running social media for clients.";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const n = Number.parseInt((await searchParams).page ?? "1", 10) || 1;
  return pageMeta({ title: n > 1 ? `Blog, page ${n}` : "Blog", description: DESCRIPTION, path: `/blog${n > 1 ? `?page=${n}` : ""}` });
}

export default async function Blog({ searchParams }: Props) {
  const data = await listPosts(Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  const posts = data?.posts ?? [];
  const href = (p: number) => (p > 1 ? `/blog?page=${p}` : "/blog");
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Blog", name: `${SITE_NAME} blog`, url: `${SITE_URL}/blog`, description: DESCRIPTION, blogPost: posts.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${SITE_URL}/blog/${p.slug}`, datePublished: p.publishedAt })) }} />
      <PageHero crumbs={[{ name: "Blog", path: "/blog" }]} kicker="Blog" title="Plan better," accent="post smarter"
        lead="Practical guides on planning, scheduling and growing on social media. New articles every morning and evening." />
      <section className="wrap sec" style={{ paddingTop: 16 }}>
        {posts.length === 0 ? (
          <p className="muted">{data ? "The first articles are on their way. Check back soon." : "Articles couldn't be loaded just now. Please try again in a minute."}</p>
        ) : (
          <ul className="links blog-list">
            {posts.map((p) => (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`}>
                  <span className="kicker" style={{ fontSize: 12 }}>{postDate(p.publishedAt)}</span>
                  <h3>{p.title}</h3>
                  <p>{p.excerpt}</p>
                  <span className="more">Read →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {data && data.pages > 1 && (
          <nav className="row pager" aria-label="Pages">
            {data.page > 1 ? <Link className="btn" href={href(data.page - 1)} rel="prev">← Newer</Link> : <span />}
            <span className="label">Page {data.page} of {data.pages}</span>
            {data.page < data.pages ? <Link className="btn" href={href(data.page + 1)} rel="next">Older →</Link> : <span />}
          </nav>
        )}
      </section>
      <Cta />
    </>
  );
}
