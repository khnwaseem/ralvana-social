"use client";
// The workspace wallet (same file in ralvana-frontend and ralvana-social): balance, this month's
// usage, what is still available, recharge with Razorpay (a pack with a bonus or any amount),
// invoices to pay and payment history. Shown on ralvana.com/account/wallet and in Social's
// Settings.
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { fromMajor, money, type Currency } from "@/lib/money";
import { PAYMENT_STATUS, checkout, type Invoice, type Order, type PaymentOptions } from "@/lib/razorpay";

type Props = { workspaceId: string; currency: Currency; manager: boolean; onPaid?: () => void; footer?: React.ReactNode };

export function WalletPanel({ workspaceId, currency, manager, onPaid, footer }: Props) {
  const [opts, setOpts] = useState<PaymentOptions | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const cur = opts?.currency ?? currency;

  const load = useCallback(async () => {
    const [o, i] = await Promise.all([api<PaymentOptions>(`/workspaces/${workspaceId}/payments`), api<{ invoices: Invoice[] }>(`/workspaces/${workspaceId}/invoices`)]);
    setOpts(o); setInvoices(i.invoices);
  }, [workspaceId]);
  useEffect(() => { setOpts(null); setMsg(null); load().catch((e) => setMsg({ ok: false, text: (e as Error).message })); }, [load]);

  const pay = async (key: string, start: () => Promise<Order>, done: string) => {
    setMsg(null); setBusy(key);
    try {
      const r = await checkout(await start());
      if (!r) { setMsg({ ok: false, text: "Payment cancelled. Nothing was charged." }); return; }
      const v = await api<{ status: string }>(`/workspaces/${workspaceId}/payments/verify`, { body: r });
      setMsg({ ok: true, text: v.status === "paid" ? done : "Payment received. It will show here in a minute or two." });
      setAmount("");
      onPaid?.();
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

  return (
    <div className="stack" style={{ gap: 20 }}>
      {msg && <p className={msg.ok ? "notice ok" : "notice"} role="status">{msg.text}</p>}
      {opts?.mode === "test" && <p className="notice">Test mode: payments use Razorpay test keys and no real money moves.</p>}

      <div className="row" style={{ gap: 12, alignItems: "stretch" }}>
        {[
          ["Wallet balance", w ? money(w.balanceMinor, cur) : "…", w?.contract ? `All contract workspaces together: ${money(w.poolMinor ?? 0, cur)}` : "Prepaid: paid posts come from this"],
          ["Used this month", w ? money(w.monthUsageMinor, cur) : "…", "Taken from the wallet on the 1st"],
          ["Available now", w ? money(w.availableMinor, cur) : "…", w?.contract ? "Beyond what your contract includes" : "For new posts and AI this month"],
        ].map(([k, v, note]) => (
          <div key={k} className="card" style={{ flex: "1 1 180px", padding: 16 }}>
            <span className="label">{k}</span>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 4 }}>{v}</div>
            {note && <div className="muted" style={{ fontSize: 12.5 }}>{note}</div>}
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
        <div className="stack" style={{ gap: 10 }}>
          <span className="label">Recharge</span>
          <div className="row" style={{ gap: 12 }}>
            {opts.packs.map((p) => (
              <button key={p.index} className="btn" style={{ flex: "1 1 150px", flexDirection: "column", alignItems: "flex-start", minHeight: 72, padding: "10px 14px" }} disabled={!can} onClick={() => recharge(p.amountMinor, `pack${p.index}`)}>
                <span style={{ fontSize: 18, fontWeight: 800 }}>{busy === `pack${p.index}` ? "Opening…" : money(p.amountMinor, cur)}</span>
                <span className="muted" style={{ fontSize: 12.5 }}>{p.bonusPct ? `+${p.bonusPct}% bonus · get ${money(p.creditMinor, cur)}` : "No bonus"}</span>
              </button>
            ))}
          </div>
          <form className="row" style={{ alignItems: "flex-end" }} onSubmit={(e) => { e.preventDefault(); if (customOk) recharge(customMinor, "custom"); }}>
            <label className="field" style={{ flex: "1 1 200px" }}>Or another amount ({cur})
              <input inputMode="decimal" placeholder={w ? `${money(w.min, cur)} to ${money(w.max, cur)}` : ""} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} disabled={!can} />
            </label>
            <button className="btn primary" disabled={!can || !customOk}>{busy === "custom" ? "Opening…" : "Recharge"}</button>
          </form>
          <p className="muted" style={{ fontSize: 12.5 }}>Paid securely with Razorpay: cards, UPI and netbanking{cur === "INR" ? "" : ", and international cards"}. You get an emailed receipt.</p>
        </div>
      )}

      <details className="card" style={{ padding: 16 }}>
        <summary style={{ cursor: "pointer", fontWeight: 700 }}>How the wallet works</summary>
        <ul className="muted" style={{ fontSize: 14, lineHeight: 1.6, margin: "10px 0 0", paddingLeft: 18 }}>
          <li>Every workspace has its own wallet in its own currency. An agency can keep one per client.</li>
          <li>Ralvana Social is prepaid. Connecting accounts and team seats are free, and each social account you connect gets its first few posts free, once. Paid work, such as published posts (X posts and videos cost more) and AI credits, is paid from this wallet at the rates on the pricing page.</li>
          <li>During the month, &quot;Used this month&quot; grows as you post. When it reaches your wallet balance, new paid posts and AI pause, and a scheduled post that comes due without enough money waits as &quot;Not published&quot; until you add money and press Retry.</li>
          <li>On the 1st, last month&apos;s bill is taken from the wallet and you get an invoice by email. If the wallet didn&apos;t cover it all, pay the rest here.</li>
          <li>Wallet money never expires while the workspace is active. Your first payment fixes the workspace&apos;s currency.</li>
        </ul>
      </details>

      {manager && opts && opts.payments.some((p) => p.status !== "created") && (
        <div className="table-box">
          <table className="t">
            <thead><tr><th>Date</th><th>For</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              {opts.payments.filter((p) => p.status !== "created").slice(0, 20).map((p) => {
                const [label, tone] = PAYMENT_STATUS[p.status] ?? [p.status, ""];
                return (
                  <tr key={p.orderId}>
                    <td>{new Date(p.paidAt ?? p.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</td>
                    <td>{p.description}{p.failure ? <span className="muted"> · {p.failure}</span> : null}</td>
                    <td>{money(p.amountMinor, p.currency)}{p.refundedMinor ? <span className="muted"> · {money(p.refundedMinor, p.currency)} refunded</span> : null}</td>
                    <td><span className={`badge ${tone}`}>{label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {footer}
    </div>
  );
}
