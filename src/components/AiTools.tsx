"use client";
// The other AI tasks: hashtag ideas, alt text, translate and repurpose in Compose; reply suggestions
// and weekly ideas on the AI helper page; a plain-words summary and best times on Analytics.
// Each one shows only when it is switched on for the workspace and has a working model (hasAi). The
// price in AI credits shows first, and is charged from the wallet only when the AI answers.
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { money, type Currency } from "@/lib/money";
import { NETWORK_LABEL, type Network } from "@/lib/social";
import { Spark, hasAi, useAiView, type AiView } from "@/components/AiCaption";
import { mediaPreview } from "@/lib/calendar";

type Quote = { credits: number; addMinor: number; currency: string; allowed: boolean };
type Paid = { credits: number; chargedMinor: number; currency: string };

/** Price first (as `body` changes), then run. `path` is the task's URL name, like "hashtags". */
export function useAiTask<T>(workspaceId: string, path: string, body: Record<string, unknown>, active: boolean) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteErr, setQuoteErr] = useState("");
  // "ai_not_enough_data" and the like: a reason it can't run yet, shown as a hint, not an error.
  const [quoteCode, setQuoteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const [paid, setPaid] = useState("");
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify(body);
  useEffect(() => {
    if (!active) { setQuote(null); setQuoteErr(""); setQuoteCode(""); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      api<Quote>(`/social/${workspaceId}/ai/${path}/quote`, { body: JSON.parse(key), signal: ctrl.signal })
        .then((q) => { setQuote(q); setQuoteErr(""); setQuoteCode(""); })
        .catch((e) => { if ((e as Error).name !== "AbortError") { setQuote(null); setQuoteErr((e as Error).message); setQuoteCode(e instanceof ApiError ? e.code : ""); } });
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [active, key, workspaceId, path, nonce]);

  const run = async (): Promise<(T & Paid) | null> => {
    setError(""); setNeedMoney(false); setBusy(true);
    try {
      const r = await api<T & Paid>(`/social/${workspaceId}/ai/${path}`, { body: { ...JSON.parse(key), expectCredits: quote?.credits } });
      setPaid(`${r.credits} AI credit${r.credits === 1 ? "" : "s"}${r.chargedMinor > 0 ? ` (${money(r.chargedMinor, r.currency as Currency)})` : ""} used`);
      return r;
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError) {
        setNeedMoney(["wallet_low", "wallet_needed", "cap_reached"].includes(e.code));
        if (e.code === "ai_price_changed") setNonce((n) => n + 1);
      }
      return null;
    } finally { setBusy(false); }
  };
  const priceText = quote ? `${quote.credits} AI credit${quote.credits === 1 ? "" : "s"}${quote.addMinor > 0 ? ` · ${money(quote.addMinor, quote.currency as Currency)}` : ""}` : "";
  const notYet = quoteCode === "ai_not_enough_data";
  return { quote, quoteErr, notYet, priceText, run, busy, error, needMoney, paid };
}

/** The price line, the Generate button and any error. */
function RunRow({ t, ready, hint, label = "Generate", busyLabel = "Working…", onRun }: { t: ReturnType<typeof useAiTask>; ready: boolean; hint: string; label?: string; busyLabel?: string; onRun: () => void }) {
  return (
    <>
      <div className="row between" style={{ gap: 10 }}>
        <span className="cost-line" style={{ flex: 1 }} role="status">{!ready ? <span className="muted">{hint}</span> : t.quote ? <span>Costs <b>{t.priceText}</b></span> : t.notYet ? <span className="muted">{t.quoteErr}</span> : t.quoteErr ? <span className="error">{t.quoteErr}</span> : <span className="muted">Working out the price…</span>}</span>
        <button type="button" className="btn primary" disabled={t.busy || !t.quote || !ready} onClick={onRun}>{t.busy ? busyLabel : label}</button>
      </div>
      {t.quote && !t.quote.allowed && !t.error && <small className="error">Not enough in your wallet for this. <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></small>}
      {t.error && <p className="error" role="alert">{t.error}{t.needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}
    </>
  );
}

function Box({ title, onClose, children }: { title: string; onClose?: () => void; children: React.ReactNode }) {
  return (
    <section className="ai-box stack" aria-label={title}>
      <div className="row between">
        <span className="label" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><Spark /> {title}</span>
        {onClose && <button type="button" className="btn sm" onClick={onClose}>Close</button>}
      </div>
      {children}
    </section>
  );
}

const copy = (s: string) => navigator.clipboard?.writeText(s).catch(() => null);
function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="btn sm" onClick={() => { copy(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? "Copied ✓" : "Copy"}</button>;
}

// ---------- Compose: one row of AI tools under the text ----------
type Tool = "hashtags" | "translate" | "repurpose";
export function ComposeAiTools({ workspaceId, text, networks, onText }: { workspaceId: string; text: string; networks: Network[]; onText: (t: string) => void }) {
  const view = useAiView(workspaceId);
  const [open, setOpen] = useState<Tool | null>(null);
  const tools = ([["hashtags", "Hashtag ideas"], ["translate", "Translate"], ["repurpose", "Repurpose"]] as [Tool, string][]).filter(([k]) => hasAi(view, k));
  if (!tools.length || !view) return null;
  return (
    <div className="stack" style={{ gap: 10 }}>
      {!open && (
        <div className="row" style={{ gap: 8 }}>
          {tools.map(([k, l]) => <button key={k} type="button" className="btn sm ai-open" onClick={() => setOpen(k)}><Spark /> {l}</button>)}
        </div>
      )}
      {open === "hashtags" && <Hashtags workspaceId={workspaceId} text={text} networks={networks} onAdd={(tag) => onText(`${text.trimEnd()}${/\s#\S+$/.test(text.trimEnd()) ? " " : "\n\n"}${tag}`)} onClose={() => setOpen(null)} />}
      {open === "translate" && <Translate view={view} workspaceId={workspaceId} text={text} networks={networks} onUse={onText} onClose={() => setOpen(null)} />}
      {open === "repurpose" && <Repurpose view={view} workspaceId={workspaceId} text={text} networks={networks} onUse={onText} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Hashtags({ workspaceId, text, networks, onAdd, onClose }: { workspaceId: string; text: string; networks: Network[]; onAdd: (tag: string) => void; onClose: () => void }) {
  const t = useAiTask<{ hashtags: string[] }>(workspaceId, "hashtags", { text, networks }, !!text.trim());
  const [tags, setTags] = useState<string[] | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const inText = (tag: string) => added.includes(tag) || new RegExp(`(^|\\s)${tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`, "iu").test(text);
  return (
    <Box title="Hashtag ideas" onClose={onClose}>
      <RunRow t={t} ready={!!text.trim()} hint="Write the post first, then get hashtags for it." label={tags ? "More ideas" : "Get hashtags"} busyLabel="Thinking…" onRun={async () => { const r = await t.run(); if (r) setTags(r.hashtags); }} />
      {tags && (
        <div className="stack" style={{ gap: 8 }} aria-live="polite">
          <small className="muted">{t.paid}. Tap a hashtag to add it to the post.</small>
          <div className="row" style={{ gap: 6 }}>
            {tags.map((tag) => <button key={tag} type="button" className="chip-btn" aria-pressed={inText(tag)} disabled={inText(tag)} onClick={() => { onAdd(tag); setAdded((a) => [...a, tag]); }}>{tag}</button>)}
          </div>
          <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} disabled={tags.every(inText)} onClick={() => { const rest = tags.filter((x) => !inText(x)); onAdd(rest.join(" ")); setAdded((a) => [...a, ...rest]); }}>Add all</button>
        </div>
      )}
    </Box>
  );
}

const PICK_LANGS = ["Hindi", "Arabic", "Urdu", "Spanish", "French", "German", "Portuguese", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Indonesian", "Turkish", "Japanese", "Chinese (Simplified)"];
function Translate({ view, workspaceId, text, networks, onUse, onClose }: { view: AiView; workspaceId: string; text: string; networks: Network[]; onUse: (t: string) => void; onClose: () => void }) {
  const all = view.languages.filter((l) => l !== "auto");
  const [langs, setLangs] = useState<string[]>(["Hindi"]);
  const [more, setMore] = useState("");
  const t = useAiTask<{ translations: { language: string; text: string; length: number; limit: number; trimmed: boolean }[] }>(workspaceId, "translate", { text, languages: langs, networks }, !!text.trim() && langs.length > 0);
  const [out, setOut] = useState<{ language: string; text: string; length: number; limit: number; trimmed: boolean }[] | null>(null);
  const toggle = (l: string) => setLangs((x) => (x.includes(l) ? x.filter((y) => y !== l) : x.length >= 5 ? x : [...x, l]));
  const shown = [...new Set([...PICK_LANGS.filter((l) => all.includes(l)), ...langs])];
  return (
    <Box title="Translate" onClose={onClose}>
      <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
        <legend className="label">Into (up to 5)</legend>
        <div className="row" style={{ gap: 6 }}>
          {shown.map((l) => <button key={l} type="button" className="chip-btn" aria-pressed={langs.includes(l)} onClick={() => toggle(l)}>{l}</button>)}
          <select aria-label="Another language" className="input" value={more} onChange={(e) => { if (e.target.value) toggle(e.target.value); setMore(""); }} style={{ width: "auto", minWidth: 150 }}>
            <option value="">More languages…</option>
            {all.filter((l) => !shown.includes(l)).map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </fieldset>
      <RunRow t={t} ready={!!text.trim() && langs.length > 0} hint={!text.trim() ? "Write the post first." : "Pick a language."} label="Translate" busyLabel="Translating…" onRun={async () => { const r = await t.run(); if (r) setOut(r.translations); }} />
      {out && (
        <div className="stack" style={{ gap: 10 }} aria-live="polite">
          <small className="muted">{t.paid}. Charged only because the AI answered.</small>
          {out.map((r) => (
            <div key={r.language} className="ai-result">
              <div className="row between" style={{ gap: 8 }}><span className="label">{r.language}</span>{networks.length > 0 && <small className="muted">{r.length.toLocaleString()} / {r.limit.toLocaleString()}{r.trimmed ? " · shortened to fit" : ""}</small>}</div>
              <p style={{ whiteSpace: "pre-wrap", margin: "6px 0 10px" }}>{r.text}</p>
              <div className="row" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => onUse(r.text)}>Use this</button><button type="button" className="btn sm" onClick={() => onUse(`${text.trimEnd()}\n\n${r.text}`)}>Add below mine</button><CopyBtn text={r.text} /></div>
            </div>
          ))}
        </div>
      )}
    </Box>
  );
}

type Script = { hook: string; scenes: { say: string; show: string }[]; cta: string };
type Fit = { text: string; length: number; limit: number; trimmed: boolean };
const scriptText = (s: Script) => [`Hook: ${s.hook}`, ...s.scenes.map((x, i) => `Scene ${i + 1}: ${x.say}${x.show ? ` [Show: ${x.show}]` : ""}`), s.cta && `End: ${s.cta}`].filter(Boolean).join("\n");
function Repurpose({ view, workspaceId, text, networks, onUse, onClose }: { view: AiView; workspaceId: string; text: string; networks: Network[]; onUse: (t: string) => void; onClose: () => void }) {
  const formats = view.repurpose ?? { thread: "A thread", short: "A short caption", video_script: "A short video script" };
  const [format, setFormat] = useState("thread");
  const [src, setSrc] = useState(text);
  const threadNet: Network = networks.includes("bluesky") && !networks.includes("x") ? "bluesky" : "x";
  const net = format === "thread" ? threadNet : networks.length ? networks.reduce((a, b) => (view.limits[b] < view.limits[a] ? b : a)) : undefined;
  const t = useAiTask<{ posts?: Fit[]; script?: Script } & Partial<Fit>>(workspaceId, "repurpose", { text: src, format, network: net }, !!src.trim());
  const [out, setOut] = useState<({ posts?: Fit[]; script?: Script } & Partial<Fit>) | null>(null);
  return (
    <Box title="Repurpose a long post" onClose={onClose}>
      <label className="field">The long post or article
        <textarea className="input" rows={5} value={src} onChange={(e) => setSrc(e.target.value)} maxLength={20000} placeholder="Paste a blog post, newsletter or long caption" />
      </label>
      <div className="seg" role="group" aria-label="Turn it into" style={{ alignSelf: "flex-start" }}>
        {Object.entries(formats).map(([k, l]) => <button key={k} type="button" aria-pressed={format === k} onClick={() => { setFormat(k); setOut(null); }}>{l}</button>)}
      </div>
      {format === "thread" && <small className="muted">A thread for {NETWORK_LABEL[threadNet]}, each post within its {view.limits[threadNet]} characters.</small>}
      <RunRow t={t} ready={!!src.trim()} hint="Paste the long post first." label="Repurpose" busyLabel="Working…" onRun={async () => { const r = await t.run(); if (r) setOut(r); }} />
      {out && (
        <div className="stack" style={{ gap: 10 }} aria-live="polite">
          <small className="muted">{t.paid}. Charged only because the AI answered.</small>
          {out.posts && out.posts.map((p, i) => (
            <div key={i} className="ai-result">
              <div className="row between" style={{ gap: 8 }}><span className="label">Post {i + 1} of {out.posts!.length}</span><small className="muted">{p.length} / {p.limit}{p.trimmed ? " · shortened to fit" : ""}</small></div>
              <p style={{ whiteSpace: "pre-wrap", margin: "6px 0 10px" }}>{p.text}</p>
              <div className="row" style={{ gap: 8 }}>{i === 0 && <button type="button" className="btn sm" onClick={() => onUse(p.text)}>Use as this post</button>}<CopyBtn text={p.text} /></div>
            </div>
          ))}
          {out.posts && <div><CopyBtn text={out.posts.map((p) => p.text).join("\n\n")} /> <small className="muted">copies the whole thread</small></div>}
          {out.text && (
            <div className="ai-result">
              <p style={{ whiteSpace: "pre-wrap", margin: "0 0 10px" }}>{out.text}</p>
              <div className="row" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => onUse(out.text!)}>Use this</button><CopyBtn text={out.text} /></div>
            </div>
          )}
          {out.script && (
            <div className="ai-result stack" style={{ gap: 8 }}>
              <p style={{ margin: 0 }}><b>Hook (first 3 seconds):</b> {out.script.hook}</p>
              <ol style={{ margin: 0, paddingLeft: 20 }}>{out.script.scenes.map((x, i) => <li key={i}><b>Say:</b> {x.say}{x.show && <><br /><span className="muted"><b>Show:</b> {x.show}</span></>}</li>)}</ol>
              {out.script.cta && <p style={{ margin: 0 }}><b>End with:</b> {out.script.cta}</p>}
              <div><CopyBtn text={scriptText(out.script)} /></div>
            </div>
          )}
        </div>
      )}
    </Box>
  );
}

// ---------- Alt text: a button next to an alt text field ----------
export function AiAltButton({ workspaceId, mediaId, network, postText, onUse }: { workspaceId: string; mediaId?: string; network: "bluesky" | "x" | "pinterest" | "threads" | "mastodon" | "tumblr"; postText: string; onUse: (alt: string) => void }) {
  const view = useAiView(workspaceId);
  const [open, setOpen] = useState(false);
  const t = useAiTask<{ altText: string }>(workspaceId, "alt-text", { mediaId, network, text: postText.slice(0, 2000) }, open && !!mediaId);
  if (!hasAi(view, "alt_text") || !mediaId) return null;
  if (!open) return <button type="button" className="btn sm ai-open" onClick={() => setOpen(true)}><Spark /> Describe with AI</button>;
  return (
    <div className="ai-box stack" style={{ gap: 8, padding: 10 }}>
      <RunRow t={t} ready hint="" label="Describe the image" busyLabel="Looking…" onRun={async () => { const r = await t.run(); if (r) { onUse(r.altText); setOpen(false); } }} />
      <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}

/** "Create with AI": an image made from a description, saved to the workspace like an upload. */
export function AiImageButton({ workspaceId, postText, onUse }: { workspaceId: string; postText: string; onUse: (img: { id: string; preview: string }) => void }) {
  const view = useAiView(workspaceId);
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState("square");
  const [style, setStyle] = useState("");
  const t = useAiTask<{ mediaId: string; url: string }>(workspaceId, "image", { prompt, size, ...(style ? { style } : {}) }, open && !!prompt.trim());
  if (!hasAi(view, "image")) return null;
  if (!open) return <button type="button" className="btn ai-open" style={{ alignSelf: "flex-start" }} onClick={() => { setPrompt((p) => p || postText.slice(0, 300)); setOpen(true); }}><Spark /> Create with AI</button>;
  return (
    <Box title="Create an image with AI" onClose={() => setOpen(false)}>
      <label className="field">Describe the image<textarea className="input" rows={3} value={prompt} maxLength={2000} onChange={(e) => setPrompt(e.target.value)} placeholder="A tray of colourful Diwali sweets on a brass plate, warm evening light" /></label>
      <div className="ai-grid">
        <label className="field">Shape<select className="input" value={size} onChange={(e) => setSize(e.target.value)}>{Object.entries(view?.imageSizes ?? { square: "Square (1:1)" }).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field">Style<select className="input" value={style} onChange={(e) => setStyle(e.target.value)}><option value="">Any</option>{(view?.imageStyles ?? []).map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</select></label>
      </div>
      <small className="muted">Check the image before you post it. AI images can get details, hands and any text wrong.</small>
      <RunRow t={t} ready={!!prompt.trim()} hint="Describe the image first." label="Create the image" busyLabel="Creating… (up to a minute)" onRun={async () => { const r = await t.run(); if (r) { onUse({ id: r.mediaId, preview: mediaPreview(r.mediaId) }); setOpen(false); } }} />
    </Box>
  );
}

// ---------- AI helper page: replies and weekly ideas ----------
export function RepliesTool({ workspaceId }: { workspaceId: string }) {
  const view = useAiView(workspaceId);
  const [comment, setComment] = useState("");
  const [post, setPost] = useState("");
  const [network, setNetwork] = useState<Network | "">("");
  const [tone, setTone] = useState("friendly");
  const t = useAiTask<{ replies: string[] }>(workspaceId, "replies", { comment, post, ...(network ? { network } : {}), tone }, !!comment.trim());
  const [out, setOut] = useState<string[] | null>(null);
  if (!view || !hasAi(view, "replies")) return null;
  return (
    <Box title="Reply to a comment">
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>Paste a comment someone left on your post. You get three replies to pick from, edit and post yourself.</p>
      <label className="field">The comment<textarea className="input" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={2000} placeholder="Loved the kaju katli! Do you deliver to Gachibowli?" /></label>
      <label className="field">Your post (optional, helps the reply fit)<textarea className="input" rows={2} value={post} maxLength={5000} onChange={(e) => setPost(e.target.value)} /></label>
      <div className="ai-grid">
        <label className="field">Network<select className="input" value={network} onChange={(e) => setNetwork(e.target.value as Network | "")}><option value="">Any</option>{(Object.keys(NETWORK_LABEL) as Network[]).map((n) => <option key={n} value={n}>{NETWORK_LABEL[n]}</option>)}</select></label>
        <label className="field">Tone<select className="input" value={tone} onChange={(e) => setTone(e.target.value)}>{view.tones.map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</select></label>
      </div>
      <RunRow t={t} ready={!!comment.trim()} hint="Paste the comment first." label="Suggest replies" busyLabel="Writing…" onRun={async () => { const r = await t.run(); if (r) setOut(r.replies); }} />
      {out && (
        <div className="stack" style={{ gap: 10 }} aria-live="polite">
          <small className="muted">{t.paid}. Charged only because the AI answered.</small>
          {out.map((r, i) => <div key={i} className="ai-result"><p style={{ whiteSpace: "pre-wrap", margin: "0 0 10px" }}>{r}</p><CopyBtn text={r} /></div>)}
        </div>
      )}
    </Box>
  );
}

/** "Suggest an answer": three AI answers to a review or comment; picking one puts it in the box to edit. */
export function AiReplyButton({ workspaceId, comment, network, onUse }: { workspaceId: string; comment: string; network?: Network; onUse: (text: string) => void }) {
  const view = useAiView(workspaceId);
  const [open, setOpen] = useState(false);
  const [out, setOut] = useState<string[] | null>(null);
  const t = useAiTask<{ replies: string[] }>(workspaceId, "replies", { comment: comment.slice(0, 2000) || "(a star rating without text)", ...(network ? { network } : {}), tone: "friendly" }, open);
  if (!view || !hasAi(view, "replies")) return null;
  if (!open) return <button type="button" className="btn sm ai-open" style={{ alignSelf: "flex-start" }} onClick={() => setOpen(true)}><Spark /> Suggest an answer</button>;
  return (
    <div className="ai-box stack" style={{ gap: 8, padding: 10 }}>
      {!out && <RunRow t={t} ready hint="" label="Suggest answers" busyLabel="Writing…" onRun={async () => { const r = await t.run(); if (r) setOut(r.replies); }} />}
      {out && out.map((r, i) => <div key={i} className="ai-result"><p style={{ whiteSpace: "pre-wrap", margin: "0 0 8px" }}>{r}</p><button type="button" className="btn sm" onClick={() => { onUse(r); setOpen(false); setOut(null); }}>Use this</button></div>)}
      <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => { setOpen(false); setOut(null); }}>Cancel</button>
    </div>
  );
}

type Idea = { day: string; title: string; format: string; caption: string };
export function IdeasTool({ workspaceId, onUse }: { workspaceId: string; onUse: (caption: string) => void }) {
  const view = useAiView(workspaceId);
  const [about, setAbout] = useState("");
  const [goal, setGoal] = useState("");
  const [nets, setNets] = useState<Network[]>([]);
  useEffect(() => { try { setAbout(localStorage.getItem("ralvana-ai-about") ?? ""); } catch { /* private mode */ } }, []);
  const t = useAiTask<{ ideas: Idea[] }>(workspaceId, "ideas", { about, goal, networks: nets, count: 7 }, true);
  const [out, setOut] = useState<Idea[] | null>(null);
  if (!view || !hasAi(view, "ideas")) return null;
  return (
    <Box title="Weekly content ideas">
      <p className="muted" style={{ margin: 0, fontSize: 14 }}>A week of post ideas with captions to edit, in your voice. The AI also reads your recent posts so it doesn&apos;t repeat them.</p>
      <label className="field">About the business<textarea className="input" rows={3} value={about} maxLength={1500} onChange={(e) => { setAbout(e.target.value); try { localStorage.setItem("ralvana-ai-about", e.target.value); } catch { /* private mode */ } }} placeholder="A family sweet shop in Hyderabad. Fresh mithai daily, delivery across the city." /></label>
      <label className="field">This week&apos;s goal (optional)<input className="input" value={goal} maxLength={300} onChange={(e) => setGoal(e.target.value)} placeholder="More Diwali gift box orders" /></label>
      <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
        <legend className="label">For</legend>
        <div className="row" style={{ gap: 6 }}>{(Object.keys(NETWORK_LABEL) as Network[]).map((n) => <button key={n} type="button" className="chip-btn" aria-pressed={nets.includes(n)} onClick={() => setNets((x) => (x.includes(n) ? x.filter((y) => y !== n) : [...x, n]))}>{NETWORK_LABEL[n]}</button>)}</div>
      </fieldset>
      <RunRow t={t} ready hint="" label={out ? "New ideas" : "Get ideas"} busyLabel="Planning…" onRun={async () => { const r = await t.run(); if (r) setOut(r.ideas); }} />
      {out && (
        <div className="stack" style={{ gap: 10 }} aria-live="polite">
          <small className="muted">{t.paid}. Charged only because the AI answered.</small>
          {out.map((x, i) => (
            <div key={i} className="ai-result">
              <div className="row between" style={{ gap: 8 }}><span className="label">{x.day} · {x.title}</span>{x.format && <span className="badge">{x.format}</span>}</div>
              <p style={{ whiteSpace: "pre-wrap", margin: "6px 0 10px" }}>{x.caption}</p>
              <div className="row" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => onUse(x.caption)}>Write this post</button><CopyBtn text={x.caption} /></div>
            </div>
          ))}
        </div>
      )}
    </Box>
  );
}

// ---------- Analytics: plain-words summary and best times ----------
export function AnalyticsAi({ workspaceId, days, accountIds }: { workspaceId: string; days: number; accountIds: string[] | null }) {
  const view = useAiView(workspaceId);
  const summaryOn = hasAi(view, "analytics_summary");
  const bestOn = hasAi(view, "best_time");
  if (!summaryOn && !bestOn) return null;
  return (
    <div className="grid2" style={{ alignItems: "start" }}>
      {summaryOn && <Summary workspaceId={workspaceId} days={days} accountIds={accountIds} />}
      {bestOn && <BestTimes workspaceId={workspaceId} accountIds={accountIds} />}
    </div>
  );
}

function Summary({ workspaceId, days, accountIds }: { workspaceId: string; days: number; accountIds: string[] | null }) {
  const t = useAiTask<{ headline: string; points: string[]; next: string[] }>(workspaceId, "analytics-summary", { days, ...(accountIds ? { accountIds } : {}) }, true);
  const [out, setOut] = useState<{ headline: string; points: string[]; next: string[] } | null>(null);
  useEffect(() => setOut(null), [days, accountIds?.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Box title={`What worked, last ${days} days`}>
      {!out && <p className="muted" style={{ margin: 0, fontSize: 14 }}>Your results in plain words, with a few things to try next week.</p>}
      {out && (
        <div className="stack" style={{ gap: 8 }} aria-live="polite">
          <p style={{ margin: 0, fontWeight: 700 }}>{out.headline}</p>
          {out.points.length > 0 && <ul style={{ margin: 0, paddingLeft: 20 }}>{out.points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
          {out.next.length > 0 && <><span className="label">Try next</span><ul style={{ margin: 0, paddingLeft: 20 }}>{out.next.map((p, i) => <li key={i}>{p}</li>)}</ul></>}
          <small className="muted">{t.paid}.</small>
        </div>
      )}
      <RunRow t={t} ready hint="" label={out ? "Again" : "Explain my results"} busyLabel="Reading…" onRun={async () => { const r = await t.run(); if (r) setOut(r); }} />
    </Box>
  );
}

type Best = { tz: string; accounts: { accountId: string; name: string; network: Network; posts: number; times: { day: string; time: string; why: string }[]; note: string }[] };
function BestTimes({ workspaceId, accountIds }: { workspaceId: string; accountIds: string[] | null }) {
  const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "Asia/Kolkata";
  const t = useAiTask<Best>(workspaceId, "best-time", { tz, ...(accountIds ? { accountIds } : {}) }, true);
  const [out, setOut] = useState<Best | null>(null);
  return (
    <Box title="Best times to post">
      {!out && <p className="muted" style={{ margin: 0, fontSize: 14 }}>When each account&apos;s posts did best over the last 90 days, in your time zone ({tz}).</p>}
      {out && (
        <div className="stack" style={{ gap: 10 }} aria-live="polite">
          {out.accounts.map((a) => (
            <div key={a.accountId} className="ai-result">
              <span className="label">{a.name} · {NETWORK_LABEL[a.network] ?? a.network}</span>
              {a.times.length ? <ul style={{ margin: "6px 0 0", paddingLeft: 20 }}>{a.times.map((x, i) => <li key={i}><b>{x.day} {x.time}</b>{x.why && <> · {x.why}</>}</li>)}</ul> : <p className="muted" style={{ margin: "6px 0 0" }}>Not enough posts yet.</p>}
              {a.note && <small className="muted">{a.note}</small>}
            </div>
          ))}
          <small className="muted">{t.paid}. Based on past posts, not a promise.</small>
        </div>
      )}
      <RunRow t={t} ready hint="" label={out ? "Again" : "Find my best times"} busyLabel="Looking…" onRun={async () => { const r = await t.run(); if (r) setOut(r); }} />
    </Box>
  );
}
