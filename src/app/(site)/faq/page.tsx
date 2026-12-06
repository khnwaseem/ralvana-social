import type { Metadata } from "next";
import Link from "next/link";
import { faqs } from "@/lib/content";
import { getPricing, priceFacts } from "@/lib/pricing-live";
import { faqLd, JsonLd, pageMeta } from "@/lib/seo";
import { SUPPORT_EMAIL } from "@/lib/site";
import { Cta, PageHero } from "@/components/SitePage";

// The pricing answers come from the live price book; read again every 10 minutes.
export const revalidate = 600;
export const metadata: Metadata = pageMeta({ title: "Social media scheduler FAQ", description: "Answers about Ralvana Social: supported networks, automatic posting, failed posts, pricing and the prepaid wallet, agencies, team roles, sign-in and your data.", path: "/faq" });

export default async function Faq() {
  const list = faqs(priceFacts(await getPricing()));
  return (
    <>
      <JsonLd data={faqLd(list)} />
      <PageHero crumbs={[{ name: "FAQ", path: "/faq" }]} kicker="FAQ" title="Questions," accent="answered"
        lead={<>Can&apos;t find yours? Email <a className="link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> or see the <Link className="link" href="/contact">contact page</Link>.</>} />
      <section className="wrap sec" style={{ paddingTop: 16 }}>
        <div className="faq">{list.map((f, i) => <details key={f.q} open={i < 2}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
      </section>
      <Cta />
    </>
  );
}
