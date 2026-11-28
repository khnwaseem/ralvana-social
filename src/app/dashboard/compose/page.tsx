"use client";
// Compose: write once, pick Pages, Instagram and LinkedIn accounts, add an image, post now or schedule.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AccountPicker } from "@/components/AccountPicker";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { Avatar } from "@/components/Avatar";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { NETWORK_LABEL, STATUS_LABEL, TEXT_LIMIT as LIMIT, canPost, toPostJpeg, uploadImage, useAccounts, type Post } from "@/lib/social";

/** "2026-11-28T18:30" for <input type="datetime-local">, in the browser's time zone. */
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export default function Compose() {
  const { current, user } = useAuth();
  const w = current!;
  const router = useRouter();
  const { accounts } = useAccounts(w.id);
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

  useEffect(() => () => { if (image) URL.revokeObjectURL(image.preview); }, [image]);

  if (!user?.emailVerified) return <><div className="page-h"><h1>Compose</h1></div><NeedsVerifiedEmail what="write and publish posts" /></>;
  if (!canPost(w.role)) return <><div className="page-h"><h1>Compose</h1></div><p className="notice">You are a {w.role}. Ask an admin for an editor seat to create posts.</p></>;
  if (accounts && !active.length) {
    return (
      <>
        <div className="page-h"><h1>Compose</h1></div>
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <h2>Connect an account first</h2>
          <p className="muted">Connect a Facebook Page, an Instagram Business account or your LinkedIn profile, then come back to write your first post.</p>
          <Link className="btn primary" href="/dashboard/settings#accounts">Connect accounts</Link>
        </div>
      </>
    );
  }

  const picked = active.filter((a) => chosen.includes(a.id));
  const needsImage = picked.some((a) => a.network === "instagram") && !image;
  const tooLong = picked.find((a) => text.length > LIMIT[a.network]);

  const onFile = async (f?: File) => {
    if (!f) return;
    setError(""); setUploading(true);
    try {
      const jpeg = await toPostJpeg(f);
      const id = await uploadImage(w.id, jpeg);
      setImage({ id, preview: URL.createObjectURL(jpeg) });
    } catch (e) { setError((e as Error).message); }
    finally { setUploading(false); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const body = { text, mediaIds: image ? [image.id] : [], accountIds: picked.map((a) => a.id), scheduledAt: when === "later" ? new Date(at).toISOString() : "" };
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
          {done.targets.map((t) => (
            <div key={t.accountId} className="row between">
              <span><b>{t.name}</b> <span className="muted">· {NETWORK_LABEL[t.network]}</span></span>
              {t.status === "published" ? <a className="btn sm" href={t.url} target="_blank" rel="noopener noreferrer">View on {NETWORK_LABEL[t.network]} ↗</a>
                : <span className={t.status === "scheduled" ? "muted" : "error"}>{t.status === "scheduled" ? `Retrying soon. ${t.error}` : t.error}</span>}
            </div>
          ))}
          <div className="row"><button className="btn primary" onClick={() => { setDone(null); setText(""); setImage(null); }}>Write another</button><Link className="btn" href="/dashboard/queue">See all posts</Link></div>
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
              <AccountPicker accounts={active} chosen={chosen} onChange={setChosen} />
            )}
          </fieldset>

          <label className="field">Text
            <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you want to say?" />
            <small>{text.length.toLocaleString()} characters{(() => {
              const tight = picked.reduce<null | { n: string; max: number }>((m, a) => (LIMIT[a.network] < (m?.max ?? Infinity) ? { n: NETWORK_LABEL[a.network], max: LIMIT[a.network] } : m), null);
              return tight && tight.max < 10000 ? ` · ${tight.n} allows ${tight.max.toLocaleString()}` : "";
            })()}</small>
          </label>

          <div className="stack" style={{ gap: 8 }}>
            <span className="label">Image</span>
            {image ? (
              <div className="row"><img src={image.preview} alt="Chosen image" style={{ width: 96, height: 96, objectFit: "cover", border: "2px solid var(--rule)" }} /><button type="button" className="btn sm" onClick={() => setImage(null)}>Remove image</button></div>
            ) : (
              <label className="btn" style={{ alignSelf: "flex-start" }}>
                {uploading ? "Uploading…" : "Add an image"}
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={uploading} onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
            )}
            <small className="muted">JPEG or PNG. We fit it to Instagram&apos;s shape (between 4:5 and 1.91:1), which suits Facebook and LinkedIn too.</small>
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
          {tooLong && <p className="notice">Too long for {NETWORK_LABEL[tooLong.network]}.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn primary lg" disabled={busy || uploading || !picked.length || needsImage || !!tooLong || (!text.trim() && !image)}>
              {busy ? (when === "now" ? "Publishing…" : "Scheduling…") : !picked.length ? "Choose accounts first" : when === "now" ? `Publish to ${picked.length} account${picked.length === 1 ? "" : "s"}` : `Schedule for ${picked.length} account${picked.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>

        <aside className="stack" aria-label="Preview">
          <span className="label">Preview</span>
          <div className="preview">
            <div className="ph">{first && <Avatar src={first.pictureUrl} name={first.name} size={28} />}{first ? (first.network === "instagram" && first.username ? first.username : first.name) : "Your account"}</div>
            {image && <img className="media" src={image.preview} alt="" />}
            <p>{text || <span className="muted">Your text appears here.</span>}</p>
          </div>
        </aside>
      </form>
    </>
  );
}
