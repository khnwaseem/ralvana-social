"use client";
// How the workspace wallet stands right now, for the nudges that suggest a recharge (the bar on
// every dashboard page, Compose and the Wallet panel). Ralvana is prepaid: posts and AI used this
// month add up during the month and come off the balance on the 1st, so what new paid work can
// spend is the balance minus this month's use.
import { useEffect } from "react";
import type { Usage } from "./useUsage";

export type WalletLevel = "out" | "low" | "empty";
export type WalletState = { level: WalletLevel; balanceMinor: number; usedMinor: number; availableMinor: number; overMinor: number; contract: boolean };

/** null: nothing to suggest (enough money, or the customer's own spending cap is what stops work). */
export function walletState(u: Usage | null | undefined): WalletState | null {
  if (!u?.cap || u.cap.limitKind === "cap") return null;
  const contract = u.kind === "contract";
  const balanceMinor = u.cap.creditBalanceMinor ?? 0;
  const usedMinor = contract ? u.usageMinor ?? 0 : u.totalMinor;
  const availableMinor = u.cap.availableMinor ?? Math.max(0, balanceMinor - usedMinor);
  const overMinor = Math.max(0, usedMinor - balanceMinor);
  const base = { balanceMinor, usedMinor, availableMinor, overMinor, contract };
  if (u.cap.state === "paused" || (availableMinor <= 0 && usedMinor > 0)) return { level: "out", ...base };
  if (u.cap.state === "warn") return { level: "low", ...base };
  if (balanceMinor <= 0) return { level: "empty", ...base };
  return null;
}

/** Tells the Wallet panel to bring the recharge box into view and highlight it. */
export const RECHARGE_EVENT = "ralvana:recharge";
/** Fired by the Wallet panel after a payment, so every wallet nudge on the page reloads. */
export const WALLET_PAID_EVENT = "ralvana:wallet-paid";
export const askRecharge = () => window.dispatchEvent(new Event(RECHARGE_EVENT));

/** Reload `fn` whenever a payment lands on this page. */
export function useOnWalletPaid(fn: () => void) {
  useEffect(() => {
    window.addEventListener(WALLET_PAID_EVENT, fn);
    return () => window.removeEventListener(WALLET_PAID_EVENT, fn);
  }, [fn]);
}
