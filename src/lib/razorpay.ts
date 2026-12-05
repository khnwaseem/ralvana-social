"use client";
// Razorpay Checkout in the browser (same file in ralvana-frontend and ralvana-social). The API
// creates the order; Checkout takes the payment; the page sends Checkout's result back to
// /workspaces/:id/payments/verify, which checks the signature and adds the money. If the tab
// closes first, Razorpay's webhook adds it instead.
import type { Currency } from "./money";

export type Order = { orderId: string; keyId: string; amount: number; currency: string; name: string; description: string; notes: Record<string, string>; prefill: { name: string; email: string } };
export type CheckoutResult = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
export type Pack = { index: number; amountMinor: number; bonusPct: number; creditMinor: number };
export type Wallet = { balanceMinor: number; monthUsageMinor: number; availableMinor: number; prepaid: boolean; scheduledMinor?: number; scheduledPosts?: number;
  /** Prepaid as you go: taken from the balance this month, written off, and use not yet taken. */
  asYouGo?: boolean; paidMinor?: number; waivedMinor?: number; unchargedMinor?: number; contract?: boolean; poolMinor?: number; min: number; max: number };
export type Payment = { orderId: string; paidFrom?: string; purpose: string; description: string; currency: Currency; amountMinor: number; creditMinor: number | null; status: string; method: string; failure: string; refundedMinor: number; createdAt: string; paidAt: string | null };
export type PaymentOptions = { wallet: Wallet; enabled: boolean; mode: "live" | "test" | "off"; keyId: string; currency: Currency; packs: Pack[]; payments: Payment[] };
export type Invoice = { id: string; period: string; currency: Currency; totalMinor: number; dueMinor?: number; status: string };

declare global {
  interface Window { Razorpay?: new (o: Record<string, unknown>) => { open: () => void; on: (e: string, f: (r: { error?: { description?: string } }) => void) => void } }
}

let loading: Promise<void> | null = null;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error("Couldn't load the payment window. Check your connection and try again.")); };
    document.body.appendChild(s);
  });
  return loading;
}

/** Opens Checkout for an order. Resolves with Checkout's result, or null if the person closes it. */
export async function checkout(order: Order): Promise<CheckoutResult | null> {
  await loadCheckout();
  return new Promise((resolve, reject) => {
    const rz = new window.Razorpay!({
      key: order.keyId, order_id: order.orderId, amount: order.amount, currency: order.currency,
      name: order.name, description: order.description, notes: order.notes, prefill: order.prefill,
      theme: { color: "#3B5BFD" },
      handler: (r: CheckoutResult) => resolve(r),
      modal: { ondismiss: () => resolve(null) },
    });
    rz.on("payment.failed", (r) => reject(new Error(r.error?.description || "The payment failed. No money was taken.")));
    rz.open();
  });
}

export const PAYMENT_STATUS: Record<string, [string, string]> = {
  paid: ["Paid", "teal"], created: ["Not completed", ""], failed: ["Failed", "amber"], amount_mismatch: ["Check with support", "amber"],
};
