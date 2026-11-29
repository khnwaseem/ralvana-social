"use client";
// Tracked links: every short link the workspace made (from Compose or here), their clicks, and
// pause or start. Making one shows the price first and is paid from the wallet.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePortfolios } from "@/lib/portfolios";
import { canPost } from "@/lib/social";
import { money, type Currency } from "@/lib/money";
import { LinkClicks } from "@/components/LinkClicks";
import { LinkIcon } from "@/components/TrackLinks";
import { STATUS_LABEL, makeLinks, priceLine, quoteLinks, type LinkPrices, type LinkQuote, type TrackedLink } from "@/lib/links";

const PERIODS = [7, 30, 90];
const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const BADGE: Record<string, string> = { active: "teal", paused: "", paused_wallet: "amber", blocked: "dark" };

function MakeLink({ workspaceId, onMade }: { workspaceId: string; onMade: (l: TrackedLink, note: string) => void }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [quote, setQuote] = useState<LinkQuote | null>(null);
  const [quoteErr, setQuoteErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    const u = url.trim();
    if (u.length < 4) { setQuote(null); setQuoteErr(""); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      quoteLinks(workspaceId, [u], ctrl.signal).then((q) => { setQuote(q); setQuoteErr(""); })
        .catch((e) => { if ((e as Error).name !== "AbortError") { setQuote(null); setQuoteErr((e as Error).message); } });
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [url, workspaceId, nonce]);
  const cur = (quote?.currency ?? "INR") as Currency;
  const existing = quote?.links[0]?.existing;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote) return;
    setBusy(true); setError(""); setNeedMoney(false);
    try {
      const r = await makeLinks(workspaceId, [url.trim()], quote.addMinor, title);
      const l = r.links[0];
      if (!l) throw new Error(r.failed[0]?.error ?? "That link couldn't be tracked.");
      onMade(l, r.created ? `Made ${l.shortUrl}. ${money(r.chargedMinor, r.currency as Currency)} from your wallet.` : `You already track this link: ${l.shortUrl}. Free to reuse.`);
      setUrl(""); setTitle(""); setQuote(null);
    } catch (err) {
      setError((err as Error).message);
      if (err instanceof ApiError) {
        setNeedMoney(["wallet_low", "wallet_needed", "cap_reached"].includes(err.code));
        if (err.code === "link_price_changed") setNonce((n) => n + 1);
      }
    } finally { setBusy(false); }
  };
  return (
    <form className="card stack" onSubmit={submit} aria-label="Make a tracked link">
      <h2 style={{ display: "flex", gap: 8, alignItems: "center" }}><LinkIcon /> Make a tracked link</h2>
      <div className="grid2" style={{ gap: 12 }}>
        <label className="field">Link to track
          <input className="input" style={{ width: "100%" }} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourshop.com/diwali-sale" maxLength={2000} required />
        </label>
        <label className="field">Name (optional)
          <input className="input" style={{ width: "100%" }} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Diwali sale" maxLength={120} />
        </label>
      </div>
      <div className="row between" style={{ gap: 10 }}>
        <span className="cost-line" style={{ flex: 1 }} role="status">
          {!url.trim() ? <span className="muted">Paste a link to see the price.</span>
            : quote ? (existing ? <span>Free: you already track this link ({existing.shortUrl})</span> : <span>Costs <b>{money(quote.addMinor, cur)}</b> now, then {money(quote.clickRate, cur, "rate")} per click</span>)
            : quoteErr ? <span className="error">{quoteErr}</span> : <span className="muted">Working out the price…</span>}
        </span>
        <button className="btn primary" disabled={busy || !quote || !quote.ready || (!quote.allowed && !existing)}>{busy ? "Making…" : existing ? "Use it" : "Make link"}</button>
      </div>
      {quote && !quote.ready && <small className="error">Tracked links are switched off for a moment. Please try again later.</small>}
      {quote && quote.ready && !quote.allowed && !existing && !error && <small className="error">Not enough in your wallet for this. <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></small>}
      {error && <p className="error" role="alert">{error}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}
    </form>
  );
}

