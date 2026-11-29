import Link from "next/link";
import { accountUrl } from "@/lib/site";

// Personal, Business and Enterprise: the three account types, each with its own prices (set in admin).
const TYPES = [
  { k: "Personal", who: "Creators, freelancers and personal brands.", pts: ["Every network from one calendar", "Images, video and Shorts", "Alerts if a post fails"], href: accountUrl("signup", "/dashboard", { type: "personal" }), cta: "Start free" },
  { k: "Business", who: "Shops, agencies and teams that post for a brand.", pts: ["Team roles for everyone", "Portfolios for each client", "Analytics across accounts"], href: accountUrl("signup", "/dashboard", { type: "business" }), cta: "Start free", hot: true },
  { k: "Enterprise", who: "Large companies with many brands, regions or strict rules.", pts: ["Yearly contract with your own rates", "SSO, SCIM and audit log", "Prepaid wallet, SLA and data region"], href: "/pricing#enterprise", cta: "Talk to sales" },
];

export function WhoFor() {
  return (
    <section className="wrap sec">
      <div className="sec-h"><h2>Built for how<br />you work</h2><p>Pick the account that fits. You can change from Personal to Business anytime in settings, and move to Enterprise with a contract.</p></div>
      <div className="grid" style={{ gap: 20 }}>
        {TYPES.map((t) => (
          <div key={t.k} className="card stack" style={{ gap: 14, ...(t.hot ? { background: "var(--midnight)", color: "#fff" } : {}) }}>
            <span className="kicker" style={t.hot ? { color: "var(--teal)" } : undefined}>{t.k}</span>
            <p style={{ fontSize: 17, fontWeight: 600 }}>{t.who}</p>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>{t.pts.map((p) => <li key={p}>{p}</li>)}</ul>
            <div style={{ marginTop: "auto" }}><a className={`btn ${t.hot ? "" : "primary"}`} href={t.href}>{t.cta} →</a></div>
          </div>
        ))}
      </div>
    </section>
  );
}
