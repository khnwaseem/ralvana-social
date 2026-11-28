import Link from "next/link";
import { WhoFor } from "@/components/WhoFor";
import { Platforms } from "@/components/Platforms";
import { PlatformLogo } from "@/components/PlatformLogo";
import { accountUrl, LIVE_PLATFORMS, PLATFORMS } from "@/lib/site";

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
const PILLARS = [
  { n: "01 / PLAN", t: "See the whole month", b: "A calendar shows every post on every network, so gaps and clashes are obvious." },
  { n: "02 / PUBLISH", t: "Write once, post everywhere", b: "Compose one post, adjust it per network, and schedule it. Ralvana posts it for you." },
  { n: "03 / IMPROVE", t: "Know what works", b: "Reach, engagement and best times in one report, so the next plan is better." },
];
const STEPS = [
  { n: "1", t: "Connect", b: "Link your social accounts with each network's own secure sign-in.", c: "var(--blue)" },
  { n: "2", t: "Plan", b: "Lay out your posts on the content calendar.", c: "var(--blue)" },
  { n: "3", t: "Schedule", b: "Pick a time or let us suggest the best one.", c: "var(--midnight)" },
  { n: "4", t: "Auto-post", b: "Ralvana publishes on time and tracks results.", c: "var(--teal)" },
];
const FAQS = [
  { q: "Which social networks can I post to?", a: "Facebook Pages, Instagram business and creator accounts, LinkedIn profiles, YouTube channels and Pinterest today. LinkedIn company Pages, Bluesky and X are coming soon. You can connect several accounts of each." },
  { q: "Does it really post for me automatically?", a: "Yes. Once a post is scheduled, Ralvana publishes it at that time through the network's official API. If a network has a problem, we retry and let you know." },
  { q: "Is my account safe?", a: "You sign in on each network's own page. Ralvana never sees or stores your social passwords, and you can disconnect anytime." },
  { q: "Can my team review posts first?", a: "Yes. Editors draft posts and send them for approval. Nothing goes out until an approver says yes. Approvers don't take a paid seat." },
  { q: "How does pricing work?", a: "There are no fixed plans. Every month includes a free allowance, then you pay only for the accounts you connect, the posts you publish and the AI credits you use. Set a monthly spending cap so there are no surprises." },
];
const CHIP: Record<string, React.CSSProperties> = {
  blue: { background: "var(--blue-soft)", color: "var(--midnight)" }, teal: { background: "var(--teal)", color: "#04201C" },
  amber: { background: "var(--amber)", color: "#3A2500" }, dark: { background: "var(--midnight)", color: "#fff" },
};

export default function Home() {
  return (
    <>
      <section className="wrap hero">
        <div className="stack" style={{ gap: 22 }}>
          <span className="kicker">Social media planner · by Ralvana</span>
          <h1>Plan once.<br /><span className="accent">Post</span> everywhere.</h1>
          <p className="lead" style={{ marginTop: 0 }}>Plan your content on one calendar, write it once, and Ralvana Social publishes it to Instagram, Facebook, LinkedIn, YouTube, Pinterest, right on time.</p>
          <div className="row"><a className="btn lg primary" href={accountUrl("signup")}>Start free →</a><a className="btn lg" href="#how">See how it works</a></div>
          <div className="row muted" style={{ gap: "10px 24px", fontSize: 14 }}>
            {["Free monthly allowance", `${LIVE_PLATFORMS.length} networks live`, "Pay only for what you use"].map((t) => <span key={t} className="row" style={{ gap: 8 }}><span className="dot" />{t}</span>)}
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
            <span key={p.id} className={p.status === "soon" ? "soon" : undefined}>
              <PlatformLogo id={p.id} size={26} />{p.name}{p.status === "soon" && <span className="badge amber" style={{ fontFamily: "var(--body)" }}>Soon</span>}
            </span>
          ))}
        </div>
      </section>

      <section className="wrap sec">
        <div className="sec-h"><h2>One place for<br />all your posts</h2><p>Stop copying the same post into five apps. Ralvana Social keeps your plan, your posts and your results together.</p></div>
        <div className="cells">{PILLARS.map((p) => <div key={p.n}><span className="kicker" style={{ fontSize: 12 }}>{p.n}</span><h3>{p.t}</h3><p className="muted">{p.b}</p></div>)}</div>
      </section>

      <Platforms />

      <section id="how" className="wrap sec">
        <div className="sec-h"><h2>How it works</h2></div>
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20 }}>
          {STEPS.map((s) => (
            <li key={s.n} className="card stack" style={{ gap: 10 }}>
              <span style={{ width: 40, height: 40, display: "grid", placeItems: "center", background: s.c, color: "#fff", fontFamily: "var(--display)", fontWeight: 800, border: "2px solid var(--rule)" }}>{s.n}</span>
              <b style={{ fontFamily: "var(--display)", textTransform: "uppercase", fontSize: 19 }}>{s.t}</b>
              <span className="muted">{s.b}</span>
            </li>
          ))}
        </ol>
      </section>

      <WhoFor />

      <section className="wrap sec row" style={{ alignItems: "flex-start", gap: 40 }}>
        <h2 className="big" style={{ flex: "1 1 300px" }}>Questions</h2>
        <div className="faq" style={{ flex: "2 1 520px" }}>
          {FAQS.map((f, i) => <details key={f.q} open={i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </div>
      </section>

      <section className="wrap sec">
        <div className="cta">
          <div className="stack" style={{ gap: 8 }}><h2>Your next month of posts,<br />planned this afternoon.</h2><span style={{ color: "#E8ECFF" }}>Free to start, then pay only for what you post. Connect your accounts in two minutes.</span></div>
          <a className="btn lg" href={accountUrl("signup")}>Start free →</a>
        </div>
      </section>
    </>
  );
}
