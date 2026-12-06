import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { COMPANY_URL, SUPPORT_EMAIL } from "@/lib/site";
import { SalesForm } from "@/components/SalesForm";
import { PageHero } from "@/components/SitePage";

export const metadata: Metadata = pageMeta({ title: "Contact Ralvana Social support", description: `Contact the Ralvana Social team for support, sales, privacy or data deletion at ${SUPPORT_EMAIL}.`, path: "/contact" });

export default function Contact() {
  return (
    <>
      <PageHero crumbs={[{ name: "Contact", path: "/contact" }]} kicker="Contact" title="Talk to" accent="us"
        lead="Ralvana Social is made by Ralvana, a software company building focused products for every industry." />
      <section className="wrap sec" style={{ paddingTop: 16 }}>
        <div className="grid" style={{ gap: 20 }}>
          <div className="card stack" style={{ gap: 10 }}><span className="kicker">Support</span><p style={{ margin: 0 }}>Help with your account, a post or a payment.</p><a className="link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></div>
          <div className="card stack" style={{ gap: 10 }}><span className="kicker">Questions</span><p style={{ margin: 0 }}>Most answers are already on the FAQ page.</p><Link className="link" href="/faq">Read the FAQ →</Link></div>
          <div className="card stack" style={{ gap: 10 }}><span className="kicker">Privacy and data</span><p style={{ margin: 0 }}>How we handle your data, and how to delete it.</p><a className="link" href={`${COMPANY_URL}/privacy`}>Privacy policy →</a><a className="link" href={`${COMPANY_URL}/data-deletion`}>Data deletion →</a></div>
          <div className="card stack" style={{ gap: 10 }}><span className="kicker">About Ralvana</span><p style={{ margin: 0 }}>The company behind Ralvana Social.</p><a className="link" href={`${COMPANY_URL}/company`}>ralvana.com/company →</a></div>
        </div>
      </section>
      <section id="sales" className="wrap sec">
        <div className="sec-h"><h2>Sales</h2><p>Many brands, regions or clients? Tell us what you need and we reply within one working day.</p></div>
        <SalesForm source="social.ralvana.com/contact" />
      </section>
    </>
  );
}
