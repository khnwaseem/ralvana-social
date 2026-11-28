"use client";
// Compose: write once, pick Pages, Instagram, LinkedIn and YouTube accounts, add an image (or a video
// for YouTube), post now or schedule. Nothing is picked at first. A video goes to YouTube channels
// only; with it come a title, privacy, "made for kids", Short, and an optional thumbnail.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AccountPicker } from "@/components/AccountPicker";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { Avatar } from "@/components/Avatar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/money";
import { useUsage } from "@/lib/useUsage";
import {
  NETWORK_LABEL, STATUS_LABEL, TEXT_LIMIT as LIMIT, YT_TITLE_MAX, canPost, probeVideo, toPostJpeg, toThumbnailJpeg, uploadImage, uploadVideo, useAccounts,
  type Post, type Privacy,
} from "@/lib/social";

type Video = { id: string; name: string; bytes: number; preview: string; width: number; height: number; seconds: number };
const fmtSize = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1024 ** 2))} MB`);
const fmtLength = (s: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");

/** "2026-11-28T18:30" for <input type="datetime-local">, in the browser's time zone. */
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export default function Compose() {
  const { current, user } = useAuth();
  const w = current!;
  const router = useRouter();
  const { accounts, available } = useAccounts(w.id);
  const { usage } = useUsage(w.id);
  const active = useMemo(() => (accounts ?? []).filter((a) => a.status === "active"), [accounts]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [image, setImage] = useState<{ id: string; preview: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState(() => localInput(new Date(Date.now() + 60 * 60_000)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Post | null>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [privacy, setPrivacy] = useState<Privacy>("public");
  const [kids, setKids] = useState(false);
  const [short, setShort] = useState(false);
  const [dropped, setDropped] = useState("");

  useEffect(() => () => { if (image) URL.revokeObjectURL(image.preview); }, [image]);
  useEffect(() => () => { if (video) URL.revokeObjectURL(video.preview); }, [video]);

  if (!user?.emailVerified) return <><div className="page-h"><h1>Compose</h1></div><NeedsVerifiedEmail what="write and publish posts" /></>;
  if (!canPost(w.role)) return <><div className="page-h"><h1>Compose</h1></div><p className="notice">You are a {w.role}. Ask an admin for an editor seat to create posts.</p></>;
  if (accounts && !active.length) {
    return (
      <>
        <div className="page-h"><h1>Compose</h1></div>
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <h2>Connect an account first</h2>
          <p className="muted">Connect a Facebook Page, an Instagram Business account, your LinkedIn profile or a YouTube channel, then come back to write your first post.</p>
          <Link className="btn primary" href="/dashboard/settings#accounts">Connect accounts</Link>
        </div>
      </>
    );
  }

  // With a video, only YouTube channels can be picked.
  const pickable = video ? active.filter((a) => a.network === "youtube") : active;
  const picked = pickable.filter((a) => chosen.includes(a.id));
  const hasYT = picked.some((a) => a.network === "youtube");
  const needsImage = picked.some((a) => a.network === "instagram") && !image;
  const needsVideo = hasYT && !video;
  const needsTitle = !!video && !title.trim();
  const tooLong = picked.find((a) => text.length > LIMIT[a.network]);
  const looksShort = !!video && video.width > 0 && video.height >= video.width && video.seconds > 0 && video.seconds <= 180;
  const uploadingVideo = progress !== null;
  // What the video adds to the bill: its size (whole MB) on each channel, priced per GB above the month's free GBs.
  const videoCost = (() => {
    const l = usage?.lines.find((x) => x.unit === "video_gb");
    if (!video || !l || !usage) return null;
    const gb = (Math.max(1, Math.ceil(video.bytes / 1024 ** 2)) * Math.max(1, picked.length)) / 1024;
    const freeLeft = Math.max(0, l.freeQuantity - l.quantity);
    const billable = Math.max(0, gb - freeLeft);
    return { gb, freeLeft, rate: money(l.rate, usage.currency, "rate"), amount: money(Math.round((billable * l.rate) / 100), usage.currency), free: billable === 0 };
  })();

  const onVideo = async (f?: File) => {
    if (!f) return;
    const max = (available?.videoMaxMb ?? 2048) * 1024 * 1024;
    if (f.size > max) { setError(`Videos can be up to ${fmtSize(max)}.`); return; }
    setError(""); setProgress(0);
    try {
      const info = await probeVideo(f);
      const id = await uploadVideo(w.id, f, setProgress);
      setVideo({ id, name: f.name, bytes: f.size, preview: URL.createObjectURL(f), ...info });
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, YT_TITLE_MAX));
      setShort(info.width > 0 && info.height >= info.width && info.seconds > 0 && info.seconds <= 180);
      const others = active.filter((a) => chosen.includes(a.id) && a.network !== "youtube");
      if (others.length) {
        setChosen(chosen.filter((id) => !others.some((a) => a.id === id)));
        setDropped(`Videos go to YouTube only, so ${others.map((a) => a.name).join(", ")} ${others.length === 1 ? "was" : "were"} unticked. Post to ${others.length === 1 ? "it" : "them"} separately.`);
      }
    } catch (e) { setError((e as Error).message); }
    finally { setProgress(null); }
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    setError(""); setUploading(true);
    try {
      const jpeg = hasYT || video ? await toThumbnailJpeg(f) : await toPostJpeg(f);
      const id = await uploadImage(w.id, jpeg);
      setImage({ id, preview: URL.createObjectURL(jpeg) });
    } catch (e) { setError((e as Error).message); }
    finally { setUploading(false); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const body = {
        text, mediaIds: image ? [image.id] : [], accountIds: picked.map((a) => a.id), scheduledAt: when === "later" ? new Date(at).toISOString() : "",
        ...(video ? { videoId: video.id, youtube: { title: title.trim(), privacy, madeForKids: kids, short } } : {}),
      };
      const r = await api<{ post: Post }>(`/social/${w.id}/posts`, { body });
      setDone(r.post);
      if (r.post.status === "scheduled" && when === "later") router.push("/dashboard/queue?scheduled=1");
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  if (done && when === "now") {
    return (
      <>
        <div className="page-h"><h1>{STATUS_LABEL[done.status]}</h1></div>
        <div className="card stack">
          {done.video && done.status === "scheduled" && <p className="notice" role="status">Your video is being sent to YouTube. It&apos;s usually live within a few minutes; the Queue shows how far it got, and we&apos;ll email you when it&apos;s done.</p>}
          {done.targets.map((t) => (
            <div key={t.accountId} className="row between">
              <span><b>{t.name}</b> <span className="muted">· {NETWORK_LABEL[t.network]}</span></span>
              {t.status === "published" ? <a className="btn sm" href={t.url} target="_blank" rel="noopener noreferrer">View on {NETWORK_LABEL[t.network]} ↗</a>
                : <span className={t.status === "scheduled" ? "muted" : "error"}>{t.status === "scheduled" ? (t.error ? `Retrying soon. ${t.error}` : "Uploading…") : t.error}</span>}
            </div>
          ))}
          <div className="row"><button className="btn primary" onClick={() => { setDone(null); setText(""); setImage(null); setVideo(null); setTitle(""); setDropped(""); }}>Write another</button><Link className="btn" href="/dashboard/queue">See all posts</Link></div>
        </div>
      </>
    );
  }

  const first = picked[0];
  return (
    <>
      <div className="page-h"><h1>Compose</h1></div>
      <form className="compose" onSubmit={submit}>
        <div className="card stack">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
            <legend className="label" style={{ marginBottom: 8 }}>Post to</legend>
            {!accounts ? <p className="muted">Loading accounts…</p> : (
              <AccountPicker accounts={pickable} chosen={chosen} onChange={(ids) => { setChosen(ids); setDropped(""); }} />
            )}
            {video && active.length > pickable.length && <small className="muted">Only YouTube channels are listed while a video is attached.</small>}
            {dropped && <p className="notice" role="status">{dropped}</p>}
          </fieldset>

          {(hasYT || video) && (
            <div className="stack" style={{ gap: 8 }}>
              <span className="label">Video for YouTube</span>
              {video ? (
                <div className="row">
                  <video src={video.preview} muted playsInline style={{ width: 160, height: 90, objectFit: "cover", border: "2px solid var(--rule)", background: "#000" }} />
                  <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                    <b style={{ overflowWrap: "anywhere" }}>{video.name}</b>
                    <span className="muted" style={{ fontSize: 13 }}>{[fmtSize(video.bytes), fmtLength(video.seconds), video.width ? `${video.width}×${video.height}` : ""].filter(Boolean).join(" · ")}</span>
                  </span>
                  <button type="button" className="btn sm" onClick={() => { setVideo(null); setShort(false); }}>Remove video</button>
                </div>
              ) : uploadingVideo ? (
                <div className="stack" style={{ gap: 6, maxWidth: 360 }}>
                  <span className="muted" style={{ fontSize: 13 }}>Uploading… {Math.round((progress ?? 0) * 100)}%. Keep this page open.</span>
                  <progress max={1} value={progress ?? 0} style={{ width: "100%" }} aria-label="Video upload" />
                </div>
              ) : (
                <label className="btn primary" style={{ alignSelf: "flex-start" }}>
                  Add a video
                  <input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,video/mpeg,video/3gpp,.mkv,.mov" hidden onChange={(e) => onVideo(e.target.files?.[0])} />
                </label>
              )}
              {videoCost && (
                <p className="notice" style={{ margin: 0 }} role="status">
                  Video cost: {videoCost.gb < 0.1 ? `${Math.round(videoCost.gb * 1024)} MB` : `${videoCost.gb.toFixed(2)} GB`} at {videoCost.rate} per GB{" "}
                  {videoCost.free ? `is covered by your free allowance (${videoCost.freeLeft.toFixed(2)} GB left this month)` : `comes to about ${videoCost.amount}`}, plus the usual post price. Charged only once it&apos;s on YouTube.
                </p>
              )}
              <small className="muted">MP4 or MOV works best, up to {fmtSize((available?.videoMaxMb ?? 2048) * 1024 * 1024)}. It&apos;s stored privately until it goes to YouTube.</small>
            </div>
          )}

          {video && (
            <>
              <label className="field">Title
                <input className="input" value={title} maxLength={YT_TITLE_MAX} onChange={(e) => setTitle(e.target.value.replace(/[<>]/g, ""))} placeholder="What's the video called?" required />
                <small>{title.length} of {YT_TITLE_MAX} characters</small>
              </label>
              <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
                <legend className="label" style={{ marginBottom: 8 }}>Who can watch</legend>
                <div className="seg" role="group" aria-label="Privacy">
                  {(["public", "unlisted", "private"] as Privacy[]).map((v) => <button key={v} type="button" aria-pressed={privacy === v} onClick={() => setPrivacy(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
                </div>
                <small className="muted">{privacy === "public" ? "Anyone can find and watch it." : privacy === "unlisted" ? "Only people with the link can watch it." : "Only you and people you choose in YouTube Studio."}</small>
                {!available?.youtubeAudited && privacy !== "private" && <p className="notice" style={{ margin: 0 }}>Until YouTube finishes reviewing Ralvana, YouTube keeps new uploads Private. You can switch them to {privacy} in YouTube Studio afterwards.</p>}
              </fieldset>
              <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
                <input type="checkbox" checked={kids} onChange={(e) => setKids(e.target.checked)} style={{ marginTop: 3 }} />
                <span><b>Made for kids</b><br /><small className="muted">YouTube requires this by law (COPPA). Tick it only if the video is made for children.</small></span>
              </label>
              <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
                <input type="checkbox" checked={short} onChange={(e) => setShort(e.target.checked)} style={{ marginTop: 3 }} />
                <span><b>Post as a Short</b><br /><small className="muted">Shorts are vertical or square and up to 3 minutes. We add #Shorts to the title.{short && video.width > 0 && !looksShort ? " This video isn't vertical or is longer than 3 minutes, so YouTube will show it as a normal video." : ""}</small></span>
              </label>
            </>
          )}

          <label className="field">{hasYT ? "Description" : "Text"}
            <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you want to say?" />
            <small>{text.length.toLocaleString()} characters{(() => {
              const tight = picked.reduce<null | { n: string; max: number }>((m, a) => (LIMIT[a.network] < (m?.max ?? Infinity) ? { n: NETWORK_LABEL[a.network], max: LIMIT[a.network] } : m), null);
              return tight && tight.max < 10000 ? ` · ${tight.n} allows ${tight.max.toLocaleString()}` : "";
            })()}</small>
          </label>

          <div className="stack" style={{ gap: 8 }}>
            <span className="label">{hasYT || video ? "Thumbnail (optional)" : "Image"}</span>
            {image ? (
              <div className="row"><img src={image.preview} alt="Chosen image" style={{ width: 96, height: 96, objectFit: "cover", border: "2px solid var(--rule)" }} /><button type="button" className="btn sm" onClick={() => setImage(null)}>Remove image</button></div>
            ) : (
              <label className="btn" style={{ alignSelf: "flex-start" }}>
                {uploading ? "Uploading…" : hasYT || video ? "Add a thumbnail" : "Add an image"}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={uploading} onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
            )}
            <small className="muted">{hasYT || video
              ? "JPEG or PNG. We fit it to 16:9 (1280×720). Custom thumbnails need a verified YouTube channel; otherwise YouTube picks a frame."
              : "JPEG or PNG. We fit it to Instagram's shape (between 4:5 and 1.91:1), which suits Facebook and LinkedIn too."}</small>
          </div>

          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
            <legend className="label" style={{ marginBottom: 8 }}>When</legend>
            <div className="seg" role="group" aria-label="When">
              <button type="button" aria-pressed={when === "now"} onClick={() => setWhen("now")}>Post now</button>
              <button type="button" aria-pressed={when === "later"} onClick={() => setWhen("later")}>Schedule</button>
            </div>
            {when === "later" && <label className="field" style={{ maxWidth: 280 }}>Date and time<input type="datetime-local" value={at} min={localInput(new Date())} onChange={(e) => setAt(e.target.value)} required /></label>}
          </fieldset>

          {needsImage && <p className="notice">Instagram posts need an image.</p>}
          {needsVideo && !uploadingVideo && <p className="notice">YouTube posts need a video.</p>}
          {needsTitle && <p className="notice">Give the video a title.</p>}
          {tooLong && <p className="notice">Too long for {NETWORK_LABEL[tooLong.network]}.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn primary lg" disabled={busy || uploading || uploadingVideo || !picked.length || needsImage || needsVideo || needsTitle || !!tooLong || (!text.trim() && !image && !video)}>
              {busy ? (when === "now" ? "Publishing…" : "Scheduling…") : !picked.length ? "Choose accounts first" : when === "now" ? `Publish to ${picked.length} account${picked.length === 1 ? "" : "s"}` : `Schedule for ${picked.length} account${picked.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>

        <aside className="stack" aria-label="Preview">
          <span className="label">Preview</span>
          <div className="preview">
            <div className="ph">{first && <Avatar src={first.pictureUrl} name={first.name} size={28} />}{first ? (first.network === "instagram" && first.username ? first.username : first.name) : "Your account"}</div>
            {video ? <video className="media" src={video.preview} poster={image?.preview} controls muted playsInline style={{ background: "#000", display: "block", width: "100%", maxWidth: "100%", maxHeight: 460, objectFit: "contain" }} />
              : image && <img className="media" src={image.preview} alt="" />}
            {video && <p><b>{title || "Video title"}{short && !/#shorts/i.test(title) ? " #Shorts" : ""}</b></p>}
            <p>{text || <span className="muted">{video ? "Your description appears here." : "Your text appears here."}</span>}</p>
          </div>
        </aside>
      </form>
    </>
  );
}
