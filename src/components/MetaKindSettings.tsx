"use client";
// Compose: what a post is on Instagram and on a Facebook Page: a feed post, a Story or a Reel.
// Stories take an image or a video (3 to 60 seconds) and show no text; Reels take a vertical video and
// use the text as the caption. An Instagram Reel can also show in the main feed, and its cover is the
// image added below or a frame of the video. metaProblems says what stops the post going out.
import { PlatformLogo } from "@/components/PlatformLogo";
import { META_KIND_LABEL, META_LIMITS, type MetaKind, type MetaOptions } from "@/lib/social";

type Net = "instagram" | "facebook";
const NET_LABEL: Record<Net, string> = { instagram: "Instagram", facebook: "Facebook" };
type VideoInfo = { name: string; bytes: number; seconds: number; width: number; height: number };
const metaVideo = (name: string) => /\.(mp4|m4v|mov)$/i.test(name);
const len = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} minute${s >= 120 ? "s" : ""}${s % 60 ? ` ${Math.round(s % 60)} seconds` : ""}` : `${s} seconds`);
const size = (b: number) => (b >= 1024 ** 3 ? "1 GB" : `${Math.round(b / 1024 ** 2)} MB`);

const HINT: Record<Net, Record<MetaKind, string>> = {
  instagram: {
    feed: "An image in the feed, with your text as the caption.",
    story: "Shows for 24 hours. An image, or a video of 3 to 60 seconds (up to 100 MB). 9:16 works best. Stories don't show text, so put words on the image itself.",
    reel: "A video of 3 seconds to 15 minutes, up to 300 MB, MP4 or MOV. Vertical (9:16) fills the screen. Your text is the caption.",
  },
  facebook: {
    feed: "Text, a link or an image on the Page's feed.",
    story: "Shows for 24 hours. An image (up to 4 MB) or a vertical video of 3 to 60 seconds. Stories don't show text.",
    reel: "A vertical (9:16) MP4 or MOV of 3 to 90 seconds, at least 540×960. Your text is the description.",
  },
};

/** What stops this post going to Instagram or Facebook as chosen (each a sentence), or []. */
export function metaProblems(kinds: Partial<Record<Net, MetaKind>>, { image, video }: { image: boolean; video: VideoInfo | null }): string[] {
  const out: string[] = [];
  for (const n of Object.keys(kinds) as Net[]) {
    const kind = kinds[n]!;
    const name = NET_LABEL[n], word = META_KIND_LABEL[kind];
    if (kind === "feed") {
      if (video) out.push(`${name} takes videos as a Reel or a Story. Choose Reel or Story for ${name}.`);
      else if (n === "instagram" && !image) out.push("Instagram posts need an image. For a video, choose Reel or Story.");
      continue;
    }
    if (kind === "reel" && !video) { out.push(`${name} Reels need a video.`); continue; }
    if (kind === "story" && !video && !image) { out.push(`${name} Stories need an image or a video.`); continue; }
    if (!video) continue;
    const lim = META_LIMITS[n][kind];
    if (!metaVideo(video.name)) out.push(`${name} ${word}s take MP4 and MOV videos only. Use an MP4 version of this video.`);
    else if (video.bytes > lim.maxBytes) out.push(`This video is over the ${size(lim.maxBytes)} ${name} ${word}s allow. Use a smaller version.`);
    else if (video.seconds > 0 && (video.seconds < lim.minSec || video.seconds > lim.maxSec)) out.push(`${name} ${word}s are ${lim.minSec} seconds to ${len(lim.maxSec)} long. This video is ${len(Math.round(video.seconds))}.`);
    else if (lim.vertical && video.width > 0 && video.width >= video.height) out.push(`${name} ${word}s must be vertical (9:16). This video is ${video.width}×${video.height}.`);
  }
  return out;
}

export function MetaKindSettings({ nets, value, onChange, video, hasImage }: {
  nets: Net[]; value: Record<Net, MetaOptions>; onChange: (n: Net, v: MetaOptions) => void;
  video: VideoInfo | null; hasImage: boolean;
}) {
  const wide = !!video && video.width > 0 && video.width > video.height;
  return (
    <div className="stack meta-kinds" style={{ gap: 14 }}>
      <span className="label">Post type</span>
      {nets.map((n) => {
        const o = value[n];
        return (
          <div key={n} className="stack" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 10 }}>
              <span className="row" style={{ gap: 6, minWidth: 104 }}><PlatformLogo id={n} size={18} /><b>{NET_LABEL[n]}</b></span>
              <div className="seg" role="group" aria-label={`${NET_LABEL[n]} post type`}>
                {(["feed", "story", "reel"] as MetaKind[]).map((k) => (
                  <button key={k} type="button" aria-pressed={o.kind === k} onClick={() => onChange(n, { ...o, kind: k })}>{META_KIND_LABEL[k]}</button>
                ))}
              </div>
            </div>
            <small className="muted">{HINT[n][o.kind]}</small>
            {o.kind !== "feed" && wide && !(n === "facebook" && o.kind === "reel") && <p className="notice" style={{ margin: 0 }}>This video is wider than it is tall, so {NET_LABEL[n]} shows it with bars above and below. A 9:16 video fills the screen.</p>}
            {n === "instagram" && o.kind === "reel" && (
              <div className="stack" style={{ gap: 8, paddingLeft: 12, borderLeft: "3px solid var(--rule)" }}>
                <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
                  <input type="checkbox" checked={o.shareToFeed !== false} onChange={(e) => onChange(n, { ...o, shareToFeed: e.target.checked })} style={{ marginTop: 3 }} />
                  <span><b>Also show it in the main feed</b><br /><small className="muted">Off: it&apos;s only in the Reels tab of the profile.</small></span>
                </label>
                {hasImage ? <small className="muted">Cover: the image you added below.</small> : (
                  <label className="field" style={{ margin: 0, maxWidth: 260 }}>Cover frame (optional)
                    <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                      <input className="input" type="number" inputMode="decimal" min={0} max={video?.seconds ? Math.floor(video.seconds) : 900} step={0.5} value={o.coverAt ?? ""} placeholder="0" onChange={(e) => onChange(n, { ...o, coverAt: e.target.value === "" ? undefined : Number(e.target.value) })} style={{ width: 100 }} />
                      <span className="muted">seconds in</span>
                    </span>
                    <small>Or add a cover image below. Without either, Instagram uses the first frame.</small>
                  </label>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
