"use client";
// Usage & billing: for one month, everything used with what it cost and why, and every wallet
// movement (recharges in, usage out) with the balance after it. Built so anyone can check each
// charge against a post or AI use, and see that it all adds up. Download as CSV, or print to PDF.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, type Currency } from "@/lib/money";
import { NETWORK_LABEL } from "@/lib/social";

type Part = { unit: string; quantity: number; rule: string; free: boolean; amountMinor: number };
type Item = { key: string; at: string; kind: "post" | "ai" | "monthly" | "rounding" | "other"; title: string; detail: string; network: string; postId: string | null; url: string; parts: Part[]; amountMinor: number; free: boolean };
type Movement = { at: string; kind: string; amountMinor: number; balanceAfterMinor: number; title: string; detail: string; items: string[]; paidFrom: string };
type Report = {
  period: string; currency: Currency; periods: string[];
  usage: { totalMinor: number; paidMinor: number; waivedMinor: number; unchargedMinor: number; items: Item[]; paidCount: number; freeCount: number };
  wallet: { openingMinor: number; closingMinor: number; balanceMinor: number; inMinor: number; outMinor: number; rechargesMinor: number; movements: Movement[] };
};

const monthName = (p: string) => new Date(`${p}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const dayKey = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function BillingPage() {
  const { current } = useAuth();
  const w = current!;
  // The wallet is for the team: approvers and viewers (often a client) don't see it.
  const team = ["owner", "admin", "editor"].includes(w.role ?? "");
  const [period, setPeriod] = useState(thisMonth());
  const [r, setR] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [show, setShow] = useState<"all" | "paid" | "free">("all");
  const [only, setOnly] = useState<{ title: string; keys: string[] } | null>(null);

  useEffect(() => {
    let live = true;
    setR(null); setError(""); setOnly(null);
    if (!team) return;
    api<Report>(`/workspaces/${w.id}/wallet/report?period=${period}`).then((x) => live && setR(x)).catch((e) => live && setError((e as Error).message));
    return () => { live = false; };
  }, [w.id, period, team]);

  const items = useMemo(() => {
    if (!r) return [];
    let list = r.usage.items;
    if (only) list = list.filter((i) => only.keys.includes(i.key));
    if (show === "paid") list = list.filter((i) => i.amountMinor > 0);
    if (show === "free") list = list.filter((i) => i.free);
    return [...list].reverse();
  }, [r, show, only]);

  const cur = r?.currency ?? (w.currency as Currency);
  const m = (n: number) => money(n, cur);
  const current_ = period === thisMonth();

  const csv = () => {
    if (!r) return;
    const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
    const rows: (string | number)[][] = [
      [`Ralvana Social usage report, ${w.name}, ${monthName(r.period)}, ${r.currency}`],
      [],
      ["Everything used"],
      ["Date", "What", "Details", "How it was priced", "Free", `Amount (${r.currency})`],
      ...r.usage.items.map((i) => [new Date(i.at).toISOString(), i.title, i.detail, i.parts.map((p) => `${p.rule}${p.amountMinor ? ` = ${m(p.amountMinor)}` : ""}`).join("; "), i.free ? "yes" : "no", (i.amountMinor / 100).toFixed(2)]),
      ["", "Total used", "", "", "", (r.usage.totalMinor / 100).toFixed(2)],
      [],
      ["Wallet"],
      ["Date", "What", "Details", `Money in (${r.currency})`, `Money out (${r.currency})`, `Balance after (${r.currency})`],
      ["", `Balance at the start of ${monthName(r.period)}`, "", "", "", (r.wallet.openingMinor / 100).toFixed(2)],
      ...r.wallet.movements.map((x) => [new Date(x.at).toISOString(), x.title, x.detail, x.amountMinor > 0 ? (x.amountMinor / 100).toFixed(2) : "", x.amountMinor < 0 ? (-x.amountMinor / 100).toFixed(2) : "", (x.balanceAfterMinor / 100).toFixed(2)]),
      ["", current_ ? "Balance now" : `Balance at the end of ${monthName(r.period)}`, "", (r.wallet.inMinor / 100).toFixed(2), (r.wallet.outMinor / 100).toFixed(2), (r.wallet.closingMinor / 100).toFixed(2)],
    ];
    const blob = new Blob(["﻿" + rows.map((x) => x.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ralvana-social-usage-${r.period}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const seeItems = (x: Movement) => {
    setOnly({ title: `${x.title}, ${when(x.at)}`, keys: x.items });
    setShow("all");
    document.getElementById("used")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (!team) return <p className="notice">You are a {w.role}. Usage &amp; billing is for the workspace team (owners, admins and editors).</p>;

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Usage &amp; billing</h1></div>
        <div className="row no-print" style={{ gap: 8, flexWrap: "wrap" }}>
          <select className="input" aria-label="Month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ width: "auto" }}>
            {(r?.periods ?? [period]).map((p) => <option key={p} value={p}>{monthName(p)}</option>)}
          </select>
          <button className="btn sm" onClick={csv} disabled={!r}>Download CSV</button>
          <button className="btn sm" onClick={() => window.print()} disabled={!r}>Download PDF</button>
        </div>
      </div>
      <p className="muted" style={{ marginTop: -8 }}>Every post, video and AI use of {monthName(period)}, what it cost and why, and every rupee into and out of your wallet. Paid work is taken from the wallet the moment it happens.</p>
      {error && <p className="error" role="alert">Couldn&apos;t load the report. {error}</p>}
      {!r && !error && <p className="muted">Loading…</p>}
      {r && (
        <>
          <div className="grid">
            <div className="card stack" style={{ gap: 4 }}>
              <span className="label">Used in {monthName(r.period)}</span>
              <b style={{ fontSize: 28 }}>{m(r.usage.totalMinor)}</b>
              <small className="muted">{r.usage.paidCount} paid · {r.usage.freeCount} free</small>
            </div>
            <div className="card stack" style={{ gap: 4 }}>
              <span className="label">Taken from the wallet</span>
              <b style={{ fontSize: 28 }}>{m(r.usage.paidMinor)}</b>
              <small className="muted">{r.usage.waivedMinor > 0 ? `${m(r.usage.waivedMinor)} the wallet couldn't cover was written off` : "Nothing written off"}{r.usage.unchargedMinor > 0 ? ` · ${m(r.usage.unchargedMinor)} not yet taken` : ""}</small>
            </div>
            <div className="card stack" style={{ gap: 4 }}>
              <span className="label">{current_ ? "Wallet balance now" : `Balance at the end of ${monthName(r.period)}`}</span>
              <b style={{ fontSize: 28 }}>{m(r.wallet.closingMinor)}</b>
              <small className="muted no-print"><Link className="link" href="/dashboard/settings#wallet">Recharge or see recharges</Link></small>
            </div>
          </div>

          <section className="card stack" style={{ gap: 10 }}>
            <h2 style={{ margin: 0 }}>How it adds up</h2>
            <div className="sum-grid">
              <div className="stack" style={{ gap: 6 }}>
                <span className="label">Wallet</span>
                <div className="sum-row"><span>Balance on 1 {monthName(r.period)}</span><b>{m(r.wallet.openingMinor)}</b></div>
                <div className="sum-row"><span>+ Money in (recharges and credit)</span><b>{m(r.wallet.inMinor)}</b></div>
                <div className="sum-row"><span>− Money out (taken for usage)</span><b>{m(r.wallet.outMinor)}</b></div>
                <div className="sum-row total"><span>= {current_ ? "Balance now" : "Balance at month end"}</span><b>{m(r.wallet.closingMinor)}</b></div>
              </div>
              <div className="stack" style={{ gap: 6 }}>
                <span className="label">Usage</span>
                <div className="sum-row"><span>Everything used ({r.usage.items.length} items below)</span><b>{m(r.usage.totalMinor)}</b></div>
                <div className="sum-row"><span>Taken from the wallet</span><b>{m(r.usage.paidMinor)}</b></div>
                {r.usage.waivedMinor > 0 && <div className="sum-row"><span>Written off (never charged)</span><b>{m(r.usage.waivedMinor)}</b></div>}
                {r.usage.unchargedMinor > 0 && <div className="sum-row"><span>Not yet taken</span><b>{m(r.usage.unchargedMinor)}</b></div>}
              </div>
            </div>
            {r.wallet.outMinor !== r.usage.paidMinor && <small className="muted">Money out can differ from this month&apos;s usage when last month&apos;s usage was settled this month, or this month&apos;s next month.</small>}
          </section>

          <section className="card stack" style={{ gap: 10 }}>
            <h2 style={{ margin: 0 }}>Wallet</h2>
            <div className="table-box">
              <table className="t bill-t">
                <thead><tr><th>Date</th><th>What</th><th style={{ textAlign: "right" }}>Money in</th><th style={{ textAlign: "right" }}>Money out</th><th style={{ textAlign: "right" }}>Balance after</th></tr></thead>
                <tbody>
                  <tr><td className="muted">1 {monthName(r.period).split(" ")[0].slice(0, 3)}</td><td className="muted">Balance at the start of the month</td><td /><td /><td style={{ textAlign: "right" }}><b>{m(r.wallet.openingMinor)}</b></td></tr>
                  {r.wallet.movements.map((x, i) => (
                    <tr key={i}>
                      <td style={{ whiteSpace: "nowrap" }}>{when(x.at)}</td>
                      <td>
                        <b style={{ fontWeight: 600 }}>{x.title}</b>
                        {x.detail && <div className="muted" style={{ fontSize: 13 }}>{x.detail}</div>}
                        {x.items.length > 0 && <button className="link no-print" style={{ display: "block", background: "none", border: 0, padding: 0, fontSize: 13, cursor: "pointer", textAlign: "left" }} onClick={() => seeItems(x)}>See {x.items.length === 1 ? "the item" : `the ${x.items.length} items`} →</button>}
                      </td>
                      <td style={{ textAlign: "right", color: "var(--teal-ink)" }}>{x.amountMinor > 0 ? `+${m(x.amountMinor)}` : ""}</td>
                      <td style={{ textAlign: "right" }}>{x.amountMinor < 0 ? `−${m(-x.amountMinor)}` : ""}</td>
                      <td data-label="Balance after" style={{ textAlign: "right" }}>{m(x.balanceAfterMinor)}</td>
                    </tr>
                  ))}
                  {!r.wallet.movements.length && <tr><td colSpan={5} className="muted">No money went in or out of the wallet this month.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>

          <section id="used" className="card stack" style={{ gap: 10, scrollMarginTop: 96 }}>
            <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <h2 style={{ margin: 0 }}>Everything used</h2>
              <div className="seg no-print" role="group" aria-label="Show">
                {(["all", "paid", "free"] as const).map((k) => <button key={k} aria-pressed={show === k} onClick={() => setShow(k)}>{k === "all" ? "All" : k === "paid" ? "Paid" : "Free"}</button>)}
              </div>
            </div>
            {only && <p className="notice no-print" style={{ margin: 0 }}>Showing the {only.keys.length === 1 ? "item" : `${only.keys.length} items`} for “{only.title}”. <button className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={() => setOnly(null)}>Show everything</button></p>}
            <div className="table-box">
              <table className="t bill-t">
                <thead><tr><th>Date</th><th>What</th><th>How it was priced</th><th style={{ textAlign: "right" }}>Amount</th></tr></thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.key}>
                      <td style={{ whiteSpace: "nowrap" }}>{when(i.at)}</td>
                      <td>
                        <b style={{ fontWeight: 600 }}>{i.title}</b>
                        {i.detail && <div className="muted" style={{ fontSize: 13 }}>{i.detail}</div>}
                        {i.kind === "post" && (i.url || i.postId) && (
                          <div className="row no-print" style={{ gap: 10, fontSize: 13 }}>
                            {i.url && <a className="link" href={i.url} target="_blank" rel="noreferrer">View on {NETWORK_LABEL[i.network as keyof typeof NETWORK_LABEL] ?? "the network"} ↗</a>}
                            {i.postId && <Link className="link" href={`/dashboard/calendar?view=day&date=${dayKey(i.at)}`}>In calendar</Link>}
                          </div>
                        )}
                      </td>
                      <td>
                        <ul className="price-parts">
                          {i.parts.map((p, k) => <li key={k}><span>{p.rule}</span>{i.parts.length > 1 && <span>{p.free ? "Free" : m(p.amountMinor)}</span>}</li>)}
                        </ul>
                      </td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>{i.free ? <span className="badge teal">Free</span> : <b>{m(i.amountMinor)}</b>}</td>
                    </tr>
                  ))}
                  {!items.length && <tr><td colSpan={4} className="muted">{r.usage.items.length ? "Nothing matches." : "Nothing used this month yet. Each post that goes live and each AI use shows here, with its price."}</td></tr>}
                </tbody>
                {!only && show === "all" && r.usage.items.length > 0 && <tfoot><tr><td /><td><b>Total used</b></td><td /><td style={{ textAlign: "right" }}><b>{m(r.usage.totalMinor)}</b></td></tr></tfoot>}
              </table>
            </div>
            <small className="muted">Failed or cancelled posts are never charged. Prices are the ones for your account type and currency; see them all on the <Link className="link" href="/pricing">pricing page</Link>.</small>
          </section>
        </>
      )}
    </>
  );
}
