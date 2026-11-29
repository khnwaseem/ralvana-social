"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/money";
import { useUsage } from "@/lib/useUsage";
import { showLine, unitName } from "@/lib/types";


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

      {usage && (
        <section className="stack">
          <h2 style={{ fontSize: 20, textTransform: "uppercase" }}>This month · {usage.period}</h2>
          <div className="grid">
            {usage.lines.filter(showLine).map((l) => (
              <div key={l.unit} className="card stat">
                <span className="muted">{unitName(l.unit)}</span>
                <div className="value">{l.quantity.toLocaleString()}</div>
                <span className="muted" style={{ fontSize: 13 }}>{l.freeQuantity.toLocaleString()} free{l.amountMinor ? ` · ${money(l.amountMinor, cur)}` : ""}</span>
              </div>
            ))}
          </div>
          <div className="card row between">
            {usage.kind === "contract" ? (
              <span>Enterprise contract {usage.ref}. Usage so far {money(usage.usageMinor ?? 0, cur)}, monthly commitment {money(usage.commitMonthlyMinor ?? 0, cur)}.{usage.cap ? <> Wallets <b>{money(usage.cap.availableMinor ?? 0, cur)}</b> available.{usage.cap.state === "paused" ? " Ralvana is prepaid and the wallets are used up: add money to keep posting." : ""}</> : null}</span>
            ) : (
              usage.cap ? (
                <span>{usage.cap.asYouGo ? <><b>{money(usage.cap.paidMinor ?? 0, cur)}</b> paid from the wallet this month · <b>{money(usage.cap.availableMinor ?? 0, cur)}</b> left to spend. </> : <><b>{money(usage.totalMinor, cur)}</b> used so far · wallet {money(usage.cap.creditBalanceMinor, cur)}, <b>{money(usage.cap.availableMinor ?? Math.max(0, usage.cap.creditBalanceMinor - usage.totalMinor), cur)}</b> available. </>}{usage.cap.state === "paused" ? (usage.cap.limitKind === "cap" ? "Your spending cap is reached: new paid posts wait until you raise it." : "Ralvana is prepaid and the wallet is used up: add money to keep posting.") : usage.cap.state === "warn" ? "Wallet running low." : ""}</span>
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
    </>
  );
}
export default function DashboardHome() { return <Suspense><Home /></Suspense>; }
