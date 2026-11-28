"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mark } from "./Logo";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "./ThemeToggle";
import { accountUrl, BLOG_LIVE, BLOG_PATH, COMPANY_URL } from "@/lib/site";

const LINKS = [
  { href: "/features", label: "Features" },
  { href: "/#platforms", label: "Platforms" },
  { href: "/pricing", label: "Pricing" },
  { href: "/#how", label: "How it works" },
  ...(BLOG_LIVE ? [{ href: BLOG_PATH, label: "Blog" }] : []),
  { href: `${COMPANY_URL}/products`, label: "More from Ralvana" },
];

export function SiteHeader() {
  const path = usePathname();
  const { user } = useAuth();
  return (
    <header className="top">
      <div className="wrap">
        <Link href="/" className="brand"><Mark /> Ralvana <span className="accent">Social</span></Link>
        <nav className="main" aria-label="Website">
          {LINKS.map((l) => <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}>{l.label}</Link>)}
        </nav>
        <div className="right">
          <ThemeToggle />
          {user ? <Link className="btn primary" href="/dashboard">Open dashboard →</Link> : (
            <>
              <a className="btn primary" href={accountUrl("signup")}>Start free →</a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
