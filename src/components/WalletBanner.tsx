"use client";
// The bar at the top of every dashboard page that suggests a recharge: when the wallet is used up
// for the month (paid posts and AI are paused), running low, or empty. "Recharge now" opens the
// Wallet in Settings with the recharge box highlighted. Low and empty can be put off for the
// session; used up can't, because posts are waiting on it.
import Link from "next/link";
import { useEffect, useState } from "react";
import { money, type Currency } from "@/lib/money";
import { useUsage } from "@/lib/useUsage";
import { askRecharge, useOnWalletPaid, walletState } from "@/lib/wallet";

const LATER = "ralvana.walletLater";

export function WalletBanner({ workspaceId, manager }: { workspaceId: string; manager: boolean }) {
  const { usage, reload } = useUsage(workspaceId);
  useOnWalletPaid(reload);
  const [later, setLater] = useState<string | null>(null);
  useEffect(() => { try { setLater(sessionStorage.getItem(LATER)); } catch { /* private mode */ } }, []);
  const s = walletState(usage);
  if (!s || !usage) return null;
  const key = `${workspaceId}:${s.level}`;
  if (s.level !== "out" && later === key) return null;
  const cur = usage.currency as Currency;
  const m = (n: number) => money(n, cur);
  const putOff = () => { setLater(key); try { sessionStorage.setItem(LATER, key); } catch { /* private mode */ } };

  const title = s.level === "out" ? `${s.contract ? "Your contract's wallets are" : "Your wallet is"} used up for this month`
    : s.level === "low" ? `Your wallet is running low: ${m(s.availableMinor)} left` : "Add money to your wallet";
  const body = s.level === "out"
    ? s.contract
      ? <>New paid posts and AI are paused until you recharge. Free posts still go out. This month&apos;s use is <b>{m(s.usedMinor)}</b> and the wallets hold <b>{m(s.balanceMinor)}</b>{s.overMinor > 0 ? <>, so add at least <b>{m(s.overMinor)}</b> plus what your next posts cost</> : null}.</>
      : <>New paid posts and AI are paused until you recharge. Free posts still go out.{s.unchargedMinor > 0 ? <> Earlier use of <b>{m(s.unchargedMinor)}</b> that your balance didn&apos;t cover is written off when you recharge, so all of the new money goes to new posts.</> : null}</>
    : s.level === "low" ? <>That&apos;s what new posts and AI can still spend this month. Recharge now so scheduled posts don&apos;t stop.</>
    : <>Ralvana is prepaid. Your free posts still go out, but other posts, X posts, videos and AI are paid from the wallet.</>;

  return (
    <div className={`verify-bar wallet-bar ${s.level}`} role={s.level === "out" ? "alert" : "status"}>
      <div className="stack" style={{ gap: 4 }}>
        <b>{title}</b>
        <span>{body}</span>
        {!manager && <span className="muted" style={{ fontSize: 13 }}>Only the workspace owner or an admin can recharge. Ask them to add money.</span>}
      </div>
      <div className="row" style={{ gap: 8 }}>
        {manager && <Link className="btn sm primary" href="/dashboard/settings#wallet" onClick={askRecharge}>Recharge now</Link>}
        {s.level !== "out" && <button className="btn sm" onClick={putOff}>Later</button>}
      </div>
    </div>
  );
}

/** One line next to a Post button while the wallet is used up (Compose, the calendar's quick post). */
export function WalletNudge({ workspaceId, manager }: { workspaceId: string; manager: boolean }) {
  const { usage, reload } = useUsage(workspaceId);
  useOnWalletPaid(reload);
  const s = walletState(usage);
  if (s?.level !== "out") return null;
  return (
    <p className="notice wallet-nudge" role="status" style={{ margin: 0 }}>
      <b>Your wallet is used up for this month.</b> Posts on accounts that still have free posts go out; other posts, X, videos and AI need a recharge first.{" "}
      {manager ? <Link className="link" href="/dashboard/settings#wallet" onClick={askRecharge}>Recharge now</Link> : "Ask the owner or an admin to recharge."}
    </p>
  );
}
