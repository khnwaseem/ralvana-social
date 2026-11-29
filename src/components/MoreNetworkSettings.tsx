"use client";
// Compose settings for Telegram, Mastodon, Tumblr and Snapchat.
// Telegram: send without a sound, no link preview. Mastodon: who can see it, a content warning, alt
// text and sensitive media. Tumblr: tags, publish / draft / queue, alt text for the image.
// Snapchat: Story or Spotlight, how long a Story stays up, a link sticker.
import { AiAltButton } from "@/components/AiTools";
import {
  MASTODON_ALT_MAX, MASTODON_SPOILER_MAX, MASTODON_VISIBILITY_LABEL, SNAPCHAT_LINK_TEXT_MAX, SNAPCHAT_TTL_LABEL, TUMBLR_ALT_MAX, TUMBLR_STATE_LABEL, TUMBLR_TAGS_MAX,
  type MastodonOptions, type MastodonVisibility, type SnapchatOptions, type SnapchatTtl, type TelegramOptions, type TumblrOptions, type TumblrState,
} from "@/lib/social";

export function TelegramSettings({ value, onChange, media }: { value: TelegramOptions; onChange: (v: TelegramOptions) => void; media: boolean }) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="label">Telegram</span>
      <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
        <input type="checkbox" checked={!!value.silent} onChange={(e) => onChange({ ...value, silent: e.target.checked })} style={{ marginTop: 3 }} />
        <span><b>Send silently</b><br /><small className="muted">Members get the post without a notification sound.</small></span>
      </label>
      {!media && (
        <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
          <input type="checkbox" checked={!!value.noPreview} onChange={(e) => onChange({ ...value, noPreview: e.target.checked })} style={{ marginTop: 3 }} />
          <span><b>No link preview</b><br /><small className="muted">Telegram won&apos;t show a card for the first link in the text.</small></span>
        </label>
      )}
      {media && <small className="muted">With an image or video, Telegram allows up to 1,024 characters of text. Videos can be up to 50 MB.</small>}
    </div>
  );
}

export function MastodonSettings({ value, onChange, media, workspaceId, imageId, postText }: {
  value: MastodonOptions; onChange: (v: MastodonOptions) => void; media: "image" | "video" | null; workspaceId: string; imageId?: string; postText: string;
}) {
  const vis = value.visibility ?? "public";
  return (
    <div className="stack" style={{ gap: 12 }}>
      <span className="label">Mastodon</span>
      <label className="field" style={{ margin: 0 }}>Who can see it
        <select className="input" value={vis} onChange={(e) => onChange({ ...value, visibility: e.target.value as MastodonVisibility })}>
          {(Object.keys(MASTODON_VISIBILITY_LABEL) as MastodonVisibility[]).map((k) => <option key={k} value={k}>{MASTODON_VISIBILITY_LABEL[k]}</option>)}
        </select>
      </label>
      <label className="field" style={{ margin: 0 }}>Content warning (optional)
        <input className="input" value={value.spoiler ?? ""} maxLength={MASTODON_SPOILER_MAX} onChange={(e) => onChange({ ...value, spoiler: e.target.value })} placeholder="e.g. Food, Spoilers" />
        <small>People see this first and tap to read the post. Common on Mastodon for topics some people want to skip.</small>
      </label>
      {media && (
        <>
          <label className="field" style={{ margin: 0 }}>Alt text for Mastodon (optional)
            <input className="input" value={value.altText ?? ""} maxLength={MASTODON_ALT_MAX} onChange={(e) => onChange({ ...value, altText: e.target.value })} placeholder={`Describe the ${media} for people who can't see it`} />
            <small>Many people on Mastodon only boost posts whose images have alt text.</small>
          </label>
          {media === "image" && <AiAltButton workspaceId={workspaceId} mediaId={imageId} network="mastodon" postText={postText} onUse={(alt) => onChange({ ...value, altText: alt })} />}
          <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
            <input type="checkbox" checked={!!value.sensitive} onChange={(e) => onChange({ ...value, sensitive: e.target.checked })} style={{ marginTop: 3 }} />
            <span><b>Mark the {media} as sensitive</b><br /><small className="muted">It&apos;s blurred until someone taps it.</small></span>
          </label>
        </>
      )}
    </div>
  );
}

