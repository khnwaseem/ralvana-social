"use client";
// The workspace wallet (same file in ralvana-frontend and ralvana-social): balance, this month's
// usage, what is still available, recharge with Razorpay (a pack with a bonus or any amount),
// invoices to pay and payment history. Shown on ralvana.com/account/wallet and in Social's
// Settings. When the wallet is used up or low, the Available card turns amber, a note says how much
// to add, the pack that covers it is marked Suggested, and the recharge box lights up when a
// "Recharge now" button elsewhere sends people here.
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { fromMajor, money, type Currency } from "@/lib/money";
import { PAYMENT_STATUS, checkout, type Invoice, type Order, type PaymentOptions } from "@/lib/razorpay";
import { InlineMsg } from "@/components/InlineMsg";
import { RECHARGE_EVENT, WALLET_PAID_EVENT } from "@/lib/wallet";
import { COMPANY_URL } from "@/lib/site";
import { track } from "@/lib/track";

type Props = { workspaceId: string; currency: Currency; manager: boolean; onPaid?: () => void; footer?: React.ReactNode };

export function WalletPanel({ workspaceId, currency, manager, onPaid, footer }: Props) {
  const [opts, setOpts] = useState<PaymentOptions | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [flash, setFlash] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const cur = opts?.currency ?? currency;

  const load = useCallback(async () => {
    const [o, i] = await Promise.all([api<PaymentOptions>(`/workspaces/${workspaceId}/payments`), api<{ invoices: Invoice[] }>(`/workspaces/${workspaceId}/invoices`)]);
    setOpts(o); setInvoices(i.invoices);
  }, [workspaceId]);
  useEffect(() => { setOpts(null); setMsg(null); load().catch((e) => setMsg({ ok: false, text: (e as Error).message })); }, [load]);

  const pay = async (key: string, start: () => Promise<Order>, done: string) => {
    setMsg(null); setBusy(key);
    try {
      const order = await start();
      const value = order.amount / 100, currency = order.currency;
      const purpose = key === "custom" || key.startsWith("pack") ? "recharge" : "invoice";
      track("begin_checkout", { value, currency, purpose });
      const r = await checkout(order);
      if (!r) { setMsg({ ok: false, text: "Payment cancelled. Nothing was charged." }); return; }
      const v = await api<{ status: string }>(`/workspaces/${workspaceId}/payments/verify`, { body: r });
      track("purchase", { value, currency, transaction_id: r.razorpay_order_id, purpose });
      setMsg({ ok: true, text: v.status === "paid" ? done : "Payment received. It will show here in a minute or two." });
      setAmount("");
      onPaid?.();
      window.dispatchEvent(new Event(WALLET_PAID_EVENT));
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(""); load().catch(() => {});
    }
  };
  const recharge = (minor: number, key: string) => pay(key, () => api<Order>(`/workspaces/${workspaceId}/payments/recharge`, { body: { amountMinor: minor } }), `${money(minor, cur)} added to your wallet.`);

  const w = opts?.wallet;
  const due = invoices.filter((i) => ["open", "overdue"].includes(i.status) && (i.dueMinor ?? i.totalMinor) > 0);
  const can = manager && !!opts?.enabled && !busy;
  const custom = Number(amount);
  const customMinor = Number.isFinite(custom) ? fromMajor(custom) : 0;
  const customOk = !!w && customMinor >= w.min && customMinor <= w.max;
  // Prepaid as you go: each paid post and AI use comes off the balance at once, so the balance is
  // what is left. "uncharged": use from before that rule, settled (and the rest written off) by the
  // next recharge. Enterprise: use beyond the contract is limited by the contract's wallets ("over").
  const asYouGo = !!w?.asYouGo && !w?.contract;
  const uncharged = asYouGo ? w?.unchargedMinor ?? 0 : 0;
  const base = w ? (w.contract ? w.poolMinor ?? 0 : asYouGo ? w.availableMinor + (w.paidMinor ?? 0) : w.balanceMinor) : 0;
  const over = w && !asYouGo ? Math.max(0, w.monthUsageMinor - base) : 0;
  const out = !!w && w.availableMinor <= 0 && (w.monthUsageMinor > 0 || base <= 0);
  const low = !!w && !out && w.availableMinor * 5 <= base;
  const history = opts?.payments.filter((p) => p.status !== "created") ?? [];
  const suggested = out || low ? opts?.packs.find((p) => p.creditMinor > over) ?? opts?.packs.at(-1) : undefined;

  // Sent here by "Recharge now" (the link to #wallet, or the event when already on this page):
  // scroll to the recharge box and light it up for a moment.
  useEffect(() => {
    if (!opts?.enabled) return;
    const go = () => {
      box.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setFlash(true);
      window.setTimeout(() => setFlash(false), 2400);
    };
    if (window.location.hash === "#wallet") go();
    window.addEventListener(RECHARGE_EVENT, go);
    return () => window.removeEventListener(RECHARGE_EVENT, go);
  }, [opts?.enabled]);

  return (
    <div className="stack" style={{ gap: 20 }}>
      {!opts?.enabled && <InlineMsg msg={msg} />}
      {opts?.mode === "test" && <p className="notice">Test mode: payments use Razorpay test keys and no real money moves.</p>}

      <div className="row" style={{ gap: 12, alignItems: "stretch" }}>
        {(asYouGo ? [
          ["Wallet balance", money(w!.balanceMinor, cur), "What's left. Each paid post and AI use comes off it as it happens", ""],
          ["Paid this month", money(w!.paidMinor ?? 0, cur), (w!.waivedMinor ?? 0) > 0 ? `Taken for posts and AI. ${money(w!.waivedMinor!, cur)} of earlier use was written off` : "Taken from the wallet for posts and AI", ""],
          ["Available now", money(w!.availableMinor, cur),
            uncharged > 0 ? `${money(uncharged, cur)} of earlier use isn't paid yet. When you recharge, the balance covers what it can and the rest is written off`
            : out ? "Nothing left for paid posts and AI. Recharge to keep posting" : "What new paid posts and AI can spend", out ? "out" : low ? "low" : ""],
          ...((w!.scheduledPosts ?? 0) > 0 ? [["Scheduled posts", money(w!.scheduledMinor ?? 0, cur),
            `${w!.scheduledPosts} post${w!.scheduledPosts === 1 ? "" : "s"} waiting. Nothing is taken until each one publishes, and a failed post is never charged${(w!.scheduledMinor ?? 0) > w!.availableMinor ? ". Recharge before they're due, or the paid ones won't go out" : ""}`,
            (w!.scheduledMinor ?? 0) > w!.availableMinor ? "low" : ""]] : []),
        ] : [
          ["Wallet balance", w ? money(w.balanceMinor, cur) : "…", w?.contract ? `All contract workspaces together: ${money(w.poolMinor ?? 0, cur)}` : "Money you've added", ""],
          ["Used this month", w ? money(w.monthUsageMinor, cur) : "…", w?.contract ? "Use beyond what your contract includes" : "Posts and AI so far", ""],
          ["Available now", w ? money(w.availableMinor, cur) : "…",
            over > 0 ? `This month's use is ${money(over, cur)} more than the balance. Recharge to keep posting` : out ? "Nothing left for paid posts and AI. Recharge to keep posting"
            : w?.contract ? "Balance minus use beyond your contract" : "What new posts and AI can spend", out ? "out" : low ? "low" : ""],
        ] as const).map(([k, v, note, tone]) => (
          <div key={k} className={`card wallet-stat ${tone}`} style={{ flex: "1 1 180px", padding: 16 }}>
            <span className="label">{k}</span>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{v}</div>
            {note && <div className={tone ? "" : "muted"} style={{ fontSize: 12.5, fontWeight: tone ? 600 : undefined }}>{note}</div>}
          </div>
        ))}
      </div>

      {opts && !opts.enabled && <p className="muted">Online payments aren&apos;t switched on yet. Contact support@ralvana.com to pay.</p>}
      {opts?.enabled && !manager && <p className="muted">Only the workspace owner or an admin can recharge the wallet.</p>}

      {due.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="label">Invoices to pay</span>
          {due.map((i) => (
            <div key={i.id} className="row between">
              <span>{i.period} <span className="muted">{i.status === "overdue" ? "overdue" : "due"}</span></span>
              <span className="row" style={{ gap: 10 }}>
                <b>{money(i.dueMinor ?? i.totalMinor, i.currency)}</b>
                <button className="btn sm primary" disabled={!can} onClick={() => pay(i.id, () => api<Order>(`/workspaces/${workspaceId}/invoices/${encodeURIComponent(i.id)}/pay`, { method: "POST" }), `Invoice ${i.period} paid. Thank you.`)}>
                  {busy === i.id ? "Paying…" : "Pay now"}
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {opts?.enabled && (
        <div ref={box} className={`stack recharge-box${out || low ? " hot" : ""}${flash ? " flash" : ""}`} style={{ gap: 10 }}>
          <span className="label">Recharge</span>
          {(out || low) && (
            <p style={{ margin: 0, fontSize: 14 }}>
              <b>{out ? "Recharge to keep posting." : "Running low: recharge now so scheduled posts don't stop."}</b>{" "}
              {over > 0 ? <>Add at least {money(over, cur)} to cover this month so far, plus what your next posts cost. </> : null}
              Pick an amount below. The money is ready to use as soon as the payment goes through.
            </p>
          )}
          <div className="row" style={{ gap: 12 }}>
            {opts.packs.map((p) => (
              <button key={p.index} className={`btn${suggested?.index === p.index ? " suggested" : ""}`} style={{ flex: "1 1 150px", flexDirection: "column", alignItems: "flex-start", minHeight: 72, padding: "10px 14px" }} disabled={!can} onClick={() => recharge(p.amountMinor, `pack${p.index}`)}>
                <span style={{ fontSize: 18, fontWeight: 800 }}>{busy === `pack${p.index}` ? "Opening…" : money(p.amountMinor, cur)}</span>
                <span className="muted" style={{ fontSize: 12.5 }}>{p.bonusPct ? `+${p.bonusPct}% bonus · get ${money(p.creditMinor, cur)}` : "No bonus"}</span>
                {suggested?.index === p.index && <span className="badge blue" style={{ marginTop: 4 }}>Suggested</span>}
              </button>
            ))}
          </div>
          <form className="row" style={{ alignItems: "flex-end" }} onSubmit={(e) => { e.preventDefault(); if (customOk) recharge(customMinor, "custom"); }}>
            <label className="field" style={{ flex: "1 1 200px" }}>Or another amount ({cur})
              <input inputMode="decimal" placeholder={w ? `${money(w.min, cur)} to ${money(w.max, cur)}` : ""} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} disabled={!can} />
            </label>
            <button className="btn primary" disabled={!can || !customOk}>{busy === "custom" ? "Opening…" : "Recharge"}</button>
          </form>
          {w && <small className={amount && !customOk ? "error" : "muted"} style={{ marginTop: -4 }}>{amount && !customOk ? `Enter an amount from ${money(w.min, cur)} to ${money(w.max, cur)}.` : `You can add from ${money(w.min, cur)} to ${money(w.max, cur)} at a time.`}</small>}
          <InlineMsg msg={msg} />
          <p className="muted" style={{ fontSize: 12.5 }}>Paid securely with Razorpay: cards, UPI and netbanking{cur === "INR" ? "" : ", and international cards"}. You get an emailed receipt, and every recharge to this wallet, here or on ralvana.com, is listed under <a className="link" href="#recharges" onClick={(e) => { e.preventDefault(); document.getElementById("recharges")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Recharges and payments</a>. Unused money can be refunded on request: see <a className="link" href={`${COMPANY_URL}/refunds`}>refunds</a>.</p>
        </div>
      )}

      <details className="card" style={{ padding: 16 }}>
        <summary style={{ cursor: "pointer", fontWeight: 700 }}>How the wallet works</summary>
        <ul className="muted" style={{ fontSize: 14, lineHeight: 1.6, margin: "10px 0 0", paddingLeft: 18 }}>
          <li>One wallet for your whole Ralvana account. Social, Reach and Bio all take what you use from it, so you recharge once. Workspaces you help run for someone else use their wallet.</li>
          <li>Ralvana is prepaid. In Social, connecting accounts and team seats are free, and each social account you connect gets its first few posts free, once. Paid work, such as published posts (X posts and videos cost more) and AI credits, is paid from this wallet at the rates on the pricing page.</li>
          <li>Each paid post and AI use comes off the balance the moment it happens, so the balance is always what you have left. Compose shows the price before you post.</li>
          <li>When the balance can&apos;t cover a paid post or AI, it pauses (free posts still go out), and a scheduled post that comes due without enough money waits as &quot;Not published&quot; until you add money and press Retry.</li>
          <li>Nothing is billed later. Each month you get a statement of what was taken, already paid. You never owe more than you added.</li>
          <li>Wallet money never expires while your account is active. Your first payment fixes the wallet&apos;s currency.</li>
        </ul>
      </details>

      {manager && opts && (
        <div id="recharges" className="stack" style={{ gap: 10, scrollMarginTop: 96 }}>
          <span className="label">Recharges and payments</span>
          {history.length === 0 ? <p className="muted" style={{ margin: 0, fontSize: 14 }}>No recharges yet. Each one shows here, wherever it was paid (here or on ralvana.com), with the amount paid and what was added to the wallet.</p> : (
            <div className="table-box">
              <table className="t">
                <thead><tr><th>Date</th><th>For</th><th>Paid on</th><th>Paid</th><th>Added to wallet</th><th>Status</th></tr></thead>
                <tbody>
                  {history.slice(0, 20).map((p) => {
                    const [label, tone] = PAYMENT_STATUS[p.status] ?? [p.status, ""];
                    const bonus = p.creditMinor != null && p.creditMinor > p.amountMinor ? p.creditMinor - p.amountMinor : 0;
                    return (
                      <tr key={p.orderId}>
                        <td>{new Date(p.paidAt ?? p.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</td>
                        <td>{p.description}{p.failure ? <span className="muted"> · {p.failure}</span> : null}</td>
                        <td>{p.paidFrom || <span className="muted">–</span>}</td>
                        <td>{money(p.amountMinor, p.currency)}{p.refundedMinor ? <span className="muted"> · {money(p.refundedMinor, p.currency)} refunded</span> : null}</td>
                        <td>{p.status === "paid" && p.creditMinor != null ? <>{money(p.creditMinor, p.currency)}{bonus ? <span className="muted"> · incl. {money(bonus, p.currency)} bonus</span> : null}</> : <span className="muted">–</span>}</td>
                        <td><span className={`badge ${tone}`}>{label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {footer}
    </div>
  );
}
