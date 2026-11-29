"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/money";
import { useUsage } from "@/lib/useUsage";
import { showLine, unitName } from "@/lib/types";
import { GetStarted } from "@/components/GetStarted";
import { SupportCard } from "@/components/Support";


function Home() {
  const params = useSearchParams();
  const { user, current } = useAuth();
  const { usage, error } = useUsage(current?.id);
  const cur = current!.currency;
  return (
    <>
      <div className="page-h"><div className="stack" style={{ gap: 6 }}><span className="label">{current!.name}</span><h1>Hi, {user!.name.split(" ")[0]}</h1></div>
        <Link className="btn primary" href="/dashboard/compose">New post →</Link></div>
      {params.get("welcome") && user?.emailVerified && <p className="notice ok">Your account is ready. Connect your first social account to start planning.</p>}
      {params.get("joined") && <p className="notice ok">You joined your company&apos;s Enterprise workspace as a viewer. Ask a workspace admin for an editor seat.</p>}
      {error && <p className="error">{error}</p>}
      <GetStarted key={current!.id} workspace={current!} />

      {usage && (
        <section className="stack">
          <h2 style={{ fontSize: 20, textTransform: "uppercase" }}>This month · {usage.period}</h2>
          <div className="grid">
            {usage.lines.filter(showLine).map((l) => (
              <div key={l.unit} className="card stat">
                <span className="muted">{unitName(l.unit)}</span>
                <div className="value">{l.quantity.toLocaleString()}</div>
                <span className="muted" style={{ fontSize: 13 }}>{l.freeQuantity.toLocaleString()} free{l.quantity > l.freeQuantity ? ` · ${(l.quantity - l.freeQuantity).toLocaleString()} paid` : ""}{l.amountMinor ? ` · cost ${money(l.amountMinor, cur)}` : ""}</span>
              </div>
            ))}
          </div>
          {usage.kind === "workspace" && usage.cap && (
            // The same three numbers, in the same words, as the Wallet card in Settings.
            <div className="grid">
              {((usage.cap.asYouGo ? [
                ["Wallet balance", usage.cap.creditBalanceMinor, "What's left in the wallet"],
                ["Paid this month", usage.cap.paidMinor ?? 0, "Taken from the wallet for posts and AI"],
                ["Available now", usage.cap.availableMinor ?? 0, (usage.cap.unchargedMinor ?? 0) > 0 ? `${money(usage.cap.unchargedMinor!, cur)} of earlier use isn't paid yet: a recharge settles it and writes off the rest` : "What new paid posts and AI can spend"],
              ] : [
                ["Wallet balance", usage.cap.creditBalanceMinor, "Money you've added"],
                ["Used this month", usage.totalMinor, "Posts and AI so far"],
                ["Available now", usage.cap.availableMinor ?? 0, "What new posts and AI can spend"],
              ]) as [string, number, string][]).map(([k, v, note]) => (
                <div key={k} className={`card stat wallet-stat${k === "Available now" && v <= 0 ? " out" : ""}`}>
                  <span className="muted">{k}</span>
                  <div className="value">{money(v, cur)}</div>
                  <span className="muted" style={{ fontSize: 13 }}>{note}</span>
                </div>
              ))}
            </div>
          )}
          <div className="card row between">
            {usage.kind === "contract" ? (
              <span>Enterprise contract {usage.ref}. Usage so far {money(usage.usageMinor ?? 0, cur)}, monthly commitment {money(usage.commitMonthlyMinor ?? 0, cur)}.{usage.cap ? <> Wallets <b>{money(usage.cap.availableMinor ?? 0, cur)}</b> available.{usage.cap.state === "paused" ? " Ralvana is prepaid and the wallets are used up: add money to keep posting." : ""}</> : null}</span>
            ) : (
              usage.cap ? (
                <span>{usage.cap.state === "paused" || usage.cap.state === "warn" ? "" : "Ralvana is prepaid: each paid post and AI use comes off the wallet as it happens. "}{usage.cap.state === "paused" ? (usage.cap.limitKind === "cap" ? "Your spending cap is reached: new paid posts wait until you raise it." : "Ralvana is prepaid and the wallet is used up: add money to keep posting.") : usage.cap.state === "warn" ? "Wallet running low." : ""}</span>
              ) : (
                <span><b>{money(usage.totalMinor, cur)}</b> so far.</span>
              )
            )}
            <span className="row" style={{ gap: 8 }}>
              <Link className="btn sm" href="/dashboard/settings#prices">Prices per platform</Link>
              <Link className="btn sm" href="/dashboard/settings#wallet">Wallet · recharge</Link>
            </span>
          </div>
        </section>
      )}

      <section className="grid">
        {[["Connect accounts", "Link Instagram, LinkedIn, YouTube and more.", "/dashboard/settings#accounts"], ["Plan the month", "Open the calendar and add posts.", "/dashboard/calendar"], ["Group by client", "Portfolios keep each client's accounts together.", "/dashboard/portfolios"], ["Invite your team", "Editors draft, approvers sign off.", "/dashboard/settings#team"]].map(([t, b, h]) => (
          <Link key={t} href={h} className="card stack" style={{ textDecoration: "none" }}><h2>{t}</h2><span className="muted">{b}</span></Link>
        ))}
      </section>
      <SupportCard workspace={current!.name} />
    </>
  );
}
export default function DashboardHome() { return <Suspense><Home /></Suspense>; }
