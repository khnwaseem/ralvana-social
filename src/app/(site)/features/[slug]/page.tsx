import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FEATURE_PAGES, liveFeatures } from "@/lib/content";
import { getPricing, priceFacts } from "@/lib/pricing-live";
import { pageMeta } from "@/lib/seo";
import { Cta, PageHero } from "@/components/SitePage";
import { FeatureClip } from "@/components/FeatureClip";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
// AI pages and points come and go with what is switched on in admin, read with the prices.
export const revalidate = 600;
const live = async (slug: string) => liveFeatures(priceFacts(await getPricing())).find((f) => f.slug === slug);
export function generateStaticParams() { return FEATURE_PAGES.map((f) => ({ slug: f.slug })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = await live((await params).slug);
  return f ? pageMeta({ title: f.name, description: f.description, path: `/features/${f.slug}` }) : {};
}

export default async function FeaturePage({ params }: Props) {
  const { slug } = await params;
  const all = liveFeatures(priceFacts(await getPricing()));
  const f = all.find((x) => x.slug === slug);
  if (!f) notFound();
  const others = all.filter((x) => x.slug !== f.slug);
  const shown = f.points.filter(([t]) => f.clips?.[t]);
  const rest = f.points.filter(([t]) => !f.clips?.[t]);
  return (
    <>
      <PageHero crumbs={[{ name: "Features", path: "/features" }, { name: f.name, path: `/features/${f.slug}` }]} kicker={f.kicker} title={f.title} accent={f.titleAccent} lead={f.lead}>
        <div className="row"><Link className="btn lg primary" href="/how-it-works">How it works →</Link><Link className="btn lg" href="/features">All features</Link></div>
      </PageHero>
      <section className="wrap sec" style={{ paddingTop: 16 }}>
        <div className="sec-h"><h2>{f.name}</h2></div>
        {shown.length > 0 && (
          <div className="clip-cards" style={{ marginBottom: rest.length ? 28 : 0 }}>
            {shown.map(([t, b]) => <article key={t}><FeatureClip {...f.clips![t]} /><div><h3>{t}</h3><p className="muted">{b}</p></div></article>)}
          </div>
        )}
        {rest.length > 0 && <div className="cells">{rest.map(([t, b]) => <div key={t}><h3>{t}</h3><p className="muted">{b}</p></div>)}</div>}
      </section>
      <section className="wrap sec">
        <div className="sec-h"><h2>More features</h2></div>
        <ul className="links">
          {others.map((o) => <li key={o.slug}><Link href={`/features/${o.slug}`}><span className="kicker" style={{ fontSize: 12 }}>{o.kicker}</span><h3>{o.name}</h3><span className="more">Learn more →</span></Link></li>)}
        </ul>
      </section>
      <Cta />
    </>
  );
}
