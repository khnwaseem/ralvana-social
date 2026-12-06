import type { Metadata } from "next";
import Link from "next/link";
import { FEATURE_PAGES, STEPS } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
import { COMPANY_URL } from "@/lib/site";
import { Cta, PageHero } from "@/components/SitePage";

export const metadata: Metadata = pageMeta({ title: "How social media scheduling works", description: "Connect your social accounts, plan on the content calendar, write once for every network, and Ralvana Social publishes on time and tells you if anything fails.", path: "/how-it-works" });

const DETAIL: { more: string; link: string; label: string }[] = [
  { more: "You sign in on Facebook, LinkedIn, Google, Pinterest, Bluesky or X itself, and pick the accounts to share. Ralvana never sees your passwords.", link: "/platforms", label: "Supported platforms" },
  { more: "Switch between Month, Week and Day. Click an empty slot to start a post for that time, and drag posts around until the plan looks right. Agencies can filter it by client.", link: "/features/content-calendar", label: "Content calendar" },
  { more: "Choose the accounts, write the post, add images or a video, and fix anything that's too long for a network. Then pick a time.", link: "/features/publishing", label: "Compose and auto-publish" },
  { more: "Ralvana posts through each network's official API at the time you chose. If a network rejects a post, you get an alert with the reason and a Retry button.", link: "/features/queue-and-alerts", label: "Queue, alerts and retry" },
];

export default function HowItWorks() {
  return (
    <>
      <PageHero crumbs={[{ name: "How it works", path: "/how-it-works" }]} kicker="How it works" title="From idea to" accent="posted" after="in four steps"
        lead={<>Sign up once with your Ralvana account at {COMPANY_URL.replace("https://", "")}, then follow these four steps.</>} />
      <section className="wrap sec" style={{ paddingTop: 16 }}>
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 20 }}>
          {STEPS.map((s, i) => (
            <li key={s.n} className="card row" style={{ gap: 24, alignItems: "flex-start" }}>
              <span style={{ width: 56, height: 56, flex: "0 0 56px", display: "grid", placeItems: "center", background: i === 3 ? "var(--teal)" : i === 2 ? "var(--midnight)" : "var(--blue)", color: "#fff", fontFamily: "var(--display)", fontWeight: 800, fontSize: 24, border: "2px solid var(--rule)" }}>{s.n}</span>
              <div className="stack" style={{ gap: 8, flex: "1 1 300px" }}>
                <h2 style={{ fontSize: 24, textTransform: "uppercase" }}>{s.t}</h2>
                <p style={{ margin: 0, fontWeight: 600 }}>{s.b}</p>
                <p className="muted" style={{ margin: 0 }}>{DETAIL[i].more}</p>
                <Link className="link" href={DETAIL[i].link}>{DETAIL[i].label} →</Link>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="wrap sec">
        <div className="sec-h"><h2>Then, every day</h2></div>
        <ul className="links">
          {FEATURE_PAGES.filter((f) => ["analytics", "team", "portfolios", "wallet"].includes(f.slug)).map((f) => (
            <li key={f.slug}><Link href={`/features/${f.slug}`}><span className="kicker" style={{ fontSize: 12 }}>{f.kicker}</span><h3>{f.name}</h3><p>{f.lead}</p><span className="more">Learn more →</span></Link></li>
          ))}
        </ul>
      </section>
      <Cta />
    </>
  );
}
