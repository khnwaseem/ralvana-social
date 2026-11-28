"use client";
// Compose → TikTok. Follows TikTok's Content Sharing Guidelines: the creator's nickname and picture are
// shown, read fresh from TikTok; who can see the post is picked by the person (no default) from the
// choices TikTok gives for that account; comments, duets and stitches start off and are greyed out
// when the creator switched them off in TikTok; "Disclose commercial content" asks whether it promotes
// their own brand, someone else's (branded content, which can't be private), or both; the right
// declaration is shown before publishing. Drafts go to the creator's TikTok inbox instead.
import { Avatar } from "@/components/Avatar";
import { TIKTOK_PHOTO_TITLE_MAX, TIKTOK_PRIVACY_LABEL, type SocialAccount, type TikTokCreator, type TikTokOptions, type TikTokPrivacy } from "@/lib/social";

export type CreatorState = TikTokCreator | string | null; // null while loading, string on error

const PRIVACY_ORDER: TikTokPrivacy[] = ["PUBLIC_TO_EVERYONE", "FOLLOWER_OF_CREATOR", "MUTUAL_FOLLOW_FRIENDS", "SELF_ONLY"];
const fmtLength = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** What stops a TikTok post from going out, or "" if nothing. */
export function tiktokProblem(o: TikTokOptions, accounts: SocialAccount[], creators: Record<string, CreatorState>, { audited, videoSeconds }: { audited: boolean; videoSeconds: number | null }) {
  if (o.commercial && !o.brandOrganic && !o.brandedContent) return "You need to indicate if your content promotes yourself, a third party, or both.";
  for (const a of accounts) {
    const c = creators[a.id];
    if (c === null || c === undefined) return `Loading ${a.name}'s TikTok settings…`;
    if (typeof c === "string") return c;
    if (videoSeconds && c.maxVideoSeconds && videoSeconds > c.maxVideoSeconds) return `${a.name} can post TikTok videos up to ${fmtLength(c.maxVideoSeconds)} long. This one is ${fmtLength(videoSeconds)}.`;
    if (o.mode === "direct") {
      const p = o.privacy[a.id];
      if (!p) return `Choose who can see the TikTok post for ${a.name}.`;
      if (!c.privacyOptions.includes(p) || (!audited && p !== "SELF_ONLY")) return `Choose who can see the TikTok post for ${a.name} again.`;
      if (o.brandedContent && p === "SELF_ONLY") return "Branded content visibility cannot be set to private.";
    }
  }
  return "";
}

/** The declaration TikTok asks apps to show before publishing. */
export function tiktokDeclaration(o: TikTokOptions) {
  return o.commercial && o.brandedContent
    ? <>By posting, you agree to TikTok&apos;s <a className="link" href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noopener noreferrer">Branded Content Policy</a> and <a className="link" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noopener noreferrer">Music Usage Confirmation</a>.</>
    : <>By posting, you agree to TikTok&apos;s <a className="link" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noopener noreferrer">Music Usage Confirmation</a>.</>;
}

