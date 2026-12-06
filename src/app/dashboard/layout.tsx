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
import { syncTimeZone, useAlerts } from "@/lib/notifications";
import { PortfolioProvider } from "@/lib/portfolios";
import { PortfolioSwitch } from "@/components/PortfolioSwitch";
import { hasAi, useAiView } from "@/components/AiCaption";
import { isLimited, reviewsMine } from "@/lib/social";
import { inboxCount } from "@/lib/inbox";
import { useSupportUnread } from "@/components/SupportChat";
import { NAV_REVEAL } from "@/lib/onboarding";
import { BlockedScreen } from "@/components/Blocked";
import { ProductSwitch } from "@/components/Products";
import { APP_HOME, appOfHref, appsOf, turnOnApp, type AppKey } from "@/lib/apps";
import { LearnButton } from "@/components/Learn";

type Item = { href: string; label: string };
type Group = { label: string; icon: string; items: Item[] };
type Entry = (Item & { icon: string }) | Group;
const I = {
  home: "M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5",
  create: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  plan: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  engage: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  results: "M4 20V10M10 20V4M16 20v-8M22 20H2",
  clients: "M3 7h18v13H3zM8 7V4h8v3M3 12h18",
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM10 8l6 4-6 4z",
};
// The menu, grouped by what people do (as in the admin panel): single links, and parent groups that
// open and close. Items this person can't use are dropped; a group with one item left becomes a plain
// link, and a group with none hides.
const NAV: Entry[] = [
  { href: "/dashboard", label: "Home", icon: I.home },
  { label: "Create", icon: I.create, items: [
    { href: "/dashboard/compose", label: "Compose" },
    { href: "/dashboard/compose/bulk", label: "Bulk upload" },
    { href: "/dashboard/saved", label: "Captions & hashtags" },
    { href: "/dashboard/templates", label: "Post templates" },
    { href: "/dashboard/brand", label: "Brand kit" },
    { href: "/dashboard/library", label: "Media library" },
    { href: "/dashboard/ai", label: "AI helper" },
  ] },
  { label: "Plan", icon: I.plan, items: [
    { href: "/dashboard/calendar", label: "Calendar" },
    { href: "/dashboard/grid", label: "Instagram grid" },
    { href: "/dashboard/planner", label: "AI month planner" },
    { href: "/dashboard/queue", label: "Queue" },
    { href: "/dashboard/approvals", label: "Approvals" },
    { href: "/dashboard/evergreen", label: "Evergreen" },
    { href: "/dashboard/feeds", label: "Feeds" },
  ] },
  { label: "Engage", icon: I.engage, items: [
    { href: "/dashboard/inbox", label: "Inbox" },
    { href: "/dashboard/reviews", label: "Reviews" },
    { href: "/dashboard/alerts", label: "Alerts" },
  ] },
  { label: "Results", icon: I.results, items: [
    { href: "/dashboard/analytics", label: "Analytics" },
    { href: "/dashboard/competitors", label: "Competitors" },
    { href: "/dashboard/reports", label: "Reports" },
    { href: "/dashboard/links", label: "Links" },
  ] },
  { href: "/dashboard/portfolios", label: "Portfolios", icon: I.clients },
  { label: "Account", icon: I.account, items: [
    { href: "/dashboard/billing", label: "Usage & billing" },
    { href: "/dashboard/settings", label: "Settings" },
    { href: "/dashboard/referrals", label: "Refer & earn" },
  ] },
  { href: "/dashboard/guide", label: "Video guide", icon: I.help },
];
const isGroup = (e: Entry): e is Group => "items" in e;
const OPEN_KEY = "ralvana-social-nav";
// Open the first time, before someone opens or closes a group themselves.
const OPEN_FIRST = ["Create", "Plan"];
const tourKey = (href: string) => href.split("/").slice(2).join("-") || "home";
const Icon = ({ d }: { d: string }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/** The menu item that matches the page best: Home only exactly, others by path segment, longest wins. */
function activeHref(path: string, hrefs: string[]) {
  let best = "";
  for (const h of hrefs) {
    const hit = h === "/dashboard" ? path === h : path === h || path.startsWith(h + "/");
    if (hit && h.length > best.length) best = h;
  }
  return best;
}

function SideNav({ path, show, counts }: { path: string; show: (href: string) => boolean; counts: Record<string, number> }) {
  const entries = NAV.map((e) => (isGroup(e) ? { ...e, items: e.items.filter((i) => show(i.href)) } : e))
    .filter((e) => (isGroup(e) ? e.items.length > 0 : show(e.href)));
  const current = activeHref(path, entries.flatMap((e) => (isGroup(e) ? e.items : [e])).map((i) => i.href));
  const groupOf = (href: string) => entries.find((e) => isGroup(e) && e.items.some((i) => i.href === href))?.label;
  const currentGroup = groupOf(current);

  const [open, setOpen] = useState<string[]>(OPEN_FIRST);
  useEffect(() => {
    let saved: unknown = null;
    try { const raw = localStorage.getItem(OPEN_KEY); saved = raw === null ? null : JSON.parse(raw); } catch { /* private mode */ }
    if (Array.isArray(saved)) setOpen(saved);
  }, []);
  // The group holding the page you are on always opens, also after a link from inside a page.
  useEffect(() => { if (currentGroup) setOpen((o) => (o.includes(currentGroup) ? o : [...o, currentGroup])); }, [currentGroup]);
  const save = (next: string[]) => { try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)); } catch { /* ignore */ } return next; };
  const toggle = (label: string) => setOpen((o) => save(o.includes(label) ? o.filter((x) => x !== label) : [...o, label]));
  // The tour lights up menu items, so it opens the group an item sits in (without remembering it).
  useEffect(() => {
    const reveal = (ev: Event) => {
      const key = (ev as CustomEvent<string>).detail;
      const g = entries.find((e) => isGroup(e) && e.items.some((i) => tourKey(i.href) === key));
      if (g) setOpen((o) => (o.includes(g.label) ? o : [...o, g.label]));
    };
    window.addEventListener(NAV_REVEAL, reveal);
    return () => window.removeEventListener(NAV_REVEAL, reveal);
  });

  const count = (n: number, what: string) => n > 0 && <span className="count" aria-label={`${n} ${what}`}>{n > 99 ? "99+" : n}</span>;
  const link = (i: Item & { icon?: string }, kid = false) => (
    <Link key={i.href} href={i.href} className={kid ? "kid" : undefined} data-tour={tourKey(i.href)} aria-current={current === i.href ? "page" : undefined}>
      {!kid && i.icon && <Icon d={i.icon} />}{i.label}
      {count(counts[i.href] ?? 0, i.href.endsWith("/inbox") ? "to answer" : "unread")}
    </Link>
  );
  return (
    <nav aria-label="Dashboard">
      {entries.map((e) => {
        if (!isGroup(e)) return link(e);
        if (e.items.length === 1) return link({ ...e.items[0], icon: e.icon });
        const isOpen = open.includes(e.label);
        const id = `nav-${e.label.toLowerCase()}`;
        // A closed group still shows how many things inside it are waiting.
        const waiting = e.items.reduce((n, i) => n + (counts[i.href] ?? 0), 0);
        return (
          <div key={e.label} className={`nav-group${isOpen ? " open" : ""}${currentGroup === e.label ? " has-on" : ""}`}>
            <button type="button" className="nav-parent" aria-expanded={isOpen} aria-controls={id} onClick={() => toggle(e.label)}>
              <Icon d={e.icon} /><span>{e.label}</span>{!isOpen && count(waiting, "waiting")}<i aria-hidden="true" />
            </button>
            <div className="nav-kids" id={id} hidden={!isOpen}>{e.items.map((i) => link(i, true))}</div>
          </div>
        );
      })}
    </nav>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { user, workspaces, current, choose, refresh } = useAuth();
  const { unread } = useAlerts(user ? current?.id : undefined);
  // The AI helper is in the menu only while replies or ideas are switched on for this workspace.
  const ai = useAiView(user ? current?.id ?? "" : "");
  const aiHelper = hasAi(ai, "replies") || hasAi(ai, "ideas");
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
  // The weekly summary goes out Monday morning in the person's own time zone.
  const signedIn = !!user && !user.blocked;
  useEffect(() => { if (signedIn) syncTimeZone(); }, [signedIn]);

  useEffect(() => { if (user === null) window.location.replace(accountUrl("login", path)); }, [user, path, router]);
  if (!user) return <p className="wrap muted" style={{ paddingTop: 48 }}>Loading…</p>;
  // A blocked account sees only the notice and the Contact us chat, on every dashboard page.
  if (user.blocked) return <BlockedScreen />;

  const role = current?.role ?? "";
  // Ralvana products switched on in this workspace (Settings → Products): a page that belongs to a
  // product that's off leaves the menu (it still opens from a link, with a note to switch it on).
  const onApps = appsOf(current);
  const appShows = (href: string) => { const a = appOfHref(href); return !a || onApps.includes(a); };
  // Who sees what: AI helper and AI month planner while switched on, Reviews while Ralvana Reviews is on, Usage & billing
  // for owners, admins and editors, Approvals where posts can need approval.
  const show = (href: string) => appShows(href) && roleShows(href);
  const roleShows = (href: string) =>
    href === "/dashboard/ai" ? aiHelper
    : href === "/dashboard/planner" ? hasAi(ai, "planner") || path === href
    : href === "/dashboard/billing" ? ["owner", "admin", "editor"].includes(role)
    : href === "/dashboard/referrals" ? ["owner", "admin"].includes(role)
    : href === "/dashboard/approvals" ? role === "approver" || !!current?.approvalRequired || current?.accountType !== "personal" || reviewsMine(current)
    // Workspace-wide tools: not for someone limited to some clients (Settings → Team).
    : href === "/dashboard/evergreen" || href === "/dashboard/feeds" ? !isLimited(current) || path === href
    : true;
  const signOut = async () => { await api("/auth/logout", { body: {} }).catch(() => {}); await refresh(); router.replace("/"); };
  return (
    <PortfolioProvider workspaceId={current?.id}>
    <div className="shell">
      <aside className={`side dark${menu ? " open" : ""}`}>
        <Link href="/" className="brand" style={{ color: "#fff" }}><Mark /> Social</Link>
        <LearnButton phone />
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
        {current && <ProductSwitch />}
        {current && <PortfolioSwitch />}
        <SideNav path={path} show={show} counts={{ "/dashboard/alerts": unread, "/dashboard/inbox": inboxOpen }} />
        <div className="stack" style={{ marginTop: "auto", gap: 8, fontSize: 13 }}>
          <span>{user.name}<br /><span style={{ opacity: 0.7 }}>{user.email}</span></span>
          <div className="row" style={{ gap: 8 }}><ThemeToggle /><button className="btn sm" onClick={signOut}>Sign out</button></div>
        </div>
        </div>
      </aside>
      <main className="content">
        <div className="dash-top">
          {/* How-to videos (Admin → How-to videos); the Watch tutorial link until one is published. */}
          <LearnButton fallback={
            <Link href="/dashboard/guide" className="btn sm tutorial-btn" aria-current={path === "/dashboard/guide" ? "page" : undefined}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M10 8l6 4-6 4z" fill="currentColor" /></svg>
              Watch tutorial
            </Link>
          } />
          <Link href="/dashboard/support" className="btn sm help-btn" aria-current={path === "/dashboard/support" ? "page" : undefined}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
            Contact us
            {supportUnread > 0 && <span className="count" aria-label={`${supportUnread} new answers`}>{supportUnread > 9 ? "9+" : supportUnread}</span>}
          </Link>
        </div>
        <VerifyBanner />
        {current && user.emailVerified && <WalletBanner key={current.id} workspaceId={current.id} manager={current.role === "owner" || current.role === "admin"} />}
        {current && <ProductOff path={path} />}
        {current ? (pageOff(current, path) ? null : children) : <div className="card stack"><h2>No Social workspace yet</h2><p className="muted">Your Ralvana account doesn&apos;t have a Ralvana Social workspace.</p><CreateWorkspace /></div>}
      </main>
    </div>
    </PortfolioProvider>
  );
}

