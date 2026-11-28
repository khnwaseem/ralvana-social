import Link from "next/link";
import { Mark } from "./Logo";
import { COMPANY_URL } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="ft">
      <div className="wrap">
        <div className="stack">
          <Link href="/" className="brand"><Mark size={30} /> Ralvana <span className="accent">Social</span></Link>
          <p className="muted" style={{ maxWidth: "36ch" }}>Plan once, post everywhere. A Ralvana product.</p>
        </div>
        <div><span className="label">Product</span><ul><li><Link href="/features">Features</Link></li><li><Link href="/pricing">Pricing</Link></li><li><Link href="/signup">Start free</Link></li></ul></div>
        <div><span className="label">Ralvana</span><ul><li><a href={COMPANY_URL}>ralvana.com</a></li><li><a href={`${COMPANY_URL}/products`}>Products</a></li><li><a href={`${COMPANY_URL}/company`}>Company</a></li></ul></div>
        <div><span className="label">Account</span><ul><li><Link href="/login">Sign in</Link></li><li><Link href="/dashboard">Dashboard</Link></li></ul></div>
        <p className="copy">© {new Date().getFullYear()} Ralvana. Network names are trademarks of their owners.</p>
      </div>
    </footer>
  );
}
