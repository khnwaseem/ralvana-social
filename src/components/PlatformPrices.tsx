"use client";
// What each social platform costs: per connected account a month and per post, plus the X link-post
// price and the video price per GB. Every number comes live from the price book (admin → Pricing →
// Per-platform prices), or from the Enterprise contract in the dashboard. Nothing is hard-coded here.
import { PlatformLogo } from "@/components/PlatformLogo";
import { type Currency, money } from "@/lib/money";
import type { PlatformPrice } from "@/lib/types";

type Props = {
  platforms: PlatformPrice[];
  currency: Currency;
  /** Free each month on the general prices (platform extras have no free allowance). */
  free?: { account: number; post: number; video_gb?: number };
  /** Platforms that can't be connected yet: still listed, marked "coming soon". */
  soon?: string[];
  contract?: boolean;
};

export function PlatformPrices({ platforms, currency, free, soon = [], contract }: Props) {
  const list = platforms;
  const extras = list.some((p) => p.extraAccount || p.extraPost || p.extraLinkPost);
  const r = (n: number) => money(n, currency, "rate");
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="table-box">
        <table className="t plat-prices">
          <thead><tr><th>Platform</th><th>Per account / month</th><th>Per post</th><th>Also</th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.network}>
                <td><span className="row" style={{ gap: 8 }}><PlatformLogo id={p.network} size={28} /><b>{p.label}</b>{soon.includes(p.network) && <span className="badge" style={{ fontSize: 11 }}>Coming soon</span>}</span></td>
                <td className="mono">{r(p.accountRate)}</td>
                <td className="mono">{r(p.postRate)}{p.linkPostRate != null && <><br /><span className="muted" style={{ fontSize: 12 }}>{r(p.linkPostRate)} with a link</span></>}</td>
                <td className="muted" style={{ fontSize: 13 }}>
                  {[p.video && p.videoGbRate ? `Videos ${r(p.videoGbRate)} per GB` : "", p.network === "x" && !contract ? "Paid from your wallet" : ""].filter(Boolean).join(" · ") || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        {free ? `The first ${free.account.toLocaleString()} account${free.account === 1 ? "" : "s"} and ${free.post.toLocaleString()} post${free.post === 1 ? "" : "s"} each month are free${free.video_gb ? `, and ${free.video_gb} GB of video` : ""}` : "Each month starts with a free allowance"}
        {extras ? ", apart from a platform's own extra, which is charged from the first account or post" : ""}.
        {" "}You pay only for posts that go live: failed or cancelled posts are never charged.
        {list.some((p) => p.network === "x") ? " X charges for every post it carries, more when the post has a link, so X costs more." : ""}
      </p>
    </div>
  );
}
