import type { Metadata } from "next";
import Link from "next/link";
import { accountUrl } from "@/lib/site";
import { FEATURE_GROUPS as GROUPS } from "@/lib/content";
import { breadcrumbLd, JsonLd, pageMeta } from "@/lib/seo";
import { Platforms } from "@/components/Platforms";

export const metadata: Metadata = pageMeta({ title: "Features", description: "Content calendar, one composer for every network, auto-posting, queue, team approvals, AI captions and analytics for Instagram, Facebook, LinkedIn, YouTube and Pinterest.", path: "/features" });


export default function Features() {
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Features", path: "/features" }])} />
      <section className="wrap hero" style={{ paddingBottom: 0 }}>
        <div className="stack" style={{ gap: 18 }}>
          <span className="kicker">Features</span>
          <h1>Everything to plan,<br /><span className="accent">post</span> and grow</h1>
          <p className="lead" style={{ marginTop: 0 }}>Ralvana Social brings your calendar, your posts, your team and your results into one place, for one account or a hundred.</p>
        </div>
      </section>
      {GROUPS.map((g, i) => (
        <section key={g.k} className="wrap sec">
          <div className="sec-h"><h2>{String(i + 1).padStart(2, "0")} / {g.k}</h2></div>
          <div className="cells">{g.items.map(([t, b]) => <div key={t}><h3>{t}</h3><p className="muted">{b}</p></div>)}</div>
        </section>
      ))}
      <Platforms />
      <section className="wrap sec">
        <div className="cta">
          <div className="stack" style={{ gap: 8 }}><h2>Try it on your own accounts</h2><span style={{ color: "#E8ECFF" }}>Connect your accounts free. Your first posts are on us.</span></div>
          <div className="row"><a className="btn lg" href={accountUrl("signup")}>Start free →</a></div>
        </div>
      </section>
    </>
  );
}
