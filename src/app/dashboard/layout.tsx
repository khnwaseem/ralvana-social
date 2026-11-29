"use client";
// The app at /dashboard. Needs a signed-in Ralvana account with a Social workspace.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Mark } from "@/components/Logo";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { TYPE_LABEL } from "@/lib/types";
import { accountUrl } from "@/lib/site";
import { ThemeToggle } from "@/components/ThemeToggle";
import { VerifyBanner } from "@/components/VerifyEmail";
import { WalletBanner } from "@/components/WalletBanner";
import { useAlerts } from "@/lib/notifications";
import { PortfolioProvider } from "@/lib/portfolios";
import { PortfolioSwitch } from "@/components/PortfolioSwitch";
import { hasAi, useAiView } from "@/components/AiCaption";
import { useAccounts } from "@/lib/social";
import { inboxCount } from "@/lib/inbox";
import { useSupportUnread } from "@/components/SupportChat";

const NAV = [
  { href: "/dashboard", label: "Home" },
  { href: "/dashboard/calendar", label: "Calendar" },
  { href: "/dashboard/compose", label: "Compose" },
  { href: "/dashboard/library", label: "Media library" },
  { href: "/dashboard/queue", label: "Queue" },
  { href: "/dashboard/feeds", label: "Feeds" },
  { href: "/dashboard/saved", label: "Captions & hashtags" },
  { href: "/dashboard/evergreen", label: "Evergreen" },
  { href: "/dashboard/inbox", label: "Inbox" },
  { href: "/dashboard/approvals", label: "Approvals" },
  { href: "/dashboard/analytics", label: "Analytics" },
  { href: "/dashboard/links", label: "Links" },
  { href: "/dashboard/reports", label: "Reports" },
  { href: "/dashboard/reviews", label: "Reviews" },
  { href: "/dashboard/ai", label: "AI helper" },
  { href: "/dashboard/portfolios", label: "Portfolios" },
  { href: "/dashboard/alerts", label: "Alerts" },
  { href: "/dashboard/billing", label: "Usage & billing" },
  { href: "/dashboard/settings", label: "Settings" },
  { href: "/dashboard/guide", label: "Video guide" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { user, workspaces, current, choose, refresh } = useAuth();
  const { unread } = useAlerts(user ? current?.id : undefined);
  // The AI helper is in the menu only while replies or ideas are switched on for this workspace.
  const ai = useAiView(user ? current?.id ?? "" : "");
  const aiHelper = hasAi(ai, "replies") || hasAi(ai, "ideas");
  // Reviews (Google Business Profile) is in the menu once a location is connected.
  const { accounts } = useAccounts(user ? current?.id : undefined);
  const reviews = !!accounts?.some((a) => a.network === "gbp");
  // On phones the menu folds away behind a Menu button, so each page starts with its content.
  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [path]);
  // Comments waiting for an answer, shown next to Inbox (stored counts; the Inbox page reads new ones).
  const [inboxOpen, setInboxOpen] = useState(0);
  const wsId = user ? current?.id : undefined;
  useEffect(() => {
    if (!wsId) return;
    let live = true;
    const load = () => inboxCount(wsId).then((r) => { if (live) setInboxOpen(r.open); }).catch(() => {});
    load();
    window.addEventListener("inbox-changed", load);
    return () => { live = false; window.removeEventListener("inbox-changed", load); };
  }, [wsId, path]);

  const supportUnread = useSupportUnread(!!user, path);

  useEffect(() => { if (user === null) window.location.replace(accountUrl("login", path)); }, [user, path, router]);
  if (!user) return <p className="wrap muted" style={{ paddingTop: 48 }}>Loading…</p>;

  const signOut = async () => { await api("/auth/logout", { body: {} }).catch(() => {}); await refresh(); router.replace("/"); };
  return (
    <PortfolioProvider workspaceId={current?.id}>
    <div className="shell">
      <aside className={`side dark${menu ? " open" : ""}`}>
        <Link href="/" className="brand" style={{ color: "#fff" }}><Mark /> Social</Link>
        <Link href="/dashboard/support" className="btn sm help-btn help-phone" aria-current={path === "/dashboard/support" ? "page" : undefined}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
          Contact us
          {supportUnread > 0 && <span className="count" aria-label={`${supportUnread} new answers`}>{supportUnread > 9 ? "9+" : supportUnread}</span>}
        </Link>
        <button type="button" className="btn sm side-toggle" aria-expanded={menu} aria-controls="dash-menu" onClick={() => setMenu((m) => !m)}>
          {menu ? "Close" : "Menu"}{!menu && unread > 0 && <span className="count" aria-label={`${unread} unread alerts`}>{unread > 9 ? "9+" : unread}</span>}
        </button>
        {workspaces.length > 1 ? (
          <select className="input" aria-label="Workspace" value={current?.id ?? ""} onChange={(e) => choose(e.target.value)} style={{ background: "transparent", color: "#fff", borderColor: "#fff" }}>
            {workspaces.map((w) => <option key={w.id} value={w.id} style={{ color: "#000" }}>{w.name}</option>)}
          </select>
        ) : current && <span style={{ fontWeight: 600 }}>{current.name}</span>}
        {current && <span className="badge" style={{ alignSelf: "flex-start" }}>{TYPE_LABEL[current.accountType]} · {current.currency}</span>}
        <div id="dash-menu" className="side-menu">
        {current && <PortfolioSwitch />}
        <nav aria-label="Dashboard">{NAV.filter((n) => n.href !== "/dashboard/ai" || aiHelper).filter((n) => n.href !== "/dashboard/reviews" || reviews || path === n.href).filter((n) => n.href !== "/dashboard/billing" || ["owner", "admin", "editor"].includes(current?.role ?? "")).filter((n) => n.href !== "/dashboard/approvals" || current?.role === "approver" || current?.approvalRequired || current?.accountType !== "personal").map((n) => (
          <Link key={n.href} href={n.href} data-tour={n.href.split("/")[2] ?? "home"} aria-current={path === n.href ? "page" : undefined}>
            {n.label}
            {n.href === "/dashboard/alerts" && unread > 0 && <span className="count" aria-label={`${unread} unread`}>{unread > 9 ? "9+" : unread}</span>}
            {n.href === "/dashboard/inbox" && inboxOpen > 0 && <span className="count" aria-label={`${inboxOpen} to answer`}>{inboxOpen > 99 ? "99+" : inboxOpen}</span>}
          </Link>
        ))}</nav>
        <div className="stack" style={{ marginTop: "auto", gap: 8, fontSize: 13 }}>
          <span>{user.name}<br /><span style={{ opacity: 0.7 }}>{user.email}</span></span>
          <div className="row" style={{ gap: 8 }}><ThemeToggle /><button className="btn sm" onClick={signOut}>Sign out</button></div>
        </div>
        </div>
      </aside>
      <main className="content">
        <div className="dash-top">
          <Link href="/dashboard/support" className="btn sm help-btn" aria-current={path === "/dashboard/support" ? "page" : undefined}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
            Contact us
            {supportUnread > 0 && <span className="count" aria-label={`${supportUnread} new answers`}>{supportUnread > 9 ? "9+" : supportUnread}</span>}
          </Link>
        </div>
        <VerifyBanner />
        {current && user.emailVerified && <WalletBanner key={current.id} workspaceId={current.id} manager={current.role === "owner" || current.role === "admin"} />}
        {current ? children : <div className="card stack"><h2>No Social workspace yet</h2><p className="muted">Your Ralvana account doesn&apos;t have a Ralvana Social workspace.</p><CreateWorkspace /></div>}
      </main>
    </div>
    </PortfolioProvider>
  );
}

function CreateWorkspace() {
  const { refresh } = useAuth();
  return <div><button className="btn primary" onClick={async () => { await api("/workspaces", { body: { product: "social", accountType: "personal" } }); await refresh(); }}>Create a workspace</button></div>;
}
