import type { Metadata } from "next";
import Link from "next/link";
import { COMING, FEATURE_PAGES } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
import { Platforms } from "@/components/Platforms";
import { Cta, PageHero } from "@/components/SitePage";

export const metadata: Metadata = pageMeta({ title: "Features", description: "Content calendar, one composer for every network, AI captions and best times, auto-publishing, failure alerts with retry, analytics, approvals, client portfolios and a prepaid wallet.", path: "/features" });

export default function Features() {
  return (
    <>
      <PageHero crumbs={[{ name: "Features", path: "/features" }]} kicker="Features" title="Everything to plan," accent="post" after="and grow"
        lead="Ralvana Social brings your calendar, your posts, your team and your results into one place, for one account or a hundred." />
      <section className="wrap sec" style={{ paddingTop: 16 }}>
        <ul className="links">
          {FEATURE_PAGES.map((f, i) => (
            <li key={f.slug}><Link href={`/features/${f.slug}`}>
              <span className="kicker" style={{ fontSize: 12 }}>{String(i + 1).padStart(2, "0")} / {f.kicker}</span>
              <h3>{f.name}</h3><p>{f.lead}</p><span className="more">Learn more →</span>
            </Link></li>
          ))}
        </ul>
      </section>
      <section className="wrap sec">
        <div className="sec-h"><h2>On the way</h2><p>What we are building next. These aren&apos;t in the app yet.</p></div>
        <div className="cells">{COMING.map(([t, b]) => <div key={t}><span className="badge amber" style={{ alignSelf: "flex-start" }}>Coming soon</span><h3>{t}</h3><p className="muted">{b}</p></div>)}</div>
      </section>
      <Platforms link />
      <Cta title="Try it on your own accounts" />
    </>
  );
}
