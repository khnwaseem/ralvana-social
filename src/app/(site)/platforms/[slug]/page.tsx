import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { platformById, PLATFORMS } from "@/lib/site";
import { PlatformLogo } from "@/components/PlatformLogo";
import { PlatformLivePrice } from "@/components/PlatformLivePrice";
import { Cta, PageHero } from "@/components/SitePage";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() { return PLATFORMS.map((p) => ({ slug: p.id })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = platformById((await params).slug);
  if (!p) return {};
  return pageMeta({ title: `${p.name} scheduler`, description: `Schedule and auto-publish ${p.name} posts with Ralvana Social. ${p.what} Plan ${p.name} with your other networks on one content calendar.`, path: `/platforms/${p.id}` });
}

export default async function PlatformPage({ params }: Props) {
  const p = platformById((await params).slug);
  if (!p) notFound();
  const others = PLATFORMS.filter((x) => x.id !== p.id && x.status === "live");
  return (
    <>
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
        <div className="sec-h"><h2>Works with</h2><p>Post the same message to {p.name} and any of these at once, adjusted for each.</p></div>
        <ul className="links">
          {others.map((o) => <li key={o.id}><Link href={`/platforms/${o.id}`}><PlatformLogo id={o.id} size={36} /><h3>{o.name}</h3><p>{o.what}</p><span className="more">{o.name} scheduling →</span></Link></li>)}
        </ul>
      </section>
      <Cta title={`Start posting to ${p.name}`} />
    </>
  );
}
