"use client";
// Settings → Social accounts: a "Connected (N)" list first (network logo on each picture, a
// Connected or Needs reconnecting badge), then "Add another account" with the Connect buttons. Facebook Pages and the Instagram professional accounts
// linked to them connect in one Facebook login. LinkedIn connects a personal profile now, and
// company Pages once LinkedIn approves the Community Management API. YouTube connects one channel per
// Google sign-in, and Pinterest one account per sign-in. TikTok shows only once it's set up on the
// server (it isn't yet: TikTok's developer site isn't reachable from India). Bluesky connects one account per
// "Sign in with Bluesky" (on bsky.social, or the server of the handle typed). X connects one account
// per sign-in, shown once it's set up on the server; X charges per post, so X posts come from the wallet.
// Google Business Profile shows once Google has approved Ralvana: one Google sign-in, then the person
// picks which locations to connect (GbpPicker). Telegram connects a channel or group through
// Ralvana's bot and a one-time code (TelegramConnect). Mastodon asks for the person's server first,
// then signs in there. Tumblr connects every blog the person runs in one sign-in.
import { NextAfterConnect } from "@/components/GetStarted";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { PlatformLogo } from "@/components/PlatformLogo";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PlatformPrices } from "@/components/PlatformPrices";
import { type Currency, money } from "@/lib/money";
import { accountKind, accountLabel, canPost, isLimited, connectFacebookUrl, connectLinkedInUrl, connectBlueskyUrl, connectGbpUrl, connectMastodonUrl, connectPinterestUrl, connectTumblrUrl, connectSnapchatUrl, connectThreadsUrl, connectTikTokUrl, connectXUrl, connectYouTubeUrl, reconnectUrl, useAccounts, usePrices, type Available, type SocialAccount } from "@/lib/social";
import { InlineMsg, type Msg } from "@/components/InlineMsg";
import { GbpPicker } from "@/components/GbpPicker";
import { TelegramConnect } from "@/components/TelegramConnect";

/** Platforms that can be connected on this server (the price list shows these). */
const connectable = (a: Available | null | undefined) => [
  ...(a?.meta !== false ? ["facebook", "instagram"] : []), ...(a?.linkedin ? ["linkedin"] : []), ...(a?.youtube ? ["youtube"] : []),
  ...(a?.pinterest ? ["pinterest"] : []), ...(a?.tiktok ? ["tiktok"] : []), ...(a?.bluesky ? ["bluesky"] : []), ...(a?.x ? ["x"] : []), ...(a?.threads ? ["threads"] : []), ...(a?.gbp ? ["gbp"] : []),
  ...(a?.telegram ? ["telegram"] : []), ...(a?.mastodon ? ["mastodon"] : []), ...(a?.tumblr ? ["tumblr"] : []), ...(a?.snapchat ? ["snapchat"] : []),
];
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long" });
/** LinkedIn connections without auto-renewal: due within 7 days (or past). */
const expiringSoon = (a: SocialAccount) => !!a.expiresAt && new Date(a.expiresAt).getTime() - Date.now() < 7 * 864e5;

