"use client";
// AI captions: write a caption from a few words, or rewrite the one being written, for the networks
// the post goes to. Pick a tone, length, language, hashtags and emojis, and the AI model. The price
// (in AI credits, paid from the wallet) shows before anything runs, and is charged only when the AI
// answers. With several networks it can write one version for each, cut to each network's limit:
// "Use for X" keeps that version as the post's own X text.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { money, type Currency } from "@/lib/money";
import { NETWORK_LABEL, type Network } from "@/lib/social";

type Model = { id: string; label: string; provider: string; note: string; credits: number };
export type AiView = { ready: boolean; defaultModel: string; tasks?: Record<string, string>; repurpose?: Record<string, string>; imageSizes?: Record<string, string>; imageStyles?: string[]; models: Model[]; tones: string[]; lengths: string[]; languages: string[]; limits: Record<Network, number>; currency: string };
type Quote = { credits: number; addMinor: number; currency: string; allowed: boolean; captions: number };
export type AiResult = { network: Network | null; text: string; length: number; limit: number; trimmed: boolean };

const views = new Map<string, Promise<AiView>>();
/** Whether an AI task is switched on for this workspace and has a working model. Off ones stay hidden. */
export const hasAi = (view: AiView | null, task: string) => !!view?.tasks?.[task];
/** The AI settings for a workspace, read once per page. */
export function useAiView(workspaceId: string) {
  const [view, setView] = useState<AiView | null>(null);
  useEffect(() => {
    if (!workspaceId) return;
    if (!views.has(workspaceId)) views.set(workspaceId, api<AiView>(`/social/${workspaceId}/ai`).catch(() => ({ ready: false }) as AiView));
    let live = true;
    views.get(workspaceId)!.then((v) => { if (live) setView(v); });
    return () => { live = false; };
  }, [workspaceId]);
  return view;
}

