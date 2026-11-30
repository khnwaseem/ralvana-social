"use client";
// Quick post from the Calendar: pick a time slot, write, pick accounts, schedule. Facebook,
// Instagram, LinkedIn, Bluesky and X posts can be made here (with one image or none). YouTube,
// Pinterest and TikTok need their own options, and videos, alt text and the rest are in Compose:
// "More options" carries the text, accounts, image and time over.
import { WalletNudge } from "@/components/WalletBanner";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccountPicker } from "@/components/AccountPicker";
import { AiCaption } from "@/components/AiCaption";
import { SnippetPicker } from "@/components/SnippetPicker";
import { TemplatePicker } from "@/components/TemplatePicker";
import { BestTimes } from "@/components/BestTimes";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { composeUrl, fmtDayLong, fmtTime, localInput, mediaPreview, postCost, saveDraft } from "@/lib/calendar";
import { money, type Currency } from "@/lib/money";
import { approvalFor, type Portfolio } from "@/lib/portfolios";
import { ApprovalNotice } from "@/components/ApprovalBox";
import { LibraryPicker } from "@/components/library/LibraryPicker";
import { forPost, type LibraryItem } from "@/lib/library";
import { NETWORK_LABEL, TEXT_LIMIT, reviewsMine, textLength, toPostJpeg, uploadImage, xHasLink, type Network, type Post, type Prices, type SocialAccount } from "@/lib/social";

/** Networks a quick post can go to. */
const QUICK: Network[] = ["facebook", "instagram", "linkedin", "bluesky", "x"];

type Props = {
  at: Date; workspaceId: string; accounts: SocialAccount[] | null; prices: Prices | null;
  portfolios?: Portfolio[]; portfolio?: Portfolio | null;
  onClose: () => void; onDone: (p: Post) => void;
};