const APP_LABEL: Record<AppKey, string> = { social: "Ralvana Social", reviews: "Ralvana Reviews", listen: "Ralvana Listen" };
/**
 * A page of a product that's off in this workspace (opened from a link or bookmark): says so, with a
 * button to switch it on for owners and admins. ?app=reviews (from a product card on ralvana.com,
 * after sign-in) switches that product on by itself for owners and admins.
 */
/** The page belongs to a product that is switched off: show only the switch-on card, not the page. */
function pageOff(w: Parameters<typeof appsOf>[0], path: string) { const app = appOfHref(path); return !!app && !appsOf(w).includes(app); }

function ProductOff({ path }: { path: string }) {
  const { current, refresh } = useAuth();
  const router = useRouter();
  const [error, setError] = useState("");
  const manager = current?.role === "owner" || current?.role === "admin";
  const app = appOfHref(path);
  const on = appsOf(current);
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get("app") as AppKey | null;
    if (!want || !current || !APP_HOME[want]) return;
    const go = () => router.replace(APP_HOME[want]);
    if (on.includes(want)) { go(); return; }
    if (!manager) return;
    turnOnApp(current.id, want).then(refresh).then(go).catch((e) => setError((e as Error).message));
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <p className="notice">{error}</p>;
  if (!app || on.includes(app)) return null;
  return (
    <div className="notice stack" style={{ gap: 8, marginBottom: 16 }}>
      <b>{APP_LABEL[app]} is switched off in this workspace.</b>
      <span>{manager ? "Switch it on to use this page. It shares your accounts, team and wallet." : "Ask an owner or admin to switch it on in Settings → Products."}</span>
      {manager && <div><button type="button" className="btn sm primary" onClick={() => turnOnApp(current!.id, app).then(refresh).catch((e) => setError((e as Error).message))}>Switch on {APP_LABEL[app]}</button></div>}
    </div>
  );
}

function CreateWorkspace() {
  const { refresh } = useAuth();
  return <div><button className="btn primary" onClick={async () => { await api("/workspaces", { body: { product: "social", accountType: "personal" } }); await refresh(); }}>Create a workspace</button></div>;
}
