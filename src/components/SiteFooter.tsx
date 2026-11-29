import Link from "next/link";
import { Mark } from "./Logo";
import { accountUrl, BLOG_LIVE, BLOG_PATH, COMPANY_URL, PLATFORMS, SUPPORT_EMAIL } from "@/lib/site";
import { liveFeatures } from "@/lib/content";
import { getPricing, priceFacts } from "@/lib/pricing-live";

export async function SiteFooter() {
  const features = liveFeatures(priceFacts(await getPricing()));
  return (
    <footer className="ft">
      <div className="wrap">
        <div className="stack">
          <Link href="/" className="brand"><Mark size={30} /> Ralvana <span className="accent">Social</span></Link>
          <p className="muted" style={{ maxWidth: "36ch" }}>Plan once, post everywhere. A Ralvana product.</p>
          <a className="muted" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </div>
        <div><span className="label">Product</span><ul>
          <li><Link href="/features">Features</Link></li><li><Link href="/platforms">Platforms</Link></li><li><Link href="/agencies">For agencies</Link></li>
          <li><Link href="/pricing">Pricing</Link></li><li><Link href="/how-it-works">How it works</Link></li><li><Link href="/faq">FAQ</Link></li>
          {BLOG_LIVE && <li><Link href={BLOG_PATH}>Blog</Link></li>}
          <li><a href={accountUrl("signup")}>Start free</a></li><li><Link href="/dashboard">Dashboard</Link></li>
        </ul></div>
        <div><span className="label">Features</span><ul>{features.map((f) => <li key={f.slug}><Link href={`/features/${f.slug}`}>{f.name}</Link></li>)}</ul></div>
        <div><span className="label">Platforms</span><ul>{PLATFORMS.filter((p) => p.status === "live").map((p) => <li key={p.id}><Link href={`/platforms/${p.id}`}>{p.name}</Link></li>)}</ul></div>
        <div><span className="label">Ralvana</span><ul>
          <li><Link href="/contact">Contact</Link></li><li><a href={COMPANY_URL}>ralvana.com</a></li><li><a href={`${COMPANY_URL}/products`}>More products</a></li><li><a href={`${COMPANY_URL}/company`}>Company</a></li>
          <li><a href={`${COMPANY_URL}/privacy`}>Privacy</a></li><li><a href={`${COMPANY_URL}/terms`}>Terms</a></li><li><a href={`${COMPANY_URL}/refunds`}>Refunds</a></li><li><a href={`${COMPANY_URL}/delivery`}>Delivery</a></li><li><a href={`${COMPANY_URL}/data-deletion`}>Data deletion</a></li>
        </ul></div>
        <p className="copy">© {new Date().getFullYear()} Ralvana.</p>
      </div>
    </footer>
  );
}
