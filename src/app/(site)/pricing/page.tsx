import type { Metadata } from "next";
import { PricingView } from "./PricingView";
import { faqs } from "@/lib/content";
import { getPricing, priceFacts } from "@/lib/pricing-live";
import { breadcrumbLd, faqLd, JsonLd, pageMeta, webPageLd } from "@/lib/seo";

// The answers below come from the live price book; read again every 10 minutes.
export const revalidate = 600;
const DESCRIPTION = "No plans or monthly fees. Connect unlimited social accounts and invite your team free, pay only per published post, your first posts free. Prices in INR, USD, AED and EUR.";
export const metadata: Metadata = pageMeta({ title: "Pricing: pay per post, no monthly plan", description: DESCRIPTION, path: "/pricing" });

// Pricing questions from the main FAQ, server-rendered so search engines and AI assistants can read them.
const PRICE_QS = ["How does pricing work?", "Do I need a subscription?", "Why do X posts cost more?", "Which currencies can I pay in?", "What happens if a post fails?"];

export default async function Pricing() {
  const all = faqs(priceFacts(await getPricing()));
  const qa = PRICE_QS.map((q) => all.find((f) => f.q === q)).filter((f): f is { q: string; a: string } => !!f);
  return (
    <>
      <JsonLd data={[breadcrumbLd([{ name: "Pricing", path: "/pricing" }]), webPageLd("Ralvana Social pricing", "/pricing", DESCRIPTION), faqLd(qa)]} />
      <PricingView />
      <section className="wrap sec">
        <div className="sec-h"><h2>Pricing questions</h2></div>
        <div className="faq">{qa.map((x, i) => <details key={x.q} open={i === 0}><summary>{x.q}</summary><p>{x.a}</p></details>)}</div>
      </section>
    </>
  );
}
