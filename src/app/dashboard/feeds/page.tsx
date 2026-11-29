"use client";
// Feeds (RSS auto-post): add a blog's or website's feed, and each new article becomes a post. Per feed:
// wait for review (the article shows here; "Write post" opens it in Compose) or post by themselves
// (spread out, at most N a day). Articles already in the feed when it's added are "Earlier": shown,
// never posted by themselves. Posts are charged from the wallet like any other; AI captions cost AI
// credits as usual. Ralvana reads each feed about every 30 minutes.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AccountPicker } from "@/components/AccountPicker";
import { hasAi, useAiView } from "@/components/AiCaption";
import { InlineMsg, type Msg } from "@/components/InlineMsg";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { PlatformLogo } from "@/components/PlatformLogo";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { composeUrl, saveDraft } from "@/lib/calendar";
import {
  DEFAULT_TEMPLATE, DELAYS, ITEM_LABEL, NOT_IN_FEEDS, addFeed, checkFeed, draftItem, listFeeds, previewFeed, removeFeed, renderTemplate, setItemStatus, updateFeed,
  type Feed, type FeedItem, type FeedItemStatus, type FeedPreview, type FeedSettings,
} from "@/lib/feeds";
import { money, type Currency } from "@/lib/money";
import { accountLabel, canPost, usePrices, useAccounts, type Network, type SocialAccount } from "@/lib/social";
import { usePortfolios } from "@/lib/portfolios";