export function TikTokSettings({ accounts, creators, options, onChange, audited, photo }: {
  accounts: SocialAccount[]; creators: Record<string, CreatorState>; options: TikTokOptions; onChange: (o: TikTokOptions) => void; audited: boolean; photo: boolean;
}) {
  const o = options;
  const set = (p: Partial<TikTokOptions>) => onChange({ ...o, ...p });
  const loaded = accounts.map((a) => creators[a.id]).filter((c): c is TikTokCreator => !!c && typeof c === "object");
  // An interaction can be switched on only if every chosen account allows it.
  const off = { comment: loaded.some((c) => c.commentDisabled), duet: loaded.some((c) => c.duetDisabled), stitch: loaded.some((c) => c.stitchDisabled) };
  const label = o.brandedContent ? "Paid partnership" : o.brandOrganic ? "Promotional content" : "";
  const direct = o.mode === "direct";

  return (
    <div className="stack" style={{ gap: 12 }}>
      <span className="label">TikTok</span>
      <div className="seg" role="group" aria-label="How to send it to TikTok">
        <button type="button" aria-pressed={direct} onClick={() => set({ mode: "direct" })}>Post directly</button>
        <button type="button" aria-pressed={!direct} onClick={() => set({ mode: "draft" })}>Send as a draft</button>
      </div>
      <small className="muted">{direct
        ? "Ralvana posts it to the TikTok profile."
        : "It lands in the TikTok app's inbox. Tap the notification there to add sounds or effects and post it. TikTok keeps up to 5 waiting drafts per account."}</small>
      {direct && !audited && (
        <p className="notice" style={{ margin: 0 }}>Until TikTok finishes reviewing Ralvana, direct posts are &quot;Only me&quot; and the TikTok account must be set to Private (TikTok app → Settings and privacy → Privacy). You can change who sees each post in the TikTok app afterwards, or send it as a draft.</p>
      )}

      {accounts.map((a) => {
        const c = creators[a.id];
        return (
          <div key={a.id} className="stack" style={{ gap: 6 }}>
            {c === null || c === undefined ? <span className="muted" style={{ fontSize: 13 }}>Loading {a.name}&apos;s TikTok settings…</span>
              : typeof c === "string" ? <span className="error" style={{ fontSize: 13 }}>{a.name}: {c}</span>
              : (
                <>
                  <span className="row" style={{ gap: 8 }}>
                    <Avatar src={c.avatarUrl || a.pictureUrl} name={c.nickname || a.name} size={28} />
                    <span>Posting as <b>{c.nickname || a.name}</b>{c.username ? <span className="muted"> @{c.username}</span> : null}</span>
                  </span>
                  {direct && (
                    <label className="field" style={{ margin: 0 }}>Who can see this post
                      <select className="input" value={o.privacy[a.id] ?? ""} required onChange={(e) => set({ privacy: { ...o.privacy, [a.id]: e.target.value as TikTokPrivacy } })}>
                        <option value="" disabled>Choose…</option>
                        {PRIVACY_ORDER.filter((p) => c.privacyOptions.includes(p)).map((p) => {
                          const locked = !audited && p !== "SELF_ONLY";
                          const branded = o.brandedContent && p === "SELF_ONLY";
                          return (
                            <option key={p} value={p} disabled={locked || branded} title={branded ? "Branded content visibility cannot be set to private." : locked ? "Available once TikTok approves Ralvana" : undefined}>
                              {TIKTOK_PRIVACY_LABEL[p]}{locked ? " (after TikTok's review)" : branded ? " (not for branded content)" : ""}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  )}
                </>
              )}
          </div>
        );
      })}

      {photo && (
        <label className="field">TikTok photo title (optional)
          <input className="input" value={o.title} maxLength={TIKTOK_PHOTO_TITLE_MAX} onChange={(e) => set({ title: e.target.value })} placeholder="A short title for the photo post" />
          <small>{o.title.length} of {TIKTOK_PHOTO_TITLE_MAX} characters. The text below is the description.</small>
        </label>
      )}

      {direct && (
        <>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
            <legend className="label" style={{ marginBottom: 8 }}>Allow people to</legend>
            <div className="row" style={{ gap: "8px 20px" }}>
              <label className="row" style={{ gap: 6 }} title={off.comment ? "Comments are switched off for this account in TikTok" : undefined}>
                <input type="checkbox" checked={o.allowComment && !off.comment} disabled={off.comment} onChange={(e) => set({ allowComment: e.target.checked })} /> Comment
              </label>
              {!photo && (
                <>
                  <label className="row" style={{ gap: 6 }} title={off.duet ? "Duets are switched off for this account in TikTok" : undefined}>
                    <input type="checkbox" checked={o.allowDuet && !off.duet} disabled={off.duet} onChange={(e) => set({ allowDuet: e.target.checked })} /> Duet
                  </label>
                  <label className="row" style={{ gap: 6 }} title={off.stitch ? "Stitches are switched off for this account in TikTok" : undefined}>
                    <input type="checkbox" checked={o.allowStitch && !off.stitch} disabled={off.stitch} onChange={(e) => set({ allowStitch: e.target.checked })} /> Stitch
                  </label>
                </>
              )}
            </div>
            {(off.comment || (!photo && (off.duet || off.stitch))) && <small className="muted">Greyed-out options are switched off in the account&apos;s TikTok settings.</small>}
          </fieldset>

          <div className="stack" style={{ gap: 6 }}>
            <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
              <input type="checkbox" checked={!!o.commercial} onChange={(e) => set({ commercial: e.target.checked, ...(e.target.checked ? {} : { brandOrganic: false, brandedContent: false }) })} style={{ marginTop: 3 }} />
              <span><b>Disclose commercial content</b><br /><small className="muted">Turn this on if the post promotes yourself, a brand, product or service.</small></span>
            </label>
            {o.commercial && (
              <div className="stack" style={{ gap: 6, paddingLeft: 26 }}>
                <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
                  <input type="checkbox" checked={o.brandOrganic} onChange={(e) => set({ brandOrganic: e.target.checked })} style={{ marginTop: 3 }} />
                  <span><b>Your brand</b><br /><small className="muted">You are promoting yourself or your own business.</small></span>
                </label>
                <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }} title={!audited ? "Branded content can't be private, so it's available once TikTok approves Ralvana" : undefined}>
                  <input type="checkbox" checked={o.brandedContent} disabled={!audited} onChange={(e) => set({ brandedContent: e.target.checked })} style={{ marginTop: 3 }} />
                  <span><b>Branded content</b><br /><small className="muted">You are promoting another brand or a third party.{!audited ? " Available once TikTok approves Ralvana (branded content can't be private)." : ""}</small></span>
                </label>
                {label
                  ? <p className="notice" style={{ margin: 0 }}>Your {photo ? "photo" : "video"} will be labeled as &quot;{label}&quot;.</p>
                  : <small className="error">You need to indicate if your content promotes yourself, a third party, or both.</small>}
              </div>
            )}
          </div>
        </>
      )}

      <small className="muted">After you publish, it may take a few minutes for TikTok to process the post and show it on the profile.</small>
    </div>
  );
}