function Result() {
  const p = useSearchParams();
  const c = p.get("connect");
  if (p.get("network") === "gbp") {
    if (c === "cancelled") return <p className="notice" role="status">Google Business Profile connection cancelled. Nothing was changed.</p>;
    if (c === "pick") return null; // the location picker shows instead
  }
  if (p.get("network") === "mastodon") {
    if (c === "ok") return <p className="notice ok" role="status">Connected the Mastodon account {p.get("account") ?? ""}. To add another account on the same server, sign out of it there and connect again.</p>;
    if (c === "cancelled") return <p className="notice" role="status">Mastodon connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "tumblr") {
    if (c === "ok") return <p className="notice ok" role="status">Connected {p.get("account") ?? "your Tumblr blog"} on Tumblr. Every blog you run connects; disconnect any you don&apos;t want to post to.</p>;
    if (c === "cancelled") return <p className="notice" role="status">Tumblr connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "snapchat") {
    if (c === "ok") return <p className="notice ok" role="status">Connected the Snapchat Public Profile {p.get("account") ?? ""}. Snapchat posts need an image or a video. To add another profile, sign out of Snapchat in this browser and connect again.</p>;
    if (c === "cancelled") return <p className="notice" role="status">Snapchat connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "threads") {
    if (c === "ok") return <p className="notice ok" role="status">Connected the Threads account {p.get("account") ?? ""}. You can answer and hide replies to its posts from the Queue. To add another account, sign out of Threads in this browser and connect again.</p>;
    if (c === "cancelled") return <p className="notice" role="status">Threads connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "x") {
    if (c === "ok") return <p className="notice ok" role="status">Connected the X account {p.get("account") ?? ""}. X charges for every post, so posts to X are paid from your wallet. To add another account, sign out of X in this browser and connect again.</p>;
    if (c === "cancelled") return <p className="notice" role="status">X connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "bluesky") {
    if (c === "ok") return <p className="notice ok" role="status">Connected the Bluesky account {p.get("account") ?? ""}. To add another account, sign out of Bluesky on its sign-in page and connect again.</p>;
    if (c === "cancelled") return <p className="notice" role="status">Bluesky connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "tiktok") {
    if (c === "ok") return <p className="notice ok" role="status">Connected the TikTok account {p.get("account") ?? ""}. To add another account, sign out of TikTok in this browser and connect again.</p>;
    if (c === "cancelled") return <p className="notice" role="status">TikTok connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "pinterest") {
    if (c === "ok") return <p className="notice ok" role="status">Connected the Pinterest account {p.get("account") ?? ""}. You pick a board for each Pin in Compose.</p>;
    if (c === "cancelled") return <p className="notice" role="status">Pinterest connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "youtube") {
    if (c === "ok") return <p className="notice ok" role="status">Connected the YouTube channel {p.get("channel") ?? ""}. To add another channel, connect again and pick it on Google&apos;s screen.</p>;
    if (c === "cancelled") return <p className="notice" role="status">YouTube connection cancelled. Nothing was changed.</p>;
  }
  if (p.get("network") === "linkedin") {
    if (c === "ok") {
      const pages = Number(p.get("pages") ?? 0);
      return <p className="notice ok" role="status">{pages ? `Connected ${pages} LinkedIn Page${pages === 1 ? "" : "s"}.` : `Connected the LinkedIn profile of ${p.get("profile") ?? "your account"}.`} LinkedIn asks you to reconnect every 60 days; we&apos;ll email you a week before.</p>;
    }
    if (c === "cancelled") return <p className="notice" role="status">LinkedIn connection cancelled. Nothing was changed.</p>;
  }
  if (c === "ok") {
    const pages = Number(p.get("pages") ?? 0), ig = Number(p.get("instagram") ?? 0);
    return <p className="notice ok" role="status">Connected {pages} Facebook Page{pages === 1 ? "" : "s"}{ig ? ` and ${ig} Instagram account${ig === 1 ? "" : "s"}` : ""}.{!ig && " To post to Instagram, link a Business or Creator account to your Page and connect again."}</p>;
  }
  if (c === "cancelled") return <p className="notice" role="status">Facebook connection cancelled. Nothing was changed.</p>;
  if (c === "error") return <p className="notice" role="alert">Couldn&apos;t connect: {p.get("reason") ?? "please try again."}</p>;
  return null;
}

