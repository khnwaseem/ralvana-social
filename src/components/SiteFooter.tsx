import Link from "next/link";
import { Mark } from "./Logo";
import { accountUrl, BLOG_LIVE, BLOG_PATH, COMPANY_URL } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="ft">
      <div className="wrap">
        <div className="stack">
          <Link href="/" className="brand"><Mark size={30} /> Ralvana <span className="accent">Social</span></Link>
          <p className="muted" style={{ maxWidth: "36ch" }}>Plan once, post everywhere. A Ralvana product.</p>
        </div>
        <div><span className="label">Product</span><ul><li><Link href="/features">Features</Link></li><li><Link href="/pricing">Pricing</Link></li>{BLOG_LIVE && <li><Link href={BLOG_PATH}>Blog</Link></li>}<li><a href={accountUrl("signup")}>Start free</a></li></ul></div>
        <div><span className="label">Ralvana</span><ul><li><a href={COMPANY_URL}>ralvana.com</a></li><li><a href={`${COMPANY_URL}/products`}>Products</a></li><li><a href={`${COMPANY_URL}/company`}>Company</a></li><li><a href={`${COMPANY_URL}/privacy`}>Privacy</a></li><li><a href={`${COMPANY_URL}/terms`}>Terms</a></li></ul></div>
        <div><span className="label">Account</span><ul><li><Link href="/dashboard">Dashboard</Link></li></ul></div>
        <p className="copy">© {new Date().getFullYear()} Ralvana. Network names are trademarks of their owners.</p>
      </div>
    </footer>
  );
}
