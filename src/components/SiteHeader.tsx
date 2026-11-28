"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mark } from "./Logo";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "./ThemeToggle";
import { accountUrl, COMPANY_URL } from "@/lib/site";

const LINKS = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#how", label: "How it works" },
  { href: `${COMPANY_URL}/products`, label: "More from Ralvana" },
];

export function SiteHeader() {
  const path = usePathname();
  const { user } = useAuth();
  return (
    <header className="top" style={{ padding: 0 }}>
      <div className="strip"><div className="wrap"><span>A RALVANA PRODUCT · ONE ACCOUNT FOR EVERY RALVANA APP</span><a href={COMPANY_URL}>ralvana.com →</a></div></div>
      <div className="wrap">
        <Link href="/" className="brand"><Mark /> Ralvana <span className="accent">Social</span></Link>
        <nav className="main" aria-label="Website">
          {LINKS.map((l) => <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}>{l.label}</Link>)}
        </nav>
        <div className="right">
          <ThemeToggle />
          {user ? <Link className="btn primary" href="/dashboard">Open dashboard →</Link> : (
            <>
              <a className="btn" href={accountUrl("login")}>Sign in</a>
              <a className="btn primary" href={accountUrl("signup")}>Start free →</a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