/** "baking, #bread" → ["baking", "bread"]. */
export const tumblrTags = (s: string) => [...new Set(s.split(",").map((t) => t.trim().replace(/^#+/, "").trim()).filter(Boolean))];

export function TumblrSettings({ value, tags, onTags, onChange, image, workspaceId, imageId, postText }: {
  value: TumblrOptions; tags: string; onTags: (s: string) => void; onChange: (v: TumblrOptions) => void; image: boolean; workspaceId: string; imageId?: string; postText: string;
}) {
  const n = tumblrTags(tags).length;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <span className="label">Tumblr</span>
      <label className="field" style={{ margin: 0 }}>Tags (optional)
        <input className="input" value={tags} onChange={(e) => onTags(e.target.value)} placeholder="baking, bread, recipes" />
        <small className={n > TUMBLR_TAGS_MAX ? "error" : undefined}>{n > TUMBLR_TAGS_MAX ? `Up to ${TUMBLR_TAGS_MAX} tags.` : "Separate tags with commas. Tags are how people find posts on Tumblr."}</small>
      </label>
      <label className="field" style={{ margin: 0 }}>On Tumblr
        <select className="input" value={value.state ?? "published"} onChange={(e) => onChange({ ...value, state: e.target.value as TumblrState })}>
          {(Object.keys(TUMBLR_STATE_LABEL) as TumblrState[]).map((k) => <option key={k} value={k}>{TUMBLR_STATE_LABEL[k]}</option>)}
        </select>
      </label>
      {image && (
        <>
          <label className="field" style={{ margin: 0 }}>Alt text for Tumblr (optional)
            <input className="input" value={value.altText ?? ""} maxLength={TUMBLR_ALT_MAX} onChange={(e) => onChange({ ...value, altText: e.target.value })} placeholder="Describe the image for people who can't see it" />
          </label>
          <AiAltButton workspaceId={workspaceId} mediaId={imageId} network="tumblr" postText={postText} onUse={(alt) => onChange({ ...value, altText: alt })} />
        </>
      )}
    </div>
  );
}

/** Snapchat: a Story (image or video) or a Spotlight (video only), how long a Story stays up, and a link sticker. */
export function SnapchatSettings({ value, onChange, video }: { value: SnapchatOptions; onChange: (v: SnapchatOptions) => void; video: boolean }) {
  const kind = value.kind ?? "story";
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="label">Snapchat</span>
      <label className="field" style={{ margin: 0 }}>Post as
        <select className="input" value={kind} onChange={(e) => onChange({ ...value, kind: e.target.value as SnapchatOptions["kind"] })}>
          <option value="story">Story (image or video)</option>
          <option value="spotlight" disabled={!video}>Spotlight (video only){video ? "" : ": add a video first"}</option>
        </select>
        <small className="muted">{kind === "spotlight"
          ? "Spotlight shows the video to people beyond your subscribers. The post text is its description (up to 160 characters, hashtags welcome)."
          : "The post text becomes a one-line caption on the Snap (up to 250 characters, no emoji)."}</small>
      </label>
      {kind === "story" && (
        <label className="field" style={{ margin: 0 }}>Story stays up for
          <select className="input" value={value.ttl ?? "ONE_DAY"} onChange={(e) => onChange({ ...value, ttl: e.target.value as SnapchatTtl })}>
            {(Object.keys(SNAPCHAT_TTL_LABEL) as SnapchatTtl[]).map((k) => <option key={k} value={k}>{SNAPCHAT_TTL_LABEL[k]}</option>)}
          </select>
        </label>
      )}
      <label className="field" style={{ margin: 0 }}>Link sticker (optional)
        <input className="input" type="url" inputMode="url" value={value.link ?? ""} onChange={(e) => onChange({ ...value, link: e.target.value })} placeholder="https://your-site.com/page" />
      </label>
      {!!value.link?.trim() && (
        <label className="field" style={{ margin: 0 }}>Sticker text (optional)
          <input className="input" value={value.linkText ?? ""} maxLength={SNAPCHAT_LINK_TEXT_MAX} onChange={(e) => onChange({ ...value, linkText: e.target.value })} placeholder="Shop now" />
        </label>
      )}
      <small className="muted">Snapchat adds a caption or link only to vertical (9:16) videos.</small>
    </div>
  );
}
