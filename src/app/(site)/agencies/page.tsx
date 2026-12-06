import type { Metadata } from "next";
import Link from "next/link";
import { liveFeatures } from "@/lib/content";
import { getPricing, priceFacts } from "@/lib/pricing-live";
import { pageMeta } from "@/lib/seo";
import { accountUrl } from "@/lib/site";
import { SalesForm } from "@/components/SalesForm";
import { PageHero } from "@/components/SitePage";

export const revalidate = 600;
export const metadata: Metadata = pageMeta({ title: "Social media scheduler for agencies", description: "Social media management for agencies and freelancers: a portfolio per client, filtered calendar, queue and analytics, team roles, client approvals, failure alerts, and pay per post.", path: "/agencies" });

export default async function Agencies() {
  const f = priceFacts(await getPricing());
  const portfolios = liveFeatures(f).find((x) => x.slug === "portfolios")!;
  const why: [string, string][] = [
    ...portfolios.points,
    ["Your whole team", "Invite colleagues as admins, editors, approvers or viewers, each with their own Ralvana account."],
    ["Client sign-off", "Turn on approvals for a client's portfolio and send them a review link. They approve or ask for changes without an account, and nothing goes out before they say yes."],
    ["Nothing fails quietly", "An email and an in-app alert the moment a client's post fails, with the reason and a Retry button."],
    ["Client numbers", "Engagement and follower growth per client, from the same filtered analytics."],
    ["Cost per client", f?.freeAccounts ? "Connecting a client's accounts is free. You pay only for posts that go live, from one prepaid wallet." : "You pay only for what you use, from one prepaid wallet."],
  ];
  return (
    <>
      <PageHero crumbs={[{ name: "For agencies", path: "/agencies" }]} kicker="For agencies and freelancers" title="Every client," accent="one" after="login"
        lead="Run social media for many brands without many logins. Each client's accounts, posts and numbers stay in their own portfolio.">
        <div className="row"><a className="btn lg primary" href={accountUrl("signup", "/dashboard", { type: "business" })}>Start free →</a><Link className="btn lg" href="#talk">Talk to us</Link></div>
      </PageHero>
      <section className="wrap sec" style={{ paddingTop: 16 }}>
        <div className="sec-h"><h2>Built for client work</h2></div>
        <div className="cells">{why.map(([t, b]) => <div key={t}><h3>{t}</h3><p className="muted">{b}</p></div>)}</div>
      </section>
      <section className="wrap sec">
        <div className="sec-h"><h2>How agencies set up</h2></div>
        <ol className="facts" style={{ listStyle: "none" }}>
          <li>Create a Business workspace with your Ralvana account.</li>
          <li>Connect each client&apos;s accounts in Settings, with the client&apos;s own sign-in.</li>
          <li>Make a portfolio per client and add their accounts to it.</li>
          <li>Need the client&apos;s sign-off? Turn on approvals for their portfolio and share the review link.</li>
          <li>Invite your team, then plan each client&apos;s month on their calendar.</li>
        </ol>
      </section>
      <section id="talk" className="wrap sec">
        <div className="sec-h"><h2>Many clients?</h2><p>For large agencies we offer a yearly contract with your own rates. Tell us about your clients and we reply within one working day.</p></div>
        <SalesForm source="social.ralvana.com/agencies" />
      </section>
    </>
  );
}
