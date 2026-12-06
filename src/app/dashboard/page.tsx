"use client";
// Home: a calm overview. Get started for new workspaces, then what needs you, a few numbers, the next
// posts and the wallet. Everything else lives on its own page in the menu.
import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/money";
import { useUsage, type Usage } from "@/lib/useUsage";
import type { Currency } from "@/lib/money";
import { GetStarted } from "@/components/GetStarted";
import { PlatformLogo } from "@/components/PlatformLogo";
import { canApprove, canPost, useAccounts, usePosts, type Post } from "@/lib/social";
import { inboxCount } from "@/lib/inbox";
import { trackOnce } from "@/lib/track";
import { ProductCards } from "@/components/Products";
import { appOn } from "@/lib/apps";

const DAY = 86_400_000;

function greeting(d: Date) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** "Today, 6:30 pm", "Tomorrow, 9:00 am", "Wed 3 Dec, 10:00 am" in the viewer's own time. */
function when(iso: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Tomorrow, ${time}`;
  return `${d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

type Todo = { key: string; tone: "warn" | "info"; title: string; body: string; href: string; action: string };

function Home() {
  const params = useSearchParams();
  const { user, current } = useAuth();
  const w = current!;
  const { usage, error } = useUsage(w.id);
  const { accounts } = useAccounts(w.id);
  // The last 30 days (or since the 1st) for what went out or failed, and the next 60 days for what's coming.
  const range = useMemo(() => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const from = new Date(Math.min(monthStart.getTime(), now.getTime() - 30 * DAY));
    return { from: from.toISOString(), to: new Date(now.getTime() + 60 * DAY).toISOString(), monthStart: monthStart.getTime() };
  }, []);
  const { posts } = usePosts(w.id, { from: range.from, to: range.to });
  const [inboxOpen, setInboxOpen] = useState<number | null>(null);
  // Sign-up finishes on ralvana.com and lands here with ?welcome=1: count it once per account.
  const welcome = !!params.get("welcome");
  useEffect(() => { if (welcome && user?.id) trackOnce(`sign_up:${user.id}`, "sign_up", { method: "email", product: "social" }); }, [welcome, user?.id]);
  useEffect(() => { inboxCount(w.id).then((r) => setInboxOpen(r.open)).catch(() => setInboxOpen(0)); }, [w.id]);

  const now = Date.now();
  const upcoming = (posts ?? [])
    .filter((p) => (p.status === "scheduled" || p.status === "pending_approval") && new Date(p.scheduledAt).getTime() >= now)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const week = upcoming.filter((p) => new Date(p.scheduledAt).getTime() < now + 7 * DAY).length;
  const publishedMonth = (posts ?? []).filter((p) => (p.status === "published" || p.status === "partial") && new Date(p.scheduledAt).getTime() >= range.monthStart).length;
  const failed = (posts ?? []).filter((p) => p.status === "failed" || p.status === "partial");
  const waiting = (posts ?? []).filter((p) => p.status === "pending_approval");
  const sentBack = (posts ?? []).filter((p) => p.status === "changes_requested");
  const active = (accounts ?? []).filter((a) => a.status === "active").length;
  const reconnect = (accounts ?? []).filter((a) => a.status === "needs_reconnect");

  const todos: Todo[] = [];
  if (failed.length) todos.push({ key: "failed", tone: "warn", title: `${plural(failed.length, "post", "posts")} didn't go out everywhere`, body: "See what the network said and try again.", href: "/dashboard/queue?tab=sent", action: "Open Queue" });
  if (reconnect.length) todos.push({ key: "reconnect", tone: "warn", title: `${plural(reconnect.length, "channel needs", "channels need")} reconnecting`, body: reconnect.slice(0, 3).map((a) => a.name).join(", ") + (reconnect.length > 3 ? " and more" : ""), href: "/dashboard/settings#accounts", action: "Reconnect" });
  if (waiting.length && canApprove(w.role)) todos.push({ key: "approve", tone: "info", title: `${plural(waiting.length, "post waits", "posts wait")} for approval`, body: "Approve them or send them back with a note.", href: "/dashboard/approvals", action: "Review" });
  if (sentBack.length && canPost(w.role)) todos.push({ key: "changes", tone: "info", title: `${plural(sentBack.length, "post was", "posts were")} sent back with changes`, body: "An approver asked for changes before it goes out.", href: "/dashboard/approvals", action: "See changes" });
  if (inboxOpen) todos.push({ key: "inbox", tone: "info", title: `${plural(inboxOpen, "comment", "comments")} to answer`, body: "New comments on your posts are in the Inbox.", href: "/dashboard/inbox", action: "Open Inbox" });
  const loaded = !!posts && !!accounts && inboxOpen !== null;

  const first = user!.name.split(" ")[0];
  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">{w.name} · {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span>
          <h1>{greeting(new Date())}, {first}</h1>
        </div>
        {appOn(w, "social") && <div className="row" style={{ gap: 10 }}>
          <Link className="btn" href="/dashboard/calendar">Calendar</Link>
          {canPost(w.role) && <Link className="btn primary" href="/dashboard/compose">New post →</Link>}
        </div>}
      </div>
      {params.get("welcome") && user?.emailVerified && <p className="notice ok">Your account is ready. Connect your first social account to start planning.</p>}
      {params.get("joined") && <p className="notice ok">You joined your company&apos;s Enterprise workspace as a viewer. Ask a workspace admin for an editor seat.</p>}
      {error && <p className="error">{error}</p>}

      {/* Social switched off (Settings → Products): Home shows the products and the wallet only. */}
      {!appOn(w, "social") ? (
        <>
          <ProductCards />
          <section className="home-sec" aria-labelledby="h-wallet">
            <div className="row between"><h2 id="h-wallet" className="home-h">Wallet</h2><Link className="link" href="/dashboard/billing">Usage & billing →</Link></div>
            {usage ? <Wallet usage={usage} cur={w.currency} manager={w.role === "owner" || w.role === "admin"} /> : <div className="card"><p className="muted">Loading…</p></div>}
          </section>
        </>
      ) : <>
      <GetStarted key={w.id} workspace={w} />

      <section className="home-sec" aria-labelledby="h-attention">
        <h2 id="h-attention" className="home-h">Needs your attention</h2>
        {!loaded ? <p className="muted">Checking…</p> : todos.length ? (
          <ul className="todo card">
            {todos.map((t) => (
              <li key={t.key} className={t.tone}>
                <span className="todo-mark" aria-hidden="true">{t.tone === "warn" ? "!" : "•"}</span>
                <div className="stack" style={{ gap: 2, minWidth: 0 }}><b>{t.title}</b><span className="muted">{t.body}</span></div>
                <Link className="btn sm" href={t.href}>{t.action}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="all-clear"><span aria-hidden="true">✓</span> All clear. Nothing is waiting for you.</p>
        )}
      </section>

      <section className="home-sec" aria-labelledby="h-glance">
        <h2 id="h-glance" className="home-h">At a glance</h2>
        <div className="glance">
          <Glance n={posts ? week : null} label="Scheduled" note="in the next 7 days" href="/dashboard/calendar" />
          <Glance n={posts ? publishedMonth : null} label="Published" note="this month" href="/dashboard/queue?tab=sent" />
          <Glance n={accounts ? active : null} label="Channels" note="connected" href="/dashboard/settings#accounts" />
          <Glance n={inboxOpen} label="Comments" note="to answer" href="/dashboard/inbox" />
        </div>
      </section>

      <div className="home-cols">
        <section className="home-sec" aria-labelledby="h-next">
          <div className="row between"><h2 id="h-next" className="home-h">Coming up</h2><Link className="link" href="/dashboard/calendar">Open calendar →</Link></div>
          <div className="card upnext">
            {!posts ? <p className="muted">Loading…</p> : upcoming.length ? (
              <ul>
                {upcoming.slice(0, 5).map((p) => <NextPost key={p.id} p={p} />)}
              </ul>
            ) : (
              <div className="stack" style={{ gap: 10, alignItems: "flex-start" }}>
                <b>Nothing scheduled yet</b>
                <span className="muted">Plan a few posts and they&apos;ll show here.</span>
                {canPost(w.role) && <Link className="btn sm primary" href="/dashboard/compose">Write a post</Link>}
              </div>
            )}
            {upcoming.length > 5 && <Link className="link more" href="/dashboard/queue">{plural(upcoming.length - 5, "more post", "more posts")} in the Queue →</Link>}
          </div>
        </section>

        <section className="home-sec" aria-labelledby="h-wallet">
          <div className="row between"><h2 id="h-wallet" className="home-h">Wallet</h2><Link className="link" href="/dashboard/billing">Usage & billing →</Link></div>
          {usage ? <Wallet usage={usage} cur={w.currency} manager={w.role === "owner" || w.role === "admin"} /> : <div className="card"><p className="muted">Loading…</p></div>}
        </section>
      </div>

      <ProductCards />
      </>}
    </>
  );
}

function Glance({ n, label, note, href }: { n: number | null; label: string; note: string; href: string }) {
  return (
    <Link href={href} className="card glance-tile">
      <span className="label">{label}</span>
      <span className="value">{n === null ? "–" : n.toLocaleString()}</span>
      <span className="muted">{note}</span>
    </Link>
  );
}

function NextPost({ p }: { p: Post }) {
  const nets = [...new Set(p.targets.map((t) => t.network))];
  const text = (p.text || Object.values(p.texts ?? {}).find(Boolean) || p.video?.name || "Post with media").replace(/\s+/g, " ");
  return (
    <li>
      <span className="up-when">{when(p.scheduledAt)}</span>
      <span className="up-text">{text}</span>
      <span className="up-nets" aria-label={nets.join(", ")}>
        {nets.slice(0, 4).map((n) => <PlatformLogo key={n} id={n} size={22} />)}
        {nets.length > 4 && <span className="up-more">+{nets.length - 4}</span>}
      </span>
      {p.status === "pending_approval" && <span className="badge">Needs approval</span>}
    </li>
  );
}

function Wallet({ usage: u, cur, manager }: { usage: Usage; cur: Currency; manager: boolean }) {
  if (u.kind === "contract") {
    return (
      <div className="card stack wallet-home">
        <span className="label">Enterprise contract {u.ref}</span>
        <div className="wallet-big">{money(u.cap?.availableMinor ?? 0, cur)}<span className="muted"> available</span></div>
        <dl className="wallet-dl">
          <div><dt>Used this month</dt><dd>{money(u.usageMinor ?? 0, cur)}</dd></div>
          <div><dt>Monthly commitment</dt><dd>{money(u.commitMonthlyMinor ?? 0, cur)}</dd></div>
        </dl>
      </div>
    );
  }
  const cap = u.cap;
  const available = cap?.availableMinor ?? Math.max(0, (cap?.creditBalanceMinor ?? 0) - u.totalMinor);
  const paid = cap?.asYouGo ? cap.paidMinor ?? 0 : u.totalMinor;
  const post = u.lines.find((l) => l.unit === "post");
  const freePosts = u.allowance?.post ?? post?.freeQuantity ?? 0;
  const usedFree = Math.min(post?.quantity ?? 0, freePosts);
  const state = cap?.state === "paused" ? (cap.limitKind === "cap" ? "Your spending cap is reached: new paid posts wait until you raise it." : "The wallet is used up: add money to keep posting.") : cap?.state === "warn" ? "The wallet is running low." : "";
  return (
    <div className={`card stack wallet-home${available <= 0 && paid > 0 ? " out" : ""}`}>
      <span className="label">Available to spend</span>
      <div className="wallet-big">{money(available, cur)}</div>
      {state && <p className="notice" style={{ margin: 0 }}>{state}</p>}
      <dl className="wallet-dl">
        <div><dt>Paid this month</dt><dd>{money(paid, cur)}</dd></div>
        {freePosts > 0 && <div><dt>Free posts used</dt><dd>{usedFree.toLocaleString()} of {freePosts.toLocaleString()}</dd></div>}
      </dl>
      {freePosts > 0 && <div className="gs-bar" role="progressbar" aria-label="Free posts used" aria-valuemin={0} aria-valuemax={freePosts} aria-valuenow={usedFree}><span style={{ width: `${Math.min(100, (usedFree / freePosts) * 100)}%` }} /></div>}
      <span className="muted" style={{ fontSize: 13 }}>Ralvana is prepaid: each paid post and AI use comes off the wallet.</span>
      <div className="row" style={{ gap: 8 }}>
        {manager && <Link className="btn sm primary" href="/dashboard/settings#wallet">Recharge</Link>}
        <Link className="btn sm" href="/dashboard/settings#prices">Prices per platform</Link>
      </div>
    </div>
  );
}

export default function DashboardHome() { return <Suspense><Home /></Suspense>; }