export function QuickCompose({ at: start, workspaceId, accounts, prices, portfolios, portfolio, onClose, onDone }: Props) {
  const { user, current } = useAuth();
  const [approveNow, setApproveNow] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [at, setAt] = useState(localInput(start));
  useEffect(() => setAt(localInput(start)), [start]);
  const active = useMemo(() => (accounts ?? []).filter((a) => a.status === "active"), [accounts]);
  const quick = useMemo(() => active.filter((a) => QUICK.includes(a.network)), [active]);
  const others = active.length - quick.length;
  const [chosen, setChosen] = useState<string[]>([]);
  // Start with the portfolio's accounts ticked, like Compose.
  const [prefilled, setPrefilled] = useState(false);
  useEffect(() => {
    if (prefilled || !accounts) return;
    setPrefilled(true);
    if (portfolio) setChosen(portfolio.accountIds.filter((id) => quick.some((a) => a.id === id)));
  }, [prefilled, accounts, portfolio, quick]);
  const [text, setText] = useState("");
  const [image, setImage] = useState<{ id: string; preview: string } | null>(null);
  const [libOpen, setLibOpen] = useState(false);
  const [libBusy, setLibBusy] = useState("");
  const fromLibrary = async (it: LibraryItem) => {
    setLibBusy("Getting the image ready…");
    try { setImage(await forPost(workspaceId, it, "post")); setLibOpen(false); }
    catch (e) { setError((e as Error).message); }
    finally { setLibBusy(""); }
  };
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    textRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); before?.focus?.(); };
  }, [onClose]);

  const picked = quick.filter((a) => chosen.includes(a.id));
  const when = new Date(at);
  const past = Number.isNaN(when.getTime()) || when.getTime() < Date.now() + 60_000;
  const needsImage = picked.some((a) => a.network === "instagram") && !image;
  const tooLong = picked.find((a) => textLength(text, a.network) > TEXT_LIMIT[a.network]);
  // The tightest limit among the ticked accounts, for the counter.
  const limit = picked.reduce<{ n: Network; max: number; used: number } | null>((best, a) => {
    const max = TEXT_LIMIT[a.network];
    return !best || max < best.max ? { n: a.network, max, used: textLength(text, a.network) } : best;
  }, null);
  const hasX = picked.some((a) => a.network === "x");
  const cost = prices && picked.length ? postCost({
    id: "", text, mediaIds: [], mediaUrls: [], scheduledAt: "", status: "scheduled", createdAt: "", createdByName: "",
    targets: picked.map((a) => ({ accountId: a.id, network: a.network, name: a.name, status: "scheduled", url: "", error: "", publishedAt: null })),
    x: hasX ? { link: xHasLink(text) } : null,
  }, prices) : null;
  const wallet = prices?.wallet ? money(prices.creditBalanceMinor, prices.currency as Currency) : null;
  const verified = !!user?.emailVerified;

  const onFile = async (f?: File) => {
    if (!f) return;
    setError(""); setUploading(true);
    try { const id = await uploadImage(workspaceId, await toPostJpeg(f)); setImage({ id, preview: mediaPreview(id) }); }
    catch (e) { setError((e as Error).message); }
    finally { setUploading(false); }
  };
  const more = () => {
    saveDraft({ text, accountIds: chosen, imageId: image?.id });
    window.location.assign(composeUrl(past ? undefined : when, portfolio?.id, true));
  };
  const need = approvalFor(current?.approvalRequired, portfolios, picked.map((a) => a.id), reviewsMine(current));
  const waits = need.needed && !approveNow;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setNeedMoney(false); setBusy(true);
    try {
      const r = await api<{ post: Post }>(`/social/${workspaceId}/posts`, { body: { text, mediaIds: image ? [image.id] : [], accountIds: picked.map((a) => a.id), scheduledAt: when.toISOString(), ...(need.needed && approveNow ? { approveNow: true } : {}) } });
      onDone(r.post);
    } catch (err) {
      setError((err as Error).message);
      setNeedMoney(err instanceof ApiError && ["wallet_low", "wallet_needed", "cap_reached"].includes(err.code));
    } finally { setBusy(false); }
  };

  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer cal-drawer" role="dialog" aria-modal="true" aria-labelledby="quick-h">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="label">New post</span>
            <h2 id="quick-h" style={{ fontSize: 22, textTransform: "uppercase", fontStretch: "125%" }}>{Number.isNaN(when.getTime()) ? "Pick a time" : <>{fmtDayLong(when)}<br /><span className="accent">{fmtTime(when)}</span></>}</h2>
          </div>
          <button className="btn sm" type="button" onClick={onClose}>Close <span className="mono" style={{ fontSize: 11 }}>Esc</span></button>
        </div>

        {!verified ? <p className="notice">Confirm your email address first (see the bar at the top), then you can schedule posts.</p>
          : accounts && !active.length ? (
            <div className="stack" style={{ alignItems: "flex-start" }}>
              <p className="muted">Connect an account first, then come back to schedule your first post.</p>
              <Link className="btn primary" href="/dashboard/settings#accounts">Connect accounts</Link>
            </div>
          ) : (
            <form className="stack" onSubmit={submit}>
              <label className="field">When
                <input type="datetime-local" value={at} min={localInput(new Date())} onChange={(e) => setAt(e.target.value)} />
                {past && <small className="error">That time has passed. Pick a time from now on.</small>}
              </label>
              <BestTimes workspaceId={workspaceId} accountIds={picked.map((a) => a.id)} value={past ? null : when} onPick={(d) => setAt(localInput(d))} />
              <TemplatePicker workspaceId={workspaceId} text={text} accountIds={chosen} onApply={async (r) => {
                setText(r.text);
                const ids = r.accountIds.filter((id) => quick.some((a) => a.id === id));
                if (!chosen.length && ids.length) setChosen(ids);
                if (r.imageId && !image) {
                  try { await fromLibrary((await api<{ item: LibraryItem }>(`/social/${workspaceId}/library/${encodeURIComponent(r.imageId)}`)).item); }
                  catch (e) { setError((e as Error).message); }
                }
              }} />
              <label className="field">Text
                <textarea ref={textRef} value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder="What do you want to share?" />
                {limit && <small className={tooLong ? "error" : undefined}>{limit.used.toLocaleString()} / {limit.max.toLocaleString()} for {NETWORK_LABEL[limit.n]}{tooLong ? `. Too long for ${NETWORK_LABEL[tooLong.network]}.` : ""}</small>}
              </label>
              <SnippetPicker workspaceId={workspaceId} text={text} onText={(t) => setText(t)} textarea={textRef} accountIds={chosen} />
              <AiCaption workspaceId={workspaceId} text={text} networks={[...new Set(picked.map((a) => a.network))]} onUse={(t) => { setText(t); textRef.current?.focus(); }} />
              <div className="row" style={{ gap: 10 }}>
                {image ? (
                  <>
                    <img src={image.preview} alt="" style={{ width: 64, height: 64, objectFit: "cover", border: "2px solid var(--rule)" }} />
                    <button type="button" className="btn sm" onClick={() => setImage(null)}>Remove image</button>
                  </>
                ) : (
                  <label className="btn sm" style={{ cursor: uploading ? "wait" : "pointer" }}>
                    {uploading ? "Uploading…" : "Add an image"}
                    <input type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={(e) => onFile(e.target.files?.[0])} />
                  </label>
                )}
                {!image && <button type="button" className="btn sm" disabled={uploading} onClick={() => setLibOpen(true)}>From library</button>}
                {needsImage && <small className="error">Instagram posts need an image.</small>}
              </div>
              <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
                <legend className="label" style={{ marginBottom: 8 }}>Post to</legend>
                {!accounts ? <p className="muted">Loading accounts…</p> : quick.length ? <AccountPicker accounts={quick} chosen={chosen} onChange={setChosen} portfolios={portfolios} /> : <p className="muted">None of your accounts can take a quick post.</p>}
                {others > 0 && <small className="muted">YouTube, Pinterest and TikTok need a few more choices, so they are in <button type="button" className="link" style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }} onClick={more}>More options</button>.</small>}
              </fieldset>
              {cost && (
                <p className="cost-line">
                  <span>{cost.zero ? "Free post" : <>About <b>{cost.amount}</b></>}{cost.free ? ` · ${cost.free} account${cost.free === 1 ? "" : "s"} with free posts` : ""}</span>
                  {wallet && <span className="muted">Wallet {wallet}</span>}
                </p>
              )}
              {hasX && <small className="muted">X charges for every post, so posts to X are paid from your wallet{xHasLink(text) ? ", and cost more with a link" : ""}.</small>}
              {current && <WalletNudge workspaceId={current.id} manager={current.role === "owner" || current.role === "admin"} />}
              <ApprovalNotice need={need} role={current?.role} approveNow={approveNow} onApproveNow={setApproveNow} />
              {error && <p className="error" role="alert">{error}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}
              <div className="row" style={{ gap: 8 }}>
                <button className="btn primary" disabled={busy || uploading || past || !picked.length || needsImage || !!tooLong || (!text.trim() && !image)}>
                  {busy ? (waits ? "Sending…" : "Scheduling…") : !picked.length ? "Choose accounts" : waits ? "Send for approval" : `Schedule for ${picked.length} account${picked.length === 1 ? "" : "s"}`}
                </button>
                <button type="button" className="btn" onClick={more}>More options →</button>
              </div>
            </form>
          )}
      </aside>
      {libOpen && <LibraryPicker workspaceId={workspaceId} kind="image" busy={libBusy} onPick={fromLibrary} onClose={() => setLibOpen(false)} />}
    </>
  );
}
