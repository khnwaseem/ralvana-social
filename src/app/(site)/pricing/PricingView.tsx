"use client";
// The public pricing page. Every number comes from the live price book (GET /pricing/social),
// which the team edits in the admin panel. The calculator uses the same maths as the bill.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { CURRENCY_CODES, CURRENCIES, type Currency, money } from "@/lib/money";
import { estimate } from "@/lib/quote";
import { TYPE_LABEL, UNIT_KEYS, VIDEO_UNITS, type Pricing, type Unit } from "@/lib/types";
import { sizeText, videoSummary } from "@/lib/video";
import { SalesForm } from "@/components/SalesForm";
import { PlatformPrices } from "@/components/PlatformPrices";
import { accountUrl, LIVE_PLATFORMS } from "@/lib/site";

// The calculator counts videos as medium ones (the free size up to the medium size); see the price list for the others.
const LIMIT: Record<Unit, number> = { account: 60, post: 5000, ai_credit: 5000, seat: 50, video_m: 500, video_l: 0, video_gb: 0 };
const START: Record<Unit, number> = { account: 6, post: 120, ai_credit: 200, seat: 3, video_m: 4, video_l: 0, video_gb: 0 };
const CALC_UNITS: Unit[] = ["account", "post", "ai_credit", "seat", "video_m"];

