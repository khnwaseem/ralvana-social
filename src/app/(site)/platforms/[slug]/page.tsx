import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { faqLd, JsonLd, pageMeta, webPageLd } from "@/lib/seo";
import { getPricing, priceFacts, pricingSummary } from "@/lib/pricing-live";
import { platformById, PLATFORMS } from "@/lib/site";
import { PlatformLogo } from "@/components/PlatformLogo";
import { PlatformLivePrice } from "@/components/PlatformLivePrice";
import { Cta, PageHero } from "@/components/SitePage";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
// The cost answer comes from the live price book; read again every 10 minutes.
export const revalidate = 600;
export function generateStaticParams() { return PLATFORMS.map((p) => ({ slug: p.id })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = platformById((await params).slug);
  if (!p) return {};
  return pageMeta({ title: `${p.name} scheduler`, description: `Schedule and auto-publish ${p.name} posts with Ralvana Social. ${p.what} One calendar for all your networks.`, path: `/platforms/${p.id}` });
}

export default async function PlatformPage({ params }: Props) {
  const p = platformById((await params).slug);
  if (!p) notFound();
  const others = PLATFORMS.filter((x) => x.id !== p.id && x.status === "live");
  const facts = priceFacts(await getPricing());
  const live = p.status === "live";
  // Short answers for search and AI assistants, built from the platform facts and live prices.
  const qa = [
    { q: `Can Ralvana Social post to ${p.name} automatically?`, a: live ? `Yes. Schedule a post and Ralvana Social publishes it to ${p.name} at that time through ${p.name}'s official API, so you don't need to be online.${p.limited ? ` ${p.limited}` : ""}` : `Not yet. ${p.name} support is coming soon; you can already plan posts for the other networks on the same calendar.` },
    { q: `Which ${p.name} accounts can I connect?`, a: `${p.accounts}. ${p.connect}` },
    { q: `What can I post to ${p.name}?`, a: `${p.formats.join(", ")}. Up to ${p.limit.toLocaleString("en-US")} characters, counted as ${p.name} counts them.` },
    { q: `How much does posting to ${p.name} cost?`, a: pricingSummary(facts) + (p.id === "x" ? " X charges for every post made through its API, so X posts have their own price, shown before you post." : "") },
  ];
  const desc = `Schedule and auto-publish ${p.name} posts with Ralvana Social. ${p.what}`;
  return (
    <>
      <JsonLd data={[webPageLd(`${p.name} scheduler · Ralvana Social`, `/platforms/${p.id}`, desc), faqLd(qa)]} />
      <PageHero crumbs={[{ name: "Platforms", path: "/platforms" }, { name: p.name, path: `/platforms/${p.id}` }]} kicker={`${p.name} scheduler`} title="Schedule" accent={p.name} after="posts"
        lead={`Plan your ${p.name} posts on the same calendar as your other networks, and Ralvana Social publishes them on time through ${p.name}'s official API.`}>
        <div className="row" style={{ gap: 14 }}><PlatformLogo id={p.id} size={56} />{p.status !== "live" ? <span className="badge amber">Coming soon</span> : p.limited ? <span className="badge amber" title={p.limited}>Limited</span> : <span className="badge teal"><span className="dot" />Live</span>}</div>
      </PageHero>
      <section className="wrap sec" style={{ paddingTop: 16 }}>
        <div className="row" style={{ alignItems: "stretch", gap: 20 }}>
          <div className="card stack" style={{ flex: "2 1 420px", gap: 14 }}>
            <h2>What you can post</h2>
            <ul className="facts">{p.formats.map((f) => <li key={f}>{f}</li>)}<li>Up to {p.limit.toLocaleString("en-US")} characters, counted as {p.name} counts them</li></ul>
            <h2 style={{ marginTop: 8 }}>Accounts</h2><p className="muted" style={{ margin: 0 }}>{p.accounts}.</p>
            <h2 style={{ marginTop: 8 }}>Connecting</h2><p className="muted" style={{ margin: 0 }}>{p.connect}</p>
            {p.limited && <p className="notice" style={{ margin: 0 }}><b>Limited for now.</b> {p.limited}</p>}
            {p.extra && <p className="notice" style={{ margin: 0 }}>{p.extra}</p>}
          </div>
          <div className="card stack" style={{ flex: "1 1 300px", gap: 14 }}>
            <h2>What it costs</h2>
            <PlatformLivePrice network={p.id} name={p.name} />
          </div>
        </div>
      </section>
      <section className="wrap sec">
        <div className="sec-h"><h2>{p.name} scheduling: common questions</h2></div>
        <div className="faq">{qa.map((x, i) => <details key={x.q} open={i === 0}><summary>{x.q}</summary><p>{x.a}</p></details>)}</div>
      </section>
      <section className="wrap sec">
        <div className="sec-h"><h2>Works with</h2><p>Post the same message to {p.name} and any of these at once, adjusted for each.</p></div>
        <ul className="links">
          {others.map((o) => <li key={o.id}><Link href={`/platforms/${o.id}`}><PlatformLogo id={o.id} size={36} /><h3>{o.name}</h3><p>{o.what}</p><span className="more">{o.name} scheduling →</span></Link></li>)}
        </ul>
      </section>
      <Cta title={`Start posting to ${p.name}`} />
    </>
  );
}
