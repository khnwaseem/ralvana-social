"use client";
// One platform's price, live from the price book (admin → Pricing), in the visitor's currency.
// Used on /platforms/<id>. Nothing here is hard-coded: it shows what GET /pricing/social returns.
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/money";
import type { Pricing } from "@/lib/types";

const mb = (n: number) => (n >= 1024 && n % 1024 === 0 ? `${n / 1024} GB` : `${n} MB`);

export function PlatformLivePrice({ network, name }: { network: string; name: string }) {
  const [p, setP] = useState<Pricing | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api<Pricing>("/pricing/social").then(setP).catch(() => setFailed(true)); }, []);
  const t = p?.accountTypes.business;
  const x = t?.platforms?.find((r) => r.network === network);
  if (failed || (p && !x)) return <p className="muted">See the <Link className="link" href="/pricing">pricing page</Link> for what {name} posts cost.</p>;
  if (!p || !t || !x) return <p className="muted" aria-busy="true">Loading prices…</p>;
  const r = (n: number) => money(n, p.currency, "rate");
  const rates = (t.rates ?? {}) as Record<string, number>;
  const b = t.videoBands;
  // Video sizes (newer price books): free, medium and large per video, then per GB above the large size.
  const video: [string, string][] = !x.video ? [] : b && (rates.video_m != null || rates.video_l != null)
    ? [
        [`Video up to ${mb(b.freeMb)}`, "Free"],
        [`Video up to ${mb(b.midMb)}`, rates.video_m ? r(rates.video_m) : "Free"],
        [`Video up to ${mb(b.largeMb)}`, rates.video_l ? r(rates.video_l) : "Free"],
        [`Above ${mb(b.largeMb)}`, x.videoGbRate ? `+ ${r(x.videoGbRate)} per GB` : "Free"],
      ]
    : x.videoGbRate ? [["Video uploads", `${r(x.videoGbRate)} per GB`]] : [];
  const rows: [string, string][] = [
    ["Connecting an account", x.accountRate ? `${r(x.accountRate)} a month` : "Free"],
    ["Each post that goes live", r(x.postRate)],
    ...(x.linkPostRate != null ? [["A post with a link", r(x.linkPostRate)] as [string, string]] : []),
    ...video,
  ];
  const extra = x.extraPost > 0 || (x.extraLinkPost ?? 0) > 0;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="table-box">
        <table className="t"><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td className="mono" style={{ textAlign: "right" }}>{v}</td></tr>)}</tbody></table>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        Prices in {p.currency}, for Personal and Business workspaces.{video.length > 1 ? " A video's price is on top of the post price, for each account it goes to." : ""}{" "}
        {t.welcomePosts && !extra ? `Each ${name} account you connect gets its first ${t.welcomePosts} posts free. ` : ""}
        {extra ? `${name} charges for every post it carries, so these posts are paid from your wallet from the first one. ` : ""}
        Failed or cancelled posts are never charged. <Link className="link" href="/pricing">All prices →</Link>
      </p>
    </div>
  );
}