export function PricingView() {
  const [cur, setCur] = useState<Currency | null>(null);
  const [p, setP] = useState<Pricing | null>(null);
  const [type, setType] = useState<"personal" | "business">("business");
  const [q, setQ] = useState(START);
  const [error, setError] = useState("");

  // First load: the API picks the currency from where the visitor is. After that, theirs.
  useEffect(() => {
    api<Pricing>(`/pricing/social${cur ? `?currency=${cur}` : ""}`).then((r) => { setP(r); if (!cur) setCur(r.currency); }).catch((e) => setError(e.message));
  }, [cur]);

  const t = p?.accountTypes[type];
  const est = useMemo(() => (t?.allowance && t.rates && t.tiers ? estimate(q, t.allowance, t.rates, t.tiers) : null), [q, t]);

  return (
    <>
      <section className="wrap hero" style={{ paddingBottom: 24 }}>
        <div className="stack" style={{ gap: 18 }}>
          <span className="kicker">Pricing</span>
          <h1>Pay for what<br />you <span className="accent">post</span></h1>
          <p className="lead" style={{ marginTop: 0 }}>No plans and no monthly fees. Connect as many social accounts as you like and invite your team for free. You pay only for the posts that go live{p?.accountTypes.business.welcomePosts ? `, and every account you connect gets its first ${p.accountTypes.business.welcomePosts} posts free` : ""}. A wallet you top up keeps the bill where you want it.</p>
        </div>
      </section>

      <section className="wrap row between" style={{ gap: 16 }}>
        <div className="seg" role="group" aria-label="Currency">
          {CURRENCY_CODES.map((c) => <button key={c} aria-pressed={c === cur} onClick={() => setCur(c)}>{c}</button>)}
        </div>
        <span className="muted" style={{ fontSize: 13 }}>{cur ? `${CURRENCIES[cur].name}. Your currency is fixed after your first payment.` : "Loading prices…"}</span>
      </section>
      {error && <p className="wrap error">{error}</p>}

      {p && cur && (
        <>
          <section className="wrap sec" style={{ paddingTop: 32 }}>
            <div className="grid" style={{ gap: 20, alignItems: "stretch" }}>
              {(["personal", "business"] as const).map((k) => {
                const x = p.accountTypes[k];
                return (
                  <div key={k} className="card stack" style={{ gap: 14, ...(k === "business" ? { background: "var(--midnight)", color: "#fff" } : {}) }}>
                    <span className="kicker" style={k === "business" ? { color: "var(--teal)" } : undefined}>{x.label}</span>
                    <p style={{ fontWeight: 600 }}>{x.who}</p>
                    <div className="stack" style={{ gap: 6 }}>
                      {x.welcomePosts ? (
                        <div className="row between" style={{ fontSize: 14, borderBottom: "1px solid rgba(127,127,127,.3)", paddingBottom: 6 }}>
                          <span>Free posts</span><span className="mono">First {x.welcomePosts} per account</span>
                        </div>
                      ) : null}
                      {UNIT_KEYS.filter((u) => !VIDEO_UNITS.includes(u)).map((u) => (
                        <div key={u} className="row between" style={{ fontSize: 14, borderBottom: "1px solid rgba(127,127,127,.3)", paddingBottom: 6 }}>
                          <span>{p.units[u].label}</span>
                          <span className="mono">{!x.rates?.[u] ? "Free" : `${x.allowance?.[u] ? `${x.allowance[u]} free · then ` : ""}${money(x.rates[u], cur, "rate")}/${p.units[u].per}`}</span>
                        </div>
                      ))}
                      {x.storage && (
                        <div className="row between" style={{ fontSize: 14, borderBottom: "1px solid rgba(127,127,127,.3)", paddingBottom: 6 }}>
                          <span>Media library</span>
                          <span className="mono">{x.storage.freeGb} GB free{(x.rates as Record<string, number> | undefined)?.storage_gb ? ` · then ${money((x.rates as Record<string, number>).storage_gb, cur, "rate")}/GB a month` : ""}</span>
                        </div>
                      )}
                      {(() => {
                        // Tracked links: optional, only when the customer makes one.
                        const r = x.rates as Record<string, number> | undefined;
                        return r?.tracked_link ? (
                          <div className="row between" style={{ fontSize: 14, borderBottom: "1px solid rgba(127,127,127,.3)", paddingBottom: 6 }}>
                            <span>Tracked links (optional)</span>
                            <span className="mono">{money(r.tracked_link, cur, "rate")}/link · {money(r.tracked_click ?? 0, cur, "rate")}/click</span>
                          </div>
                        ) : null;
                      })()}
                      {x.rates && (
                        <div className="stack" style={{ fontSize: 14, borderBottom: "1px solid rgba(127,127,127,.3)", paddingBottom: 6, gap: 2 }}>
                          <span>Videos, on each account</span>
                          {videoSummary(x.rates, x.videoBands, cur).split(" · ").map((l) => <span key={l} className="mono" style={{ fontSize: 13, opacity: 0.85 }}>{l}</span>)}
                        </div>
                      )}
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>{x.features.filter(Boolean).map((f) => <li key={f}>{f}</li>)}</ul>
                    <div style={{ marginTop: "auto" }}><a className={`btn ${k === "business" ? "" : "primary"}`} href={accountUrl("signup", "/dashboard", { type: k, currency: cur })}>Start {x.label} free →</a></div>
                  </div>
                );
              })}
              <div id="enterprise" className="card stack" style={{ gap: 14 }}>
                <span className="kicker">Enterprise</span>
                <p style={{ fontWeight: 600 }}>{p.accountTypes.enterprise.who}</p>
                <p className="muted">A yearly contract with your own rates and included usage, from {money(p.accountTypes.enterprise.minCommitYearlyMinor ?? 0, cur)} a year, paid from a prepaid wallet.</p>
                <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>{p.accountTypes.enterprise.features.filter(Boolean).map((f) => <li key={f}>{f}</li>)}</ul>
                <div style={{ marginTop: "auto" }}><a className="btn primary" href="#talk">Talk to sales →</a></div>
              </div>
            </div>
            {t?.platforms && (
              <div className="stack" style={{ gap: 12, marginTop: 28 }}>
                <div className="row between" style={{ gap: 12 }}>
                  <h2 style={{ margin: 0 }}>Price per platform</h2>
                  <div className="seg" role="group" aria-label="Account type for the platform prices">
                    {(["personal", "business"] as const).map((k) => <button key={k} aria-pressed={k === type} onClick={() => setType(k)}>{TYPE_LABEL[k]}</button>)}
                  </div>
                </div>
                <PlatformPrices platforms={t.platforms} soon={t.platforms.map((p) => p.network).filter((n) => !LIVE_PLATFORMS.some((l) => l.id === n))} currency={cur} free={t.allowance} welcomePosts={t.welcomePosts} video={t.rates ? { rates: t.rates, bands: t.videoBands } : undefined} />
              </div>
            )}
            {t?.tiers?.some((x) => x.pct < 100) && <p className="muted" style={{ fontSize: 13, marginTop: 16 }}>Posts get cheaper as you post more: {t.tiers.map((x) => `${x.pct}% of the rate from post ${x.from.toLocaleString()}`).join(", ")}.</p>}
          </section>

          <section className="wrap sec">
            <div className="sec-h"><h2>Estimate your month</h2>
              <div className="seg" role="group" aria-label="Account type">{(["personal", "business"] as const).map((k) => <button key={k} aria-pressed={k === type} onClick={() => setType(k)}>{TYPE_LABEL[k]}</button>)}</div>
            </div>
            <div className="row" style={{ alignItems: "stretch", gap: 20 }}>
              <div className="card stack" style={{ flex: "2 1 420px", gap: 18 }}>
                {CALC_UNITS.filter((u) => t?.rates?.[u]).map((u) => (
                  <label key={u} className="field">
                    <span className="row between"><span>{p.units[u].label}</span><span className="mono">{q[u].toLocaleString()}</span></span>
                    <input type="range" min={0} max={LIMIT[u]} value={q[u]} onChange={(e) => setQ({ ...q, [u]: Number(e.target.value) })} style={{ border: 0, padding: 0, minHeight: 28 }} />
                    <small>{u === "video_m" && t?.videoBands ? `Videos from ${sizeText(t.videoBands.freeMb)} to ${sizeText(t.videoBands.midMb)}, on each account. Smaller ones are free.` : p.units[u].note}</small>
                  </label>
                ))}
              </div>
              <div className="card stack" style={{ flex: "1 1 280px", background: "var(--blue)", color: "#fff" }}>
                <span className="label" style={{ color: "#E8ECFF" }}>Estimated month · {TYPE_LABEL[type]}</span>
                <div style={{ fontFamily: "var(--display)", fontWeight: 800, fontSize: 48, fontStretch: "125%" }}>{est ? money(est.totalMinor, cur) : "—"}</div>
                {est?.lines.filter((l) => t?.rates?.[l.unit]).map((l) => <div key={l.unit} className="row between" style={{ fontSize: 14 }}><span>{p.units[l.unit].label} · {l.over.toLocaleString()}{t?.allowance?.[l.unit] ? " over free" : ""}</span><span className="mono">{money(l.amountMinor, cur)}</span></div>)}
                <p style={{ fontSize: 13, color: "#E8ECFF", marginTop: "auto" }}>Plus tax where it applies. Connected accounts and team seats are free. X posts cost more because X charges for each one.</p>
              </div>
            </div>
          </section>
        </>
      )}

      <section id="talk" className="wrap sec">
        <div className="sec-h"><h2>Talk to sales</h2><p>Tell us about your team. We reply within one working day with a proposal in your currency.</p></div>
        <SalesForm source="social.ralvana.com/pricing" />
      </section>
    </>
  );
}