export function ConnectedAccounts() {
  const { current, user } = useAuth();
  const w = current!;
  // Connecting and disconnecting need every client: someone limited to some clients can't.
  const limited = canPost(w.role) && isLimited(w);
  const allowed = canPost(w.role) && !limited;
  const verified = !!user?.emailVerified;
  const { accounts, available, error, reload } = useAccounts(w.id);
  const { prices } = usePrices(w.id);
  const cur = (prices?.currency ?? w.currency) as Currency;
  const priceOf = (n: string) => prices?.platforms.find((p) => p.network === n);
  const hasMeta = !!accounts?.some((a) => a.network === "facebook" || a.network === "instagram");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  // Bluesky: a small form for an optional handle (empty = sign in on bsky.social).
  const [bsky, setBsky] = useState(false);
  const [handle, setHandle] = useState("");
  // Telegram: the code panel. Mastodon: a small form for the server.
  const [tgOpen, setTgOpen] = useState(false);
  const [mastoOpen, setMastoOpen] = useState(false);
  const [server, setServer] = useState("");
  // Google Business Profile: the sign-in to pick locations from (?connect=pick&network=gbp&pick=…).
  const params = useSearchParams();
  const gbpPickId = params.get("connect") === "pick" && params.get("network") === "gbp" ? params.get("pick") ?? "" : "";

  const disconnect = async (id: string, name: string) => {
    if (!window.confirm(`Disconnect ${name}? Scheduled posts to it won't go out.`)) return;
    setBusy(id); setMsg(null);
    try { await api(`/social/${w.id}/accounts/${encodeURIComponent(id)}`, { method: "DELETE" }); setMsg({ ok: true, text: `${name} disconnected, and its access was deleted.` }); await reload(); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    finally { setBusy(""); }
  };

  return (
    <section id="accounts" className="card stack">
      <h2>Social accounts</h2>
      <Result />
      <NextAfterConnect workspace={w} />
      <InlineMsg msg={msg} />
      {error && <p className="error">{error}</p>}
      {gbpPickId && allowed && <GbpPicker workspaceId={w.id} pickId={gbpPickId} onDone={async (text) => { setMsg({ ok: true, text }); await reload(); }} />}

      <h3 className="acct-head">Connected{accounts ? ` (${accounts.length})` : ""}</h3>
      {accounts && accounts.length > 0 && (
        <ul className="acct-list">
          {accounts.map((a) => (
            <li key={a.id}>
              <span className="acct-avatar">
                <Avatar src={a.pictureUrl} name={a.name} size={44} />
                <PlatformLogo id={a.network} size={22} />
              </span>
              <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                <span className="row" style={{ gap: 8 }}>
                  <b>{accountLabel(a)}</b>
                  {a.status === "needs_reconnect"
                    ? <span className="badge amber">Needs reconnecting</span>
                    : <span className="badge teal"><span className="dot" aria-hidden="true" />Connected</span>}
                </span>
                {a.network === "gbp" && a.address && <span className="muted" style={{ fontSize: 13 }}>{a.address}</span>}
                <span className="muted" style={{ fontSize: 13 }}>{accountKind(a)} · connected by {a.connectedByName}{priceOf(a.network) ? ` · ${priceOf(a.network)!.accountRate ? `${money(priceOf(a.network)!.accountRate, cur, "rate")}/month, ` : ""}${money(priceOf(a.network)!.postRate, cur, "rate")}/post` : ""}{prices?.welcomePosts ? ` · ${prices.accountsFree?.[a.id] ?? 0} of ${prices.welcomePosts} free posts left` : ""}</span>
                {a.status === "needs_reconnect" && <span className="error" style={{ fontSize: 13 }}>Reconnect to keep posting. {a.lastError}</span>}
                {a.status === "active" && a.expiresAt && (
                  <span className={expiringSoon(a) ? "error" : "muted"} style={{ fontSize: 13 }}>LinkedIn connection lasts until {fmtDay(a.expiresAt)}. Reconnect before then to keep posting.</span>
                )}
              </span>
              <span className="row" style={{ gap: 8, marginLeft: "auto" }}>
                {(a.status === "needs_reconnect" || expiringSoon(a)) && allowed && verified && (a.network === "telegram"
                  ? <button type="button" className="btn sm primary" onClick={() => setTgOpen(true)}>Reconnect</button>
                  : <a className="btn sm primary" href={reconnectUrl(w.id, a)}>Reconnect</a>)}
                {allowed && <button className="btn sm" disabled={busy === a.id} onClick={() => disconnect(a.id, a.name)}>Disconnect</button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {accounts && !accounts.length && <p className="acct-empty muted">No accounts connected yet. Pick a network below to connect your first one.</p>}
      {limited && <p className="muted" style={{ fontSize: 13 }}>You work on some clients only, so you see just their accounts here. An owner or admin connects and disconnects accounts.</p>}

      <h3 className="acct-head acct-add">{accounts?.length ? "Add another account" : "Connect an account"}</h3>
      <p className="muted" style={{ fontSize: 13 }}>You sign in on each network&apos;s own page. On Facebook you choose which Pages to share, and Instagram Business and Creator accounts linked to them connect too. On LinkedIn you connect your own profile. On YouTube you pick a channel on Google&apos;s screen. On Pinterest{available?.tiktok ? " and TikTok" : ""} you allow access for the account you&apos;re signed in to.{available?.bluesky ? " On Bluesky you sign in on Bluesky's page (no app password needed)." : ""}{available?.threads ? " On Threads you allow access for the profile you're signed in to." : ""}{available?.gbp ? " On Google Business Profile you sign in with the Google account that manages the business, then pick its locations." : ""}{available?.telegram ? " For Telegram you make Ralvana's bot an admin of your channel or group and post a code there." : ""}{available?.mastodon ? " On Mastodon you sign in on your own server." : ""}{available?.tumblr ? " On Tumblr you allow access once and every blog you run connects." : ""}{available?.x ? " On X you allow access for the account you're signed in to. X charges for every post, so posts to X are paid from your wallet." : ""} Ralvana never sees your passwords.</p>
      {allowed && !verified ? (
        <div className="stack" style={{ gap: 8, alignItems: "flex-start" }}>
          <div className="row">
            <button className="btn primary" disabled title="Confirm your email first">Connect Facebook &amp; Instagram</button>
            <button className="btn" disabled title="Confirm your email first">Connect LinkedIn</button>
            <button className="btn" disabled title="Confirm your email first">Connect YouTube</button>
            <button className="btn" disabled title="Confirm your email first">Connect Pinterest</button>
            {available?.tiktok && <button className="btn" disabled title="Confirm your email first">Connect TikTok</button>}
            {available?.bluesky && <button className="btn" disabled title="Confirm your email first">Connect Bluesky</button>}
            {available?.x && <button className="btn" disabled title="Confirm your email first">Connect X</button>}
            {available?.threads && <button className="btn" disabled title="Confirm your email first">Connect Threads</button>}
            {available?.gbp && <button className="btn" disabled title="Confirm your email first">Connect Google Business Profile</button>}
            {available?.telegram && <button className="btn" disabled title="Confirm your email first">Connect Telegram</button>}
            {available?.mastodon && <button className="btn" disabled title="Confirm your email first">Connect Mastodon</button>}
            {available?.tumblr && <button className="btn" disabled title="Confirm your email first">Connect Tumblr</button>}
            {available?.snapchat && <button className="btn" disabled title="Confirm your email first">Connect Snapchat</button>}
          </div>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>Confirm your email address to connect accounts. The link is in your inbox; you can resend it from the bar at the top.</p>
        </div>
      ) : allowed ? (
        <div className="row">
          {available?.meta !== false && <a className="btn primary" href={connectFacebookUrl(w.id)}>{hasMeta ? "Connect more Pages" : "Connect Facebook & Instagram"}</a>}
          {available?.linkedin
            ? <a className={available.meta === false ? "btn primary" : "btn"} href={connectLinkedInUrl(w.id)}>Connect LinkedIn profile</a>
            : <button className="btn" disabled title="Coming soon">LinkedIn</button>}
          {available?.linkedinPages
            ? <a className="btn" href={connectLinkedInUrl(w.id, "pages")}>Connect LinkedIn Pages</a>
            : available?.linkedin && <button className="btn" disabled title="Waiting for LinkedIn to approve company Page access">LinkedIn Pages (soon)</button>}
          {available?.youtube
            ? <a className="btn" href={connectYouTubeUrl(w.id)}>{accounts?.some((a) => a.network === "youtube") ? "Connect another YouTube channel" : "Connect YouTube channel"}</a>
            : <button className="btn" disabled title="Coming soon">YouTube</button>}
          {available?.pinterest
            ? <a className="btn" href={connectPinterestUrl(w.id)}>{accounts?.some((a) => a.network === "pinterest") ? "Connect another Pinterest account" : "Connect Pinterest"}</a>
            : <button className="btn" disabled title="Coming soon">Pinterest</button>}
          {available?.tiktok && <a className="btn" href={connectTikTokUrl(w.id)}>{accounts?.some((a) => a.network === "tiktok") ? "Connect another TikTok account" : "Connect TikTok"}</a>}
          {available?.bluesky && <button type="button" className="btn" aria-expanded={bsky} onClick={() => setBsky(!bsky)}>{accounts?.some((a) => a.network === "bluesky") ? "Connect another Bluesky account" : "Connect Bluesky"}</button>}
          {available?.x
            ? <a className="btn" href={connectXUrl(w.id)}>{accounts?.some((a) => a.network === "x") ? "Connect another X account" : "Connect X"}</a>
            : <button className="btn" disabled title="Coming soon">X</button>}
          {available?.threads
            ? <a className="btn" href={connectThreadsUrl(w.id)}>{accounts?.some((a) => a.network === "threads") ? "Connect another Threads account" : "Connect Threads"}</a>
            : <button className="btn" disabled title="Coming soon">Threads</button>}
          {available?.gbp
            ? <a className="btn" href={connectGbpUrl(w.id)}>{accounts?.some((a) => a.network === "gbp") ? "Connect more Business Profile locations" : "Connect Google Business Profile"}</a>
            : <button className="btn" disabled title="Waiting for Google to approve Ralvana">Google Business Profile (soon)</button>}
          {available?.telegram
            ? <button type="button" className="btn" aria-expanded={tgOpen} onClick={() => setTgOpen(!tgOpen)}>{accounts?.some((a) => a.network === "telegram") ? "Connect another Telegram chat" : "Connect Telegram"}</button>
            : <button className="btn" disabled title="Coming soon">Telegram</button>}
          {available?.mastodon && <button type="button" className="btn" aria-expanded={mastoOpen} onClick={() => setMastoOpen(!mastoOpen)}>{accounts?.some((a) => a.network === "mastodon") ? "Connect another Mastodon account" : "Connect Mastodon"}</button>}
          {available?.tumblr
            ? <a className="btn" href={connectTumblrUrl(w.id)}>{accounts?.some((a) => a.network === "tumblr") ? "Connect more Tumblr blogs" : "Connect Tumblr"}</a>
            : <button className="btn" disabled title="Coming soon">Tumblr</button>}
          {available?.snapchat && <a className="btn" href={connectSnapchatUrl(w.id)}>{accounts?.some((a) => a.network === "snapchat") ? "Connect another Snapchat profile" : "Connect Snapchat"}</a>}
        </div>
      ) : <p className="muted" style={{ fontSize: 13 }}>Only owners, admins and editors can connect accounts.</p>}
      {allowed && verified && available?.bluesky && bsky && (
        <form className="card stack" style={{ gap: 10, maxWidth: 520 }} onSubmit={(e) => { e.preventDefault(); window.location.href = connectBlueskyUrl(w.id, handle.trim()); }}>
          <b>Connect Bluesky</b>
          <label className="field" style={{ margin: 0 }}>Your Bluesky handle (optional)
            <input className="input" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="name.bsky.social" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus />
            <small>Leave it empty to sign in on bsky.social. Type your handle if your account uses your own domain or another Bluesky server.</small>
          </label>
          <div className="row">
            <button className="btn primary">Sign in with Bluesky</button>
            <button type="button" className="btn" onClick={() => setBsky(false)}>Cancel</button>
          </div>
        </form>
      )}

      {allowed && verified && available?.telegram && tgOpen && (
        <TelegramConnect workspaceId={w.id} onClose={() => setTgOpen(false)} onDone={async (a) => { setTgOpen(false); setMsg({ ok: true, text: `Connected the Telegram ${a.kind === "group" ? "group" : "channel"} ${a.name}.` }); await reload(); }} />
      )}
      {allowed && verified && available?.mastodon && mastoOpen && (
        <form className="card stack" style={{ gap: 10, maxWidth: 520 }} onSubmit={(e) => { e.preventDefault(); if (server.trim()) window.location.href = connectMastodonUrl(w.id, server.trim()); }}>
          <b>Connect Mastodon</b>
          <label className="field" style={{ margin: 0 }}>Your Mastodon server
            <input className="input" value={server} onChange={(e) => setServer(e.target.value)} placeholder="mastodon.social" autoComplete="url" autoCapitalize="none" spellCheck={false} autoFocus required />
            <small>The address you sign in at, like mastodon.social or fosstodon.org. You can also paste your handle, like @you@mastodon.social.</small>
          </label>
          <div className="row">
            <button className="btn primary" disabled={!server.trim()}>Sign in on Mastodon</button>
            <button type="button" className="btn" onClick={() => setMastoOpen(false)}>Cancel</button>
          </div>
        </form>
      )}

      {prices && (
        <div id="prices" className="stack" style={{ gap: 10, marginTop: 8 }}>
          <h3 style={{ margin: 0 }}>What each platform costs{prices.contract ? " on your contract" : ""} · {prices.currency}</h3>
          <PlatformPrices platforms={prices.platforms} currency={cur} free={prices.free} welcomePosts={prices.welcomePosts} video={{ rates: prices.rates, bands: prices.videoBands }} contract={prices.contract} soon={available ? prices.platforms.map((p) => p.network).filter((n) => !connectable(available).includes(n) && !(accounts ?? []).some((a) => a.network === n)) : []} />
        </div>
      )}
    </section>
  );
}
