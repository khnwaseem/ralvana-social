import Link from "next/link";
import { WhoFor } from "@/components/WhoFor";
import { FeatureClip } from "@/components/FeatureClip";
import { Platforms } from "@/components/Platforms";
import { PlatformLogo } from "@/components/PlatformLogo";
import { Cta } from "@/components/SitePage";
import { accountUrl, LIVE_PLATFORMS, PLATFORMS } from "@/lib/site";
import { faqs, liveFeatures, STEPS } from "@/lib/content";
import { getPricing, priceFacts, pricingSummary } from "@/lib/pricing-live";
import { faqLd, JsonLd, pageMeta, softwareLd } from "@/lib/seo";
import type { Metadata } from "next";

// Prices in the copy and JSON-LD come from the live price book; read again every 10 minutes.
export const revalidate = 600;

// The week preview in the hero. Illustration only.
const WEEK: { d: string; posts: { t: string; c: "blue" | "teal" | "amber" | "dark" }[] }[] = [
  { d: "MON", posts: [{ t: "LinkedIn update", c: "teal" }] },
  { d: "TUE", posts: [{ t: "Reel · Instagram", c: "blue" }] },
  { d: "WED", posts: [] },
  { d: "THU", posts: [{ t: "Sale teaser", c: "dark" }, { t: "YouTube Short", c: "blue" }] },
  { d: "FRI", posts: [{ t: "Needs approval", c: "amber" }] },
  { d: "SAT", posts: [{ t: "Pinterest Pin", c: "blue" }] },
  { d: "SUN", posts: [{ t: "Recap", c: "blue" }] },
];
const STEP_COLOUR = ["var(--blue)", "var(--blue)", "var(--midnight)", "var(--teal)"];
const CHIP: Record<string, React.CSSProperties> = {
  blue: { background: "var(--blue-soft)", color: "var(--midnight)" }, teal: { background: "var(--teal)", color: "#04201C" },
  amber: { background: "var(--amber)", color: "#3A2500" }, dark: { background: "var(--midnight)", color: "#fff" },
};

export const metadata: Metadata = pageMeta({
  description: "Social media planner and scheduler. Plan on one calendar, write once, and auto-publish to Instagram, Facebook, LinkedIn, YouTube, Pinterest, Bluesky and X. Pay per post.",
  path: "/",
});

const SHOWCASE = [
  { name: "cal-drag", t: "Drag to reschedule", b: "Move a post to a new day or time by dragging it.", href: "/features/content-calendar", more: "The calendar", alt: "Dragging a post from Tuesday to Wednesday on the week view; the calendar confirms the new time with an Undo button." },
  { name: "cal-slot", t: "Click a slot to post", b: "Click an empty time and write the post right there.", href: "/features/content-calendar", more: "The calendar", alt: "Clicking an empty time on the calendar opens a quick post for that time, with the text typed and a client picked." },
  { name: "alerts", t: "Fix and retry", b: "If a network rejects a post, you're told why and can try again.", href: "/features/queue-and-alerts", more: "Alerts and retry", alt: "An alert for a post that failed on Pinterest, saying what happened and how to fix it, with a Retry button." },
];