const TONE_LABEL: Record<string, string> = { friendly: "Friendly", professional: "Professional", playful: "Playful", bold: "Bold", inspiring: "Inspiring", informative: "Informative", witty: "Witty", empathetic: "Caring" };
const LENGTH_LABEL: Record<string, string> = { short: "Short", medium: "Medium", long: "Long" };
const PREFS_KEY = "ralvana-ai-prefs";
type Prefs = { tone: string; length: string; language: string; hashtags: boolean; emojis: boolean; model: string; perNetwork: boolean };
const START: Prefs = { tone: "friendly", length: "medium", language: "auto", hashtags: true, emojis: true, model: "", perNetwork: true };
const readPrefs = (): Prefs => { try { return { ...START, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") }; } catch { return START; } };

type Props = {
  workspaceId: string;
  /** The post's text: rewritten in "Rewrite", and the starting brief in "Write". */
  text: string;
  networks: Network[];
  /** Offer one version per network (Compose). Off in the quick post. */
  variants?: boolean;
  onUse: (text: string) => void;
  onUseFor?: (network: Network, text: string) => void;
  /** Open straight away in "Write new" with this brief (from a special day on the Calendar). */
  startBrief?: string;
};

export function AiCaption({ workspaceId, text, networks, variants = false, onUse, onUseFor, startBrief }: Props) {
  const view = useAiView(workspaceId);
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(START);
  useEffect(() => setPrefs(readPrefs()), []);
  const set = (p: Partial<Prefs>) => setPrefs((cur) => { const next = { ...cur, ...p }; try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* private mode */ } return next; });
  const [action, setAction] = useState<"write" | "rewrite">("write");
  const [brief, setBrief] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteErr, setQuoteErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const [results, setResults] = useState<AiResult[] | null>(null);
  const [used, setUsed] = useState<string>("");
  const [paid, setPaid] = useState("");
  const [nonce, setNonce] = useState(0);

  const nets = [...new Set(networks)];
  const perNetwork = variants && hasAi(view, "variants") && prefs.perNetwork && nets.length > 1;
  // "" is Automatic: the model the admin chose for this task (write, rewrite or one per network).
  const model = view?.models.find((m) => m.id === prefs.model) ? prefs.model : "";
  const source = action === "rewrite" ? text : brief;
  const body = { action, text: source, networks: nets, perNetwork, tone: prefs.tone, length: prefs.length, language: prefs.language, hashtags: prefs.hashtags, emojis: prefs.emojis, model };

  // Start in "Rewrite" when there is already some text.
  const opened = useRef(false);
  // A brief handed over from the Calendar: open in "Write new" with it filled in. Nothing runs until Generate.
  useEffect(() => {
    if (!startBrief || !hasAi(view, "write")) return;
    opened.current = true;
    setBrief(startBrief); setAction("write"); setOpen(true);
  }, [startBrief, view]);
  useEffect(() => {
    if (open && !opened.current) { opened.current = true; setAction((text.trim() && hasAi(view, "rewrite")) || !hasAi(view, "write") ? "rewrite" : "write"); }
  }, [open, text]);

  // The price, worked out by the server as the choices change.
  const key = JSON.stringify(body);
  useEffect(() => {
    if (!open || !view?.ready || !source.trim()) { setQuote(null); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      api<Quote>(`/social/${workspaceId}/ai/quote`, { body: JSON.parse(key), signal: ctrl.signal })
        .then((q) => { setQuote(q); setQuoteErr(""); })
        .catch((e) => { if ((e as Error).name !== "AbortError") { setQuote(null); setQuoteErr((e as Error).message); } });
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [open, view?.ready, key, workspaceId, source, nonce]);

  if (!view || (!hasAi(view, "write") && !hasAi(view, "rewrite"))) return null;
  const cur = (quote?.currency ?? view.currency) as Currency;
  const priceText = quote ? `${quote.credits} AI credit${quote.credits === 1 ? "" : "s"}${quote.addMinor > 0 ? ` · ${money(quote.addMinor, cur)}` : " · free this month"}` : "";

  const generate = async () => {
    setError(""); setNeedMoney(false); setBusy(true); setUsed("");
    try {
      const r = await api<{ captions: AiResult[]; credits: number; chargedMinor: number; currency: string }>(`/social/${workspaceId}/ai/caption`, { body: { ...body, expectCredits: quote?.credits } });
      setResults(r.captions);
      setPaid(`${r.credits} AI credit${r.credits === 1 ? "" : "s"}${r.chargedMinor > 0 ? ` (${money(r.chargedMinor, r.currency as Currency)})` : ""} used`);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError) {
        setNeedMoney(["wallet_low", "wallet_needed", "cap_reached"].includes(e.code));
        // The price went up: show the new one, they press Generate again.
        if (e.code === "ai_price_changed") setNonce((n) => n + 1);
      }
    } finally { setBusy(false); }
  };

  if (!open) {
    return (
      <button type="button" className="btn sm ai-open" onClick={() => setOpen(true)}>
        <Spark /> {text.trim() ? "Rewrite with AI" : "Write with AI"}
      </button>
    );
  }

  return (
    <section className="ai-box stack" aria-label="AI caption">
      <div className="row between">
        <span className="label" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Spark /> AI caption</span>
        <button type="button" className="btn sm" onClick={() => setOpen(false)}>Close</button>
      </div>

      <div className="seg" role="group" aria-label="What to do" style={{ alignSelf: "flex-start" }}>
        <button type="button" aria-pressed={action === "write"} disabled={!hasAi(view, "write")} onClick={() => setAction("write")}>Write new</button>
        <button type="button" aria-pressed={action === "rewrite"} disabled={!text.trim() || !hasAi(view, "rewrite")} onClick={() => setAction("rewrite")} title={text.trim() ? undefined : "Write something first"}>Rewrite mine</button>
      </div>
      {action === "write"
        ? <label className="field">What is the post about?
            <textarea rows={2} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Diwali sale from Friday, 30% off all sweets, link in bio" maxLength={5000} />
          </label>
        : <p className="muted" style={{ fontSize: 13, margin: 0 }}>Rewrites the text above. Facts, prices, dates and links are kept.</p>}

      <div className="ai-grid">
        <label className="field">Tone
          <select value={prefs.tone} onChange={(e) => set({ tone: e.target.value })}>{view.tones.map((t) => <option key={t} value={t}>{TONE_LABEL[t] ?? t}</option>)}</select>
        </label>
        <label className="field">Length
          <select value={prefs.length} onChange={(e) => set({ length: e.target.value })}>{view.lengths.map((l) => <option key={l} value={l}>{LENGTH_LABEL[l] ?? l}</option>)}</select>
        </label>
        <label className="field">Language
          <select value={prefs.language} onChange={(e) => set({ language: e.target.value })}>{view.languages.map((l) => <option key={l} value={l}>{l === "auto" ? "Same as my text" : l}</option>)}</select>
        </label>
        {view.models.length > 0 && <label className="field">AI model
          <select value={model} onChange={(e) => set({ model: e.target.value })}>
            <option value="">Automatic (best for this)</option>
            {view.models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>}
      </div>
      <div className="row" style={{ gap: 18 }}>
        <label className="check"><input type="checkbox" checked={prefs.hashtags} onChange={(e) => set({ hashtags: e.target.checked })} /> Hashtags</label>
        <label className="check"><input type="checkbox" checked={prefs.emojis} onChange={(e) => set({ emojis: e.target.checked })} /> Emojis</label>
        {variants && hasAi(view, "variants") && nets.length > 1 && <label className="check"><input type="checkbox" checked={prefs.perNetwork} onChange={(e) => set({ perNetwork: e.target.checked })} /> One version for each network</label>}
      </div>
      <small className="muted">
        {!nets.length ? "Tick accounts first to fit the caption to their networks." : perNetwork ? `${nets.length} versions: ${nets.map((n) => `${NETWORK_LABEL[n]} (${view.limits[n].toLocaleString()})`).join(", ")}.` : nets.length > 1 ? `One caption that fits ${nets.map((n) => NETWORK_LABEL[n]).join(", ")} (up to ${Math.min(...nets.map((n) => view.limits[n])).toLocaleString()} characters).` : `For ${NETWORK_LABEL[nets[0]]}, up to ${view.limits[nets[0]].toLocaleString()} characters.`}
      </small>

      <div className="row between" style={{ gap: 10 }}>
        <span className="cost-line" style={{ flex: 1 }} role="status">{!source.trim() ? <span className="muted">{action === "write" ? "Say what the post is about." : "Write something to rewrite."}</span> : quote ? <span>Costs <b>{priceText}</b></span> : quoteErr ? <span className="error">{quoteErr}</span> : <span className="muted">Working out the price…</span>}</span>
        <button type="button" className="btn primary" disabled={busy || !quote || !source.trim()} onClick={generate}>{busy ? "Writing…" : results ? "Try again" : "Generate"}</button>
      </div>
      {quote && !quote.allowed && !error && <small className="error">Not enough in your wallet for this. <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></small>}
      {error && <p className="error" role="alert">{error}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}

      {results && (
        <div className="stack" style={{ gap: 10 }} aria-live="polite">
          <small className="muted">{paid}. Charged only because the AI answered.</small>
          {results.map((r, i) => {
            const id = `${r.network ?? "all"}-${i}`;
            return (
              <div key={id} className="ai-result">
                <div className="row between" style={{ gap: 8 }}>
                  <span className="label">{r.network && perNetwork ? NETWORK_LABEL[r.network] : "Caption"}</span>
                  <small className="muted">{r.length.toLocaleString()} / {r.limit.toLocaleString()}{r.trimmed ? " · shortened to fit" : ""}</small>
                </div>
                <p style={{ whiteSpace: "pre-wrap", margin: "6px 0 10px" }}>{r.text}</p>
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn sm" onClick={() => { onUse(r.text); setUsed(id); }}>{used === id ? "Used ✓" : perNetwork ? "Use as main text" : "Use this"}</button>
                  {perNetwork && r.network && onUseFor && <button type="button" className="btn sm" onClick={() => { onUseFor(r.network!, r.text); setUsed(`${id}:for`); }}>{used === `${id}:for` ? "Used ✓" : `Use for ${NETWORK_LABEL[r.network]} only`}</button>}
                </div>
              </div>
            );
          })}
          {perNetwork && onUseFor && <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => { results.forEach((r) => r.network && onUseFor(r.network, r.text)); setUsed("all"); }}>{used === "all" ? "All used ✓" : "Use each for its network"}</button>}
        </div>
      )}
    </section>
  );
}

export const Spark = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
  </svg>
);
