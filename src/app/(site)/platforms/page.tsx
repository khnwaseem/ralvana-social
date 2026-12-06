import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { NETWORKS } from "@/lib/site";
import { Platforms } from "@/components/Platforms";
import { Cta, PageHero } from "@/components/SitePage";

export const metadata: Metadata = pageMeta({ title: "Supported social networks", description: `Schedule and auto-publish to ${NETWORKS.join(", ")} from one calendar, through each network's official API and sign-in.`, path: "/platforms" });

export default function PlatformsPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Platforms", path: "/platforms" }]} kicker="Platforms" title="Every network," accent="one" after="calendar"
        lead={`Ralvana Social publishes to ${NETWORKS.length} networks through their official APIs. Connect several accounts of each, and choose any mix for every post.`} />
      <Platforms link heading={false} />
      <section className="wrap sec">
        <div className="cells">
          <div><h3>Official sign-in</h3><p className="muted">You connect each account on the network&apos;s own page. Ralvana never sees or stores your social passwords.</p></div>
          <div><h3>Disconnect anytime</h3><p className="muted">Remove an account in Settings and Ralvana stops posting to it straight away.</p></div>
          <div><h3>Prices per platform</h3><p className="muted">Each platform page shows what its posts cost, live from our price list.</p></div>
        </div>
      </section>
      <Cta />
    </>
  );
}
