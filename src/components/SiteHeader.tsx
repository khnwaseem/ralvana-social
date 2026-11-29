"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Mark } from "./Logo";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "./ThemeToggle";
import { accountUrl, BLOG_LIVE, BLOG_PATH } from "@/lib/site";

// Every item is its own page (no jumps to sections of the home page).
export const SITE_LINKS = [
  { href: "/features", label: "Features" },
  { href: "/platforms", label: "Platforms" },
  { href: "/agencies", label: "Agencies" },
  { href: "/pricing", label: "Pricing" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/faq", label: "FAQ" },
  ...(BLOG_LIVE ? [{ href: BLOG_PATH, label: "Blog" }] : []),
];

export function SiteHeader() {
  const path = usePathname() ?? "/";
  const { user } = useAuth();
  const menu = useRef<HTMLDetailsElement>(null);
  // Close the phone menu after moving to another page.
  useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);
  const current = (href: string) => (path === href || path.startsWith(`${href}/`) ? "page" : undefined);
  const cta = user ? <Link className="btn primary" href="/dashboard">Open dashboard →</Link> : <a className="btn primary" href={accountUrl("signup")}>Start free →</a>;
  return (
    <header className="top">
      <div className="wrap">
        <Link href="/" className="brand"><Mark /> Ralvana <span className="accent">Social</span></Link>
        <nav className="main" aria-label="Website">
          {SITE_LINKS.map((l) => <Link key={l.href} href={l.href} aria-current={current(l.href)}>{l.label}</Link>)}
        </nav>
        <div className="right">
          <ThemeToggle />
          {cta}
          <details className="menu" ref={menu}>
            <summary aria-label="Menu"><span aria-hidden="true">☰</span> Menu</summary>
            <nav aria-label="Website menu">
              {SITE_LINKS.map((l) => <Link key={l.href} href={l.href} aria-current={current(l.href)}>{l.label}</Link>)}
              {!user && <a href={accountUrl("login")}>Sign in</a>}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