const ago = (iso: string | null) => {
  if (!iso) return "never";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
const START: FeedSettings = { accountIds: [], mode: "review", template: DEFAULT_TEMPLATE, image: true, ai: null, delayMinutes: 0, perDay: 3 };
const TABS: { key: string; label: string; has: FeedItemStatus[] }[] = [
  { key: "review", label: "To review", has: ["new", "failed"] },
  { key: "posted", label: "Posted", has: ["scheduled"] },
  { key: "earlier", label: "Earlier", has: ["earlier"] },
  { key: "skipped", label: "Skipped", has: ["dismissed"] },
];

export default function Feeds() {
  const { current, user } = useAuth();
  const w = current!;
  const router = useRouter();
  const { accounts } = useAccounts(w.id);
  const { portfolios } = usePortfolios();
  const { prices } = usePrices(w.id);
  const ai = useAiView(w.id);
  const [data, setData] = useState<{ feeds: Feed[]; items: FeedItem[]; max: number } | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Feed | "new" | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  const load = useCallback(async () => {
    try { setData(await listFeeds(w.id)); setError(""); } catch (e) { setError((e as Error).message); }
  }, [w.id]);
  useEffect(() => { load(); }, [load]);

  const usable = useMemo(() => (accounts ?? []).filter((a) => a.status === "active" && !NOT_IN_FEEDS[a.network] && (a.network !== "gbp" || a.canPost !== false)), [accounts]);
  const cur = w.currency as Currency;

  if (!canPost(w.role)) return <><div className="page-h"><h1>Feeds</h1></div><p className="notice">You are a {w.role}. Ask an admin for an editor seat to post from feeds.</p></>;

  const writePost = async (f: Feed, it: FeedItem) => {
    const d = await draftItem(w.id, f.id, it.id);
    saveDraft({ text: d.text, accountIds: d.accountIds, imageId: d.imageId ?? undefined, feedItem: { id: it.id, title: it.title } });
    router.push(composeUrl(undefined, undefined, true));
  };

  return (
    <>
      <div className="page-h">
        <h1>Feeds</h1>
        {data && editing === null && data.feeds.length < data.max && user?.emailVerified && <button className="btn primary" onClick={() => { setEditing("new"); setMsg(null); }}>Add a feed</button>}
      </div>
      <p className="muted" style={{ maxWidth: 760, marginTop: -8 }}>
        Connect your blog or website, and each new article becomes a post. Choose per feed whether posts wait for your review or go out by themselves. Ralvana checks each feed about every 30 minutes.
      </p>

      {!user?.emailVerified && <NeedsVerifiedEmail what="add feeds" />}
      {error && <p className="notice bad" role="alert">{error}</p>}
      <InlineMsg msg={editing === null ? msg : null} />

      {editing !== null && (
        <FeedForm
          key={editing === "new" ? "new" : editing.id}
          workspaceId={w.id} feed={editing === "new" ? null : editing} accounts={usable} allAccounts={accounts ?? []} portfolios={portfolios ?? undefined}
          ai={ai && hasAi(ai, "write") ? { tones: ai.tones, languages: ai.languages } : null}
          postPrice={prices ? money(prices.rates.post, cur, "rate") : ""}
          onCancel={() => setEditing(null)}
          onSaved={async (text) => { setEditing(null); setMsg({ ok: true, text }); await load(); }}
        />
      )}

      {!data ? <p className="muted">Loading feeds…</p> : data.feeds.length === 0 && editing === null ? (
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <span className="label">No feeds yet</span>
          <h2 style={{ margin: 0 }}>Turn new blog articles into posts</h2>
          <ol className="steps-list">
            <li>Paste your blog&apos;s address. Ralvana finds its RSS or Atom feed (WordPress, Ghost, Medium, Substack, Blogger, Shopify blogs and most others have one).</li>
            <li>Pick the accounts to post to, and how each post reads.</li>
            <li>New articles wait here for you, or go out by themselves, spread through the day.</li>
          </ol>
          {user?.emailVerified && <button className="btn primary" onClick={() => setEditing("new")}>Add your first feed</button>}
        </div>
      ) : (
        <div className="stack" style={{ gap: 20 }}>
          {data.feeds.map((f) => (
            <FeedCard
              key={f.id} workspaceId={w.id} feed={f} items={data.items.filter((i) => i.feedId === f.id)} accounts={accounts ?? []}
              onEdit={() => { setEditing(f); setMsg(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              onChanged={load} onWrite={(it) => writePost(f, it)}
            />
          ))}
        </div>
      )}

      <div className="card stack" style={{ marginTop: 24 }}>
        <span className="label">What it costs</span>
        <p style={{ margin: 0 }}>
          Reading feeds is free. Each post made from an article is charged like a post from Compose{prices ? <>: <b>{money(prices.rates.post, cur, "rate")}</b> per account, plus the network&apos;s own price where it has one (X, video)</> : ""}, taken from your wallet when it goes out. Each account&apos;s first free posts count here too.
          {ai && hasAi(ai, "write") && " AI captions, if you switch them on for a feed, cost AI credits for each article, the same as in Compose."}
        </p>
        <p className="muted" style={{ margin: 0 }}>If the wallet runs low, posts that go out by themselves stop and wait here for review, and you get an alert. <Link className="link" href="/dashboard/billing">Usage &amp; billing</Link></p>
      </div>
    </>
  );
}

// ---------- One feed ----------
function FeedCard({ workspaceId, feed: f, items, accounts, onEdit, onChanged, onWrite }: {
  workspaceId: string; feed: Feed; items: FeedItem[]; accounts: SocialAccount[]; onEdit: () => void; onChanged: () => Promise<void>; onWrite: (it: FeedItem) => Promise<void>;
}) {
  const counts = Object.fromEntries(TABS.map((t) => [t.key, items.filter((i) => t.has.includes(i.status)).length]));
  const [tab, setTab] = useState(() => (counts.review ? "review" : counts.posted ? "posted" : "earlier"));
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const shown = items.filter((i) => TABS.find((t) => t.key === tab)!.has.includes(i.status));
  const to = f.accountIds.map((id) => accounts.find((a) => a.id === id)).filter(Boolean) as SocialAccount[];

  const run = async (label: string, fn: () => Promise<string | void>) => {
    setBusy(label); setMsg(null);
    try { const t = await fn(); await onChanged(); if (t) setMsg({ ok: true, text: t }); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(""); }
  };

  return (
    <section className="card stack feed-card" aria-label={f.title}>
      <div className="feed-head">
        <div className="stack" style={{ gap: 4, minWidth: 0 }}>
          <div className="row" style={{ gap: 8 }}>
            <h2 style={{ margin: 0 }}>{f.title}</h2>
            {f.status === "active" && <span className="badge teal">On</span>}
            {f.status === "paused" && <span className="badge">Paused</span>}
            {f.status === "error" && <span className="badge amber">Stopped</span>}
            <span className={`badge ${f.mode === "auto" ? "blue" : ""}`}>{f.mode === "auto" ? "Posts by itself" : "Waits for review"}</span>
            {f.ai && <span className="badge">AI captions</span>}
          </div>
          <a className="link feed-url" href={f.siteUrl || f.url} target="_blank" rel="noreferrer">{f.url}</a>
          <small className="muted">
            Checked {ago(f.lastCheckedAt)}{f.mode === "auto" && ` · up to ${f.perDay} a day, ${DELAYS.find((d) => d.m === f.delayMinutes)?.label.toLowerCase() ?? ""}`}
          </small>
          <div className="row" style={{ gap: 6 }}>
            {to.map((a) => <span key={a.id} className="badge"><PlatformLogo id={a.network} size={16} /> {accountLabel(a)}</span>)}
            {to.length < f.accountIds.length && <span className="badge amber">{f.accountIds.length - to.length} account{f.accountIds.length - to.length === 1 ? "" : "s"} disconnected</span>}
          </div>
        </div>
        <div className="row feed-actions">
          <button className="btn sm" disabled={!!busy} onClick={() => run("check", async () => { const r = await checkFeed(workspaceId, f.id); return r.new ? `Found ${r.new} new article${r.new === 1 ? "" : "s"}.${r.posted ? ` ${r.posted} scheduled.` : ""}` : "No new articles."; })}>{busy === "check" ? "Checking…" : "Check now"}</button>
          {f.status === "paused" || f.status === "error"
            ? <button className="btn sm" disabled={!!busy} onClick={() => run("on", async () => { await updateFeed(workspaceId, f.id, { status: "active" }); return "Switched on. Ralvana reads it within a minute."; })}>Switch on</button>
            : <button className="btn sm" disabled={!!busy} onClick={() => run("pause", async () => { await updateFeed(workspaceId, f.id, { status: "paused" }); return "Paused. Nothing new is read or posted until you switch it on."; })}>Pause</button>}
          <button className="btn sm" onClick={onEdit}>Settings</button>
          {confirmRemove
            ? <><button className="btn sm danger" disabled={!!busy} onClick={() => run("remove", () => removeFeed(workspaceId, f.id).then(() => undefined))}>Remove feed</button><button className="btn sm" onClick={() => setConfirmRemove(false)}>Keep</button></>
            : <button className="btn sm" onClick={() => setConfirmRemove(true)}>Remove</button>}
        </div>
      </div>
      {f.status === "error" && f.lastError && <p className="notice bad" role="alert"><b>Ralvana stopped reading this feed.</b> {f.lastError}</p>}
      {f.status !== "error" && f.lastError && <p className="notice" role="status">Last check didn&apos;t work: {f.lastError} Ralvana will try again.</p>}
      {confirmRemove && <p className="notice" role="status">Removing the feed keeps the posts already made from it. Its list of articles is deleted.</p>}
      <InlineMsg msg={msg} />

      <div className="seg" role="tablist" aria-label="Articles">
        {TABS.map((t) => <button key={t.key} type="button" role="tab" aria-pressed={tab === t.key} aria-selected={tab === t.key} onClick={() => setTab(t.key)}>{t.label} <span className="muted-num">{counts[t.key]}</span></button>)}
      </div>
      {shown.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          {tab === "review" ? (f.mode === "auto" ? "Nothing waiting. New articles are posted by themselves." : "Nothing to review. New articles show up here as soon as Ralvana finds them.") : tab === "posted" ? "No posts made from this feed yet." : tab === "earlier" ? "No earlier articles." : "Nothing skipped."}
        </p>
      ) : (
        <ul className="feed-items">
          {shown.map((it) => (
            <li key={it.id} className={`feed-item s-${it.status}`}>
              {it.imageUrl ? <img src={it.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="feed-noimg" aria-hidden="true">RSS</span>}
              <div className="stack" style={{ gap: 4, minWidth: 0 }}>
                <a className="feed-title" href={it.link} target="_blank" rel="noreferrer">{it.title}</a>
                {it.summary && <p className="muted feed-sum">{it.summary}</p>}
                <small className="muted">{it.publishedAt ? `Published ${day(it.publishedAt)}` : `Found ${day(it.foundAt)}`} · <span className={`st st-${it.status}`}>{ITEM_LABEL[it.status]}</span></small>
                {it.error && <small className="feed-err">Not posted: {it.error}</small>}
                {it.note && <small className="muted">{it.note}</small>}
              </div>
              <div className="feed-item-actions">
                {it.status === "scheduled" ? <Link className="btn sm" href="/dashboard/queue">See post</Link> : (
                  <>
                    <button className="btn sm primary" disabled={!!busy} onClick={() => run(`w-${it.id}`, () => onWrite(it))}>{busy === `w-${it.id}` ? "Opening…" : "Write post"}</button>
                    {it.status === "dismissed"
                      ? <button className="btn sm" disabled={!!busy} onClick={() => run(`s-${it.id}`, () => setItemStatus(workspaceId, f.id, it.id, "new").then(() => undefined))}>Bring back</button>
                      : <button className="btn sm" disabled={!!busy} onClick={() => run(`s-${it.id}`, () => setItemStatus(workspaceId, f.id, it.id, "dismissed").then(() => undefined))}>Skip</button>}
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- Add or change a feed ----------
function FeedForm({ workspaceId, feed, accounts, allAccounts, portfolios, ai, postPrice, onCancel, onSaved }: {
  workspaceId: string; feed: Feed | null; accounts: SocialAccount[]; allAccounts: SocialAccount[]; portfolios?: Parameters<typeof AccountPicker>[0]["portfolios"];
  ai: { tones: string[]; languages: string[] } | null; postPrice: string; onCancel: () => void; onSaved: (msg: string) => Promise<void>;
}) {
  const [url, setUrl] = useState(feed?.url ?? "");
  const [preview, setPreview] = useState<FeedPreview | null>(null);
  const [s, setS] = useState<FeedSettings>(() => (feed ? { accountIds: feed.accountIds, mode: feed.mode, template: feed.template, image: feed.image, ai: feed.ai, delayMinutes: feed.delayMinutes, perDay: feed.perDay } : START));
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const set = (p: Partial<FeedSettings>) => setS((x) => ({ ...x, ...p }));
  const skipped = allAccounts.filter((a) => a.status === "active" && NOT_IN_FEEDS[a.network]);
  const skippedNets = [...new Set(skipped.map((a) => a.network))] as Network[];
  const sample = preview?.items[0] ?? { title: "How we bake our rye bread", link: "https://yourblog.com/rye-bread", summary: "A short look at the three days it takes to make one loaf." };
  const hasIg = s.accountIds.some((id) => accounts.find((a) => a.id === id)?.network === "instagram");

  const find = async () => {
    setBusy("find"); setMsg(null); setPreview(null);
    try { const p = await previewFeed(workspaceId, url); setPreview(p); setUrl(p.url); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(""); }
  };
  const save = async () => {
    setBusy("save"); setMsg(null);
    try {
      if (feed) { await updateFeed(workspaceId, feed.id, s); await onSaved(`Saved the settings for ${feed.title}.`); }
      else {
        const r = await addFeed(workspaceId, { ...s, url });
        await onSaved(`Added ${r.feed.title}. Its current articles are under Earlier; ${s.mode === "auto" ? "new ones will be posted by themselves." : "new ones will wait for you under To review."}`);
      }
    } catch (e) { setMsg({ ok: false, text: e instanceof ApiError ? e.message : (e as Error).message }); setBusy(""); }
  };

  const canSave = (feed || preview) && s.accountIds.length > 0 && !busy;
  return (
    <section className="card stack" aria-label={feed ? "Feed settings" : "Add a feed"}>
      <h2 style={{ margin: 0 }}>{feed ? `Settings: ${feed.title}` : "Add a feed"}</h2>

      {!feed && (
        <div className="stack" style={{ gap: 8 }}>
          <label className="field">1. Your blog or website
            <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
              <input className="input" type="url" inputMode="url" placeholder="https://yourblog.com" value={url} onChange={(e) => { setUrl(e.target.value); setPreview(null); }} onKeyDown={(e) => { if (e.key === "Enter" && url.trim()) { e.preventDefault(); find(); } }} />
              <button className="btn" type="button" disabled={!url.trim() || !!busy} onClick={find}>{busy === "find" ? "Looking…" : "Find feed"}</button>
            </div>
            <small>The website&apos;s address is enough: Ralvana finds its RSS or Atom feed. You can paste the feed&apos;s own address too.</small>
          </label>
          {preview && (
            <div className="feed-preview">
              <p style={{ margin: 0 }}><b>✓ Found {preview.title || "the feed"}</b> <span className="muted">· {preview.count} article{preview.count === 1 ? "" : "s"} in it now</span></p>
              <ul>{preview.items.slice(0, 3).map((i) => <li key={i.link || i.title}>{i.title} {i.publishedAt && <span className="muted">· {day(i.publishedAt)}</span>}</li>)}</ul>
              <small className="muted">These are already published, so they won&apos;t be posted by themselves. You can still post any of them by hand.</small>
            </div>
          )}
        </div>
      )}

      {(feed || preview) && (
        <>
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="field" style={{ marginBottom: 8 }}>{feed ? "Post to" : "2. Post to"}</legend>
            {accounts.length ? <AccountPicker accounts={accounts} chosen={s.accountIds} portfolios={portfolios} onChange={(ids) => set({ accountIds: ids })} /> : <p className="notice">Connect an account in <Link className="link" href="/dashboard/settings#accounts">Settings</Link> first.</p>}
            {skippedNets.length > 0 && <small className="muted">Not listed: {skippedNets.map((n) => `${NOT_IN_FEEDS[n]}`).join("; ")}. Post those from Compose.</small>}
            {hasIg && s.image && <small className="muted">Instagram needs a picture: articles without one are posted to your other accounts only.</small>}
          </fieldset>

          <div className="stack" style={{ gap: 8 }}>
            <span className="field">{feed ? "New articles" : "3. New articles"}</span>
            <div className="mode-pick" role="radiogroup" aria-label="New articles">
              <label className={s.mode === "review" ? "on" : ""}><input type="radio" name="mode" checked={s.mode === "review"} onChange={() => set({ mode: "review" })} /><b>Wait for my review</b><small>Each article shows up here. Write post opens it in Compose to edit, pick a time and post.</small></label>
              <label className={s.mode === "auto" ? "on" : ""}><input type="radio" name="mode" checked={s.mode === "auto"} onChange={() => set({ mode: "auto" })} /><b>Post by themselves</b><small>Ralvana schedules each new article for you{postPrice ? `, ${postPrice} per account each, from your wallet` : ""}.</small></label>
            </div>
            {s.mode === "auto" && (
              <div className="row" style={{ gap: 12, alignItems: "flex-end" }}>
                <label className="field" style={{ flex: "1 1 200px" }}>Post it
                  <select value={s.delayMinutes} onChange={(e) => set({ delayMinutes: Number(e.target.value) })}>{DELAYS.map((d) => <option key={d.m} value={d.m}>{d.label}</option>)}</select>
                </label>
                <label className="field" style={{ flex: "1 1 200px" }}>At most
                  <select value={s.perDay} onChange={(e) => set({ perDay: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n} post{n === 1 ? "" : "s"} a day</option>)}</select>
                </label>
              </div>
            )}
            {s.mode === "auto" && <small className="muted">Several new articles at once are spread through the day, {Math.round(24 / s.perDay * 10) / 10} hours apart. Posts that need approval in a portfolio still wait for it.</small>}
          </div>

          <div className="stack" style={{ gap: 8 }}>
            <span className="field">{feed ? "How each post reads" : "4. How each post reads"}</span>
            {ai && (
              <label className="check"><input type="checkbox" checked={!!s.ai} onChange={(e) => set({ ai: e.target.checked ? { on: true, tone: ai.tones[0] ?? "friendly", language: "auto" } : null })} /> Let AI write each caption from the article (AI credits per article)</label>
            )}
            {s.ai && ai && (
              <div className="row" style={{ gap: 12 }}>
                <label className="field" style={{ flex: "1 1 160px" }}>Tone<select value={s.ai.tone} onChange={(e) => set({ ai: { ...s.ai!, tone: e.target.value } })}>{ai.tones.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}</select></label>
                <label className="field" style={{ flex: "1 1 160px" }}>Language<select value={s.ai.language} onChange={(e) => set({ ai: { ...s.ai!, language: e.target.value } })}>{ai.languages.map((l) => <option key={l} value={l}>{l === "auto" ? "Same as the article" : l}</option>)}</select></label>
              </div>
            )}
            <label className="field">{s.ai ? "Template (used if the AI can't write one, and in Compose)" : "Template"}
              <textarea value={s.template} maxLength={1000} onChange={(e) => set({ template: e.target.value })} rows={3} />
              <small>Fill-ins: <code>{"{title}"}</code> <code>{"{link}"}</code> <code>{"{summary}"}</code> <code>{"{site}"}</code>. On X, Bluesky, Threads and Mastodon the summary, then the title, is shortened to fit; the link always stays.</small>
            </label>
            <div className="feed-sample">
              <span className="label">Preview{preview ? ": newest article" : ""}</span>
              <p>{renderTemplate(s.template, sample, preview?.title ?? feed?.title ?? "")}</p>
            </div>
            <label className="check"><input type="checkbox" checked={s.image} onChange={(e) => set({ image: e.target.checked })} /> Add the article&apos;s picture to the post</label>
          </div>

          <InlineMsg msg={msg} />
          <div className="row">
            <button className="btn primary" type="button" disabled={!canSave} onClick={save}>{busy === "save" ? "Saving…" : feed ? "Save" : "Add feed"}</button>
            <button className="btn" type="button" onClick={onCancel}>Cancel</button>
          </div>
        </>
      )}
      {!feed && !preview && <div className="row"><button className="btn" type="button" onClick={onCancel}>Cancel</button></div>}
      {!feed && !preview && <InlineMsg msg={msg} />}
    </section>
  );
}