export default function LinksPage() {
  const { current } = useAuth();
  const w = current!;
  const { selected } = usePortfolios();
  const portfolioId = selected?.id ?? "";
  const [days, setDays] = useState(30);
  const [list, setList] = useState<TrackedLink[] | null>(null);
  const [prices, setPrices] = useState<LinkPrices | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState("");
  const [statsKey, setStatsKey] = useState(0);
  const poster = canPost(w.role);

  const load = useCallback(async () => {
    try {
      const r = await api<{ links: TrackedLink[]; prices: LinkPrices }>(`/social/${w.id}/links${portfolioId ? `?portfolioId=${encodeURIComponent(portfolioId)}` : ""}`);
      setList(r.links); setPrices(r.prices);
    } catch (e) { setError((e as Error).message); }
  }, [w.id, portfolioId]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (l: TrackedLink) => {
    setBusy(l.code); setError(""); setNote("");
    try {
      const r = await api<{ link: TrackedLink }>(`/social/${w.id}/links/${l.code}`, { method: "PATCH", body: { active: l.status !== "active" } });
      setList((x) => x?.map((y) => (y.code === l.code ? r.link : y)) ?? null);
      setNote(r.link.status === "active" ? `${r.link.shortUrl} is working again.` : `${r.link.shortUrl} is paused. People who open it see a short "paused" page, and no clicks are charged.`);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(""); }
  };
  const copy = async (s: string) => { try { await navigator.clipboard.writeText(s); setCopied(s); setTimeout(() => setCopied(""), 1500); } catch { /* no clipboard */ } };
  const walletPaused = list?.some((l) => l.status === "paused_wallet");

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{selected ? selected.name : w.name}</span><h1>Links</h1></div>
        <div className="seg" role="group" aria-label="Period">
          {PERIODS.map((p) => <button key={p} aria-pressed={days === p} onClick={() => setDays(p)}>{p} days</button>)}
        </div>
      </div>
      <p className="muted" style={{ maxWidth: "70ch" }}>
        Short links that count how many people click the links in your posts. You choose which links to track, in Compose or below.
        {prices && <> <b className="ink">{priceLine(prices)}</b>, paid from your wallet. Reusing a link you already track is free.</>}
      </p>
      {walletPaused && <p className="notice" role="alert">Some links are paused because your wallet is empty. They start again by themselves when you <Link className="link" href="/dashboard/settings#wallet">add money</Link>.</p>}
      {prices && !prices.ready && <p className="notice">Tracked links are switched off for a moment. Your links keep working; making new ones will be back soon.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {note && <p className="notice ok" role="status">{note}</p>}

      {poster && <MakeLink workspaceId={w.id} onMade={(l, msg) => { setNote(msg); setList((x) => [l, ...(x ?? []).filter((y) => y.code !== l.code)]); setStatsKey((k) => k + 1); }} />}

      <LinkClicks key={statsKey} workspaceId={w.id} days={days} portfolioId={portfolioId} />

      <section className="card stack">
        <h2>Your tracked links</h2>
        {!list ? <p className="muted">Loading…</p> : !list.length ? (
          <p className="muted">No tracked links yet. Paste a link above, or press <b>Track clicks</b> under the text in <Link className="link" href="/dashboard/compose">Compose</Link>.</p>
        ) : (
          <div className="table-box">
            <table className="t">
              <thead><tr><th>Link</th><th>Goes to</th><th style={{ textAlign: "right" }}>Clicks</th><th>Status</th><th /></tr></thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l.code}>
                    <td>
                      <b>{l.title || l.host}</b>
                      <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        <span className="mono" style={{ fontSize: 13 }}>{l.shortUrl.replace(/^https:\/\//, "")}</span>
                        <button type="button" className="btn sm" style={{ padding: "1px 8px" }} onClick={() => copy(l.shortUrl)}>{copied === l.shortUrl ? "Copied" : "Copy"}</button>
                      </div>
                      <div className="muted" style={{ fontSize: 12 }}>Made {fmt(l.createdAt)}{l.createdByName ? ` by ${l.createdByName}` : ""}{l.postIds.length ? ` · in ${l.postIds.length} post${l.postIds.length === 1 ? "" : "s"}` : ""}</div>
                    </td>
                    <td><a className="link mono" href={l.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, wordBreak: "break-all" }}>{l.url.replace(/^https?:\/\//, "").slice(0, 60)}</a></td>
                    <td className="mono" style={{ textAlign: "right", fontWeight: 700 }}>{l.clicks.toLocaleString()}</td>
                    <td><span className={`badge ${BADGE[l.status] ?? ""}`}>{STATUS_LABEL[l.status] ?? l.status}</span></td>
                    <td>{poster && (l.status === "active" || l.status === "paused") && <button type="button" className="btn sm" disabled={busy === l.code} onClick={() => toggle(l)}>{l.status === "active" ? "Pause" : "Start"}</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <small className="muted">Clicks here are all-time, updated once a day for billing. The chart above updates every few minutes.</small>
      </section>
    </>
  );
}