export default async function Home() {
  const facts = priceFacts(await getPricing());
  const all = faqs(facts);
  const top = all.filter((f) => f.top);
  const badges = [facts?.freeAccounts ? "Connect accounts free" : "Free to sign up", `${LIVE_PLATFORMS.length} networks live`, "Pay only for what you post"];
  return (
    <>
      <JsonLd data={softwareLd(facts)} />
      <JsonLd data={faqLd(top)} />
      <section className="wrap hero">
        <div className="stack" style={{ gap: 22 }}>
          <span className="kicker">Social media planner · by Ralvana</span>
          <h1>Plan once.<br /><span className="accent">Post</span> everywhere.</h1>
          <p className="lead" style={{ marginTop: 0 }}>Plan your content on one calendar, write it once, and Ralvana Social publishes it to Instagram, Facebook, LinkedIn, YouTube, Pinterest, Bluesky and X, right on time.</p>
          <div className="row"><a className="btn lg primary" href={accountUrl("signup")}>Start free →</a><Link className="btn lg" href="/how-it-works">See how it works</Link></div>
          <div className="row muted" style={{ gap: "10px 24px", fontSize: 14 }}>
            {badges.map((t) => <span key={t} className="row" style={{ gap: 8 }}><span className="dot" />{t}</span>)}
          </div>
        </div>
        <div aria-hidden="true" style={{ border: "2px solid var(--rule)", boxShadow: "10px 10px 0 var(--rule)", background: "var(--paper)" }}>
          <div className="row between" style={{ padding: "12px 16px", borderBottom: "2px solid var(--rule)" }}>
            <b style={{ fontFamily: "var(--display)", textTransform: "uppercase", fontStretch: "125%" }}>This week</b><span className="mono muted" style={{ fontSize: 12 }}>DEC 1 – 7</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
            {WEEK.map((d) => (
              <div key={d.d} style={{ minHeight: 220, padding: "8px 6px", borderRight: "1px solid var(--line)", display: "flex", flexDirection: "column", gap: 6 }}>
                <span className="mono muted" style={{ fontSize: 11 }}>{d.d}</span>
                {d.posts.map((p) => <span key={p.t} style={{ ...CHIP[p.c], padding: 6, fontSize: 11, fontWeight: 600, lineHeight: 1.3, border: "1.5px solid var(--rule)" }}>{p.t}</span>)}
              </div>
            ))}
          </div>
          <div className="row" style={{ padding: "12px 16px", borderTop: "2px solid var(--rule)", background: "var(--soft)", fontSize: 13 }}>
            <span className="dot" style={{ width: 10, height: 10 }} /><b>Published to Instagram · 6:30 PM</b><span className="mono" style={{ marginLeft: "auto", fontSize: 11, color: "var(--teal-ink)" }}>AUTO</span>
          </div>
        </div>
      </section>

      <section aria-label="Supported networks" className="band">
        <div className="wrap net-band">
          <span className="label" style={{ padding: "18px 24px 18px 0", border: 0 }}>Publishes to</span>
          {PLATFORMS.map((p) => (
            <Link key={p.id} href={`/platforms/${p.id}`} className={p.status === "soon" ? "soon" : undefined}>
              <PlatformLogo id={p.id} size={26} />{p.name}{p.status === "soon" ? <span className="badge amber" style={{ fontFamily: "var(--body)" }}>Soon</span> : p.limited ? <span className="badge amber" style={{ fontFamily: "var(--body)" }}>Limited</span> : null}
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap sec">
        <div className="sec-h"><h2>See it in action</h2><p>Real screens from Ralvana Social, with sample posts.</p></div>
        <div className="clip-row">
          {SHOWCASE.map((c) => (
            <article key={c.name}>
              <FeatureClip name={c.name} alt={c.alt} />
              <div><h3>{c.t}</h3><p className="muted">{c.b}</p><Link className="link" href={c.href}>{c.more} →</Link></div>
            </article>
          ))}
        </div>
      </section>

      <section className="wrap sec">
        <div className="sec-h"><h2>One place for<br />all your posts</h2><p>Stop copying the same post into seven apps. Ralvana Social keeps your plan, your posts, your team and your results together.</p></div>
        <ul className="links">
          {liveFeatures(facts).map((f) => (
            <li key={f.slug}><Link href={`/features/${f.slug}`}>
              <span className="kicker" style={{ fontSize: 12 }}>{f.kicker}</span><h3>{f.name}</h3><p>{f.lead}</p><span className="more">Learn more →</span>
            </Link></li>
          ))}
        </ul>
      </section>

      <Platforms link />

      <section className="wrap sec">
        <div className="sec-h"><h2>How it works</h2><p><Link className="link" href="/how-it-works">The full walk-through →</Link></p></div>
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20 }}>
          {STEPS.map((s, i) => (
            <li key={s.n} className="card stack" style={{ gap: 10 }}>
              <span style={{ width: 40, height: 40, display: "grid", placeItems: "center", background: STEP_COLOUR[i], color: "#fff", fontFamily: "var(--display)", fontWeight: 800, border: "2px solid var(--rule)" }}>{s.n}</span>
              <b style={{ fontFamily: "var(--display)", textTransform: "uppercase", fontSize: 19 }}>{s.t}</b>
              <span className="muted">{s.b}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="wrap sec">
        <div className="card row between" style={{ gap: 24, alignItems: "center", padding: 32 }}>
          <div className="stack" style={{ gap: 10, flex: "1 1 420px" }}>
            <span className="kicker">For agencies and freelancers</span>
            <h2 className="big" style={{ fontSize: "clamp(26px, 3vw, 38px)" }}>Every client in one login</h2>
            <p className="muted" style={{ maxWidth: "60ch" }}>Group each client&apos;s accounts into a portfolio, switch clients from the sidebar, and see only their calendar, queue and analytics.</p>
          </div>
          <Link className="btn lg primary" href="/agencies">Ralvana for agencies →</Link>
        </div>
      </section>

      <WhoFor />

      <section className="wrap sec">
        <div className="sec-h"><h2>Pricing in<br />one line</h2><p><Link className="link" href="/pricing">See every price →</Link></p></div>
        <p className="lead" style={{ fontSize: 19, maxWidth: "70ch", margin: 0 }}>{pricingSummary(facts)}</p>
      </section>

      <section className="wrap sec row" style={{ alignItems: "flex-start", gap: 40 }}>
        <div className="stack" style={{ flex: "1 1 300px", gap: 16 }}><h2 className="big">Questions</h2><Link className="link" href="/faq">All questions →</Link></div>
        <div className="faq" style={{ flex: "2 1 520px" }}>
          {top.map((f, i) => <details key={f.q} open={i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </div>
      </section>

      <Cta />
    </>
  );
}
