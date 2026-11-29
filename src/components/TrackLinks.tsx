"use client";
// Compose: swap the links in a post for tracked short links, only if the customer chooses to. The
// price shows first (per new link now, per click later, both from the wallet); links already tracked
// are reused for free. Clicks show in Analytics, on the Links page and in client reports.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { money, type Currency } from "@/lib/money";
import { linksIn, makeLinks, priceLine, quoteLinks, swapLinks, type LinkQuote } from "@/lib/links";

export function TrackLinks({ workspaceId, text, onText, canPost = true }: { workspaceId: string; text: string; onText: (t: string) => void; canPost?: boolean }) {
  const urls = linksIn(text);
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState<LinkQuote | null>(null);
  const [quoteErr, setQuoteErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const [done, setDone] = useState("");
  const [nonce, setNonce] = useState(0);
  const key = urls.join("\n");

  useEffect(() => {
    if (!open || !key) { setQuote(null); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      quoteLinks(workspaceId, key.split("\n"), ctrl.signal)
        .then((q) => { setQuote(q); setQuoteErr(""); })
        .catch((e) => { if ((e as Error).name !== "AbortError") { setQuote(null); setQuoteErr((e as Error).message); } });
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [open, key, workspaceId, nonce]);

  if (!canPost || (!urls.length && !done)) return null;
  if (!open) {
    return (
      <button type="button" className="btn sm ai-open" onClick={() => { setOpen(true); setDone(""); }}>
        <LinkIcon /> Track clicks on {urls.length === 1 ? "this link" : `${urls.length} links`}
      </button>
    );
  }
  const cur = (quote?.currency ?? "INR") as Currency;

  const make = async () => {
    if (!quote) return;
    setBusy(true); setError(""); setNeedMoney(false);
    try {
      const r = await makeLinks(workspaceId, urls, quote.addMinor);
      onText(swapLinks(text, r.links));
      const n = r.links.filter(Boolean).length;
      setDone(`${n} short link${n === 1 ? "" : "s"} now in your post. ${r.chargedMinor ? `${money(r.chargedMinor, r.currency as Currency)} from your wallet.` : "Reused, so free."}${r.failed.length ? ` Couldn't track ${r.failed.map((f) => `${f.url} (${f.error})`).join("; ")}.` : ""}`);
      setQuote(null);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError) {
        setNeedMoney(["wallet_low", "wallet_needed", "cap_reached"].includes(e.code));
        if (e.code === "link_price_changed") setNonce((x) => x + 1);
      }
    } finally { setBusy(false); }
  };

  return (
    <section className="ai-box stack" aria-label="Track link clicks">
      <div className="row between">
        <span className="label" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><LinkIcon /> Track link clicks</span>
        <button type="button" className="btn sm" onClick={() => setOpen(false)}>Close</button>
      </div>
      {done && <p className="notice ok" role="status" style={{ margin: 0 }}>{done} <Link className="link" href="/dashboard/links">See your links</Link></p>}
      {urls.length > 0 && <>
        <p className="muted" style={{ fontSize: 14, margin: 0 }}>
          Swap the links in this post for short links that count clicks. You see the clicks in Analytics, on the Links page and in client reports.
        </p>
        <div className="track-price">
          <b>{quote ? priceLine(quote) : "Price"}</b>
          <span className="muted">Paid from your wallet: the link price now, clicks once a day. Reusing a link you already track is free. If the wallet runs empty, your links pause until you add money.</span>
        </div>
        <ul className="track-list">
          {urls.map((u) => {
            const row = quote?.links.find((r) => r.inputs.includes(u));
            return (
              <li key={u}>
                <span className="mono">{u}</span>
                {row ? (row.existing ? <span className="badge teal">Already tracked · free</span> : <span className="badge blue">New · {money(quote!.linkRate, cur, "rate")}</span>) : null}
              </li>
            );
          })}
        </ul>
        <div className="row between" style={{ gap: 10 }}>
          <span className="cost-line" style={{ flex: 1 }} role="status">
            {quote ? (quote.newCount ? <span>Costs <b>{money(quote.addMinor, cur)}</b> now, then {money(quote.clickRate, cur, "rate")} per click</span> : <span>Free: you already track {quote.links.length === 1 ? "this link" : "these links"}</span>)
              : quoteErr ? <span className="error">{quoteErr}</span> : <span className="muted">Working out the price…</span>}
          </span>
          <button type="button" className="btn primary" disabled={busy || !quote || !quote.ready || (!quote.allowed && quote.newCount > 0)} onClick={make}>{busy ? "Making…" : "Make short links"}</button>
        </div>
        {quote && !quote.ready && <small className="error">Tracked links are switched off for a moment. Please try again later.</small>}
        {quote && quote.ready && !quote.allowed && quote.newCount > 0 && !error && <small className="error">Not enough in your wallet for this. <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></small>}
        {error && <p className="error" role="alert">{error}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}
      </>}
    </section>
  );
}

export const LinkIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
  </svg>
);
