"use client";
// What each social platform costs: per connected account a month and per post, plus the X link-post
// price and the video price by size. Every number comes live from the price book (admin → Pricing →
// Per-platform prices), or from the Enterprise contract in the dashboard. Nothing is hard-coded here.
import { PlatformLogo } from "@/components/PlatformLogo";
import { type Currency, money } from "@/lib/money";
import type { PlatformPrice } from "@/lib/types";
import { DEFAULT_VIDEO_BANDS, sizeText, videoSummary, type VideoBands } from "@/lib/video";

type Props = {
  platforms: PlatformPrice[];
  currency: Currency;
  /** Free each month on the general prices (0 with pay per post). */
  free?: { account: number; post: number; video_gb?: number };
  /** Video prices by size (shown once below the table). */
  video?: { rates: Partial<Record<string, number>>; bands?: VideoBands };
  /** Free posts each connected social account gets once. */
  welcomePosts?: number;
  /** Platforms that can't be connected yet: still listed, marked "coming soon". */
  soon?: string[];
  contract?: boolean;
};

export function PlatformPrices({ platforms, currency, free, welcomePosts = 0, soon = [], contract, video }: Props) {
  const list = platforms;
  const extras = list.some((p) => p.extraAccount || p.extraPost || p.extraLinkPost);
  const r = (n: number) => money(n, currency, "rate");
  // Instagram and Facebook take Stories and Reels too, each with its own extra if the admin set one.
  const story = video?.rates.story_post ?? 0, reel = video?.rates.reel_post ?? 0;
  const metaKinds = (n: string) => (n === "facebook" || n === "instagram" ? `Stories and Reels${story || reel ? ` (${[story ? `+${r(story)} a Story` : "", reel ? `+${r(reel)} a Reel` : ""].filter(Boolean).join(", ")})` : ""}` : "");
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="table-box">
        <table className="t plat-prices">
          <thead><tr><th>Platform</th><th>Connecting</th><th>Per post</th><th>Also</th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.network}>
                <td><span className="row" style={{ gap: 8 }}><PlatformLogo id={p.network} size={28} /><b>{p.label}</b>{soon.includes(p.network) && <span className="badge" style={{ fontSize: 11 }}>Coming soon</span>}</span></td>
                <td className="mono">{p.accountRate ? `${r(p.accountRate)} / month` : "Free"}</td>
                <td className="mono">{r(p.postRate)}{p.linkPostRate != null && <><br /><span className="muted" style={{ fontSize: 12 }}>{r(p.linkPostRate)} with a link</span></>}</td>
                <td className="muted" style={{ fontSize: 13 }}>
                  {[metaKinds(p.network), p.video && video ? `Videos free up to ${sizeText((video.bands ?? DEFAULT_VIDEO_BANDS).freeMb)}` : p.video && p.videoGbRate ? `Videos ${r(p.videoGbRate)} per GB` : "", p.network === "x" && !contract ? "Paid from your wallet" : ""].filter(Boolean).join(" · ") || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        {list.every((p) => !p.accountRate) ? "Connect as many accounts as you like for free. " : ""}
        You pay only for posts that go live: failed or cancelled posts are never charged.
        {welcomePosts ? ` Each social account you connect gets its first ${welcomePosts} posts free, once (connecting it again, or in another workspace, doesn't start them again). X posts cost from the first one.` : ""}
        {free?.post ? ` ${free.post.toLocaleString()} posts each month are free${extras ? ", apart from a platform's own extra" : ""}.` : ""}
        {video && list.some((p) => p.video) ? ` Videos, on each account they go to: ${videoSummary(video.rates, video.bands, currency)}.` : ""}
        {list.some((p) => p.network === "x") ? " X charges for every post it carries, more when the post has a link, so X costs more." : ""}
      </p>
    </div>
  );
}
