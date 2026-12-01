import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPost, postDate } from "@/lib/blog";
import { faqLd, JsonLd, ORG_ID, pageMeta } from "@/lib/seo";
import { accountUrl, SITE_URL } from "@/lib/site";
import { Cta, PageHero } from "@/components/SitePage";
import { headingsOf, Markdown } from "@/components/Markdown";

type Props = { params: Promise<{ slug: string }> };

// Articles appear as they are published (any slug is tried), and are read again every few minutes.
export const revalidate = 300;
export const dynamicParams = true;
export function generateStaticParams() { return []; }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await getPost((await params).slug);
  if (!d) return {};
  const p = d.post;
  const m = pageMeta({ title: p.title, description: p.description, path: `/blog/${p.slug}` });
  return { ...m, openGraph: { ...m.openGraph, type: "article", publishedTime: p.publishedAt, modifiedTime: p.updatedAt, tags: p.tags } };
}

export default async function Article({ params }: Props) {
  const d = await getPost((await params).slug);
  if (!d) notFound();
  const { post: p, related, newer, older } = d;
  const toc = headingsOf(p.body).filter((h) => h.level === 2);
  const url = `${SITE_URL}/blog/${p.slug}`;
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: p.description, url, mainEntityOfPage: url,
        datePublished: p.publishedAt, dateModified: p.updatedAt, keywords: p.tags.join(", "), image: `${SITE_URL}/opengraph-image`,
        author: { "@type": "Organization", "@id": ORG_ID, name: "Ralvana" }, publisher: { "@id": ORG_ID }, inLanguage: "en",
      }} />
      {p.faq.length > 0 && <JsonLd data={faqLd(p.faq)} />}
      <PageHero crumbs={[{ name: "Blog", path: "/blog" }, { name: p.title, path: `/blog/${p.slug}` }]} kicker={`${postDate(p.publishedAt)} · ${p.readMinutes} min read`} title={p.title} lead={p.excerpt}>
        {p.tags.length > 0 && <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{p.tags.map((t) => <Link key={t} className="badge blue" href={`/blog?tag=${encodeURIComponent(t)}`}>{t}</Link>)}</div>}
      </PageHero>
      <section className="wrap article">
        <article>
          <Markdown source={p.body} />
          {p.faq.length > 0 && (
            <section className="stack" style={{ gap: 12, marginTop: 40 }}>
              <h2 className="faq-title">Questions people ask</h2>
              <div className="faq">{p.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
            </section>
          )}
          <nav className="row pager" aria-label="More articles">
            {newer ? <Link className="btn" href={`/blog/${newer.slug}`}>← Newer</Link> : <span />}
            <Link className="link" href="/blog">All articles</Link>
            {older ? <Link className="btn" href={`/blog/${older.slug}`}>Older →</Link> : <span />}
          </nav>
        </article>
        <aside className="article-side">
          {toc.length > 2 && (
            <nav className="card flat" aria-label="In this article">
              <span className="label">In this article</span>
              <ol>{toc.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}</ol>
            </nav>
          )}
          <div className="card">
            <h2>Plan it, then let it post</h2>
            <p className="muted">Put next month&apos;s posts on one calendar. Ralvana Social publishes each one on time, to every network.</p>
            <a className="btn primary" href={accountUrl("signup")}>Start free →</a>
          </div>
        </aside>
      </section>
      {related.length > 0 && (
        <section className="wrap sec">
          <div className="sec-h"><h2>Keep reading</h2></div>
          <ul className="links blog-list">
            {related.map((r) => <li key={r.slug}><Link href={`/blog/${r.slug}`}><span className="kicker" style={{ fontSize: 12 }}>{r.readMinutes} min read</span><h3>{r.title}</h3><p>{r.excerpt}</p><span className="more">Read →</span></Link></li>)}
          </ul>
        </section>
      )}
      <Cta />
    </>
  );
}
