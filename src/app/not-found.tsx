import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = { title: "Page not found · Ralvana Social", robots: { index: false } };

// Any address that doesn't exist (an old link, a typo). Keeps the site's header and footer so
// people can find their way, instead of Next's bare "404" page.
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="wrap sec" style={{ paddingBlock: "80px 96px", maxWidth: 720 }}>
          <span className="kicker">404 · Page not found</span>
          <h1 style={{ fontSize: "clamp(36px, 6vw, 60px)", textTransform: "uppercase", fontStretch: "125%", margin: "12px 0 16px" }}>This page isn&apos;t here</h1>
          <p className="muted" style={{ fontSize: 18, marginBottom: 28 }}>The link may be old or mistyped. Try one of these instead.</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link className="btn primary lg" href="/">Ralvana Social home →</Link>
            <Link className="btn lg" href="/features">Features</Link>
            <Link className="btn lg" href="/pricing">Pricing</Link>
            <Link className="btn lg" href="/dashboard">Open dashboard</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
