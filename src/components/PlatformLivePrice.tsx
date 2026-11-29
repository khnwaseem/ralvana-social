"use client";
// One platform's price, live from the price book (admin → Pricing), in the visitor's currency.
// Used on /platforms/<id>. Nothing here is hard-coded: it shows what GET /pricing/social returns.
import Link from "next/link";
import { useEffect, useState } from "react";
import { videoSummary } from "@/lib/video";
import { api } from "@/lib/api";
import { money } from "@/lib/money";
import type { Pricing } from "@/lib/types";

export function PlatformLivePrice({ network, name }: { network: string; name: string }) {
  const [p, setP] = useState<Pricing | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { api<Pricing>("/pricing/social").then(setP).catch(() => setFailed(true)); }, []);
  const t = p?.accountTypes.business;
  const x = t?.platforms?.find((r) => r.network === network);
  if (failed || (p && !x)) return <p className="muted">See the <Link className="link" href="/pricing">pricing page</Link> for what {name} posts cost.</p>;
  if (!p || !t || !x) return <p className="muted" aria-busy="true">Loading prices…</p>;
  const r = (n: number) => money(n, p.currency, "rate");
  const rows: [string, string][] = [
    ["Connecting an account", x.accountRate ? `${r(x.accountRate)} a month` : "Free"],
    ["Each post that goes live", r(x.postRate)],
    ...(x.linkPostRate != null ? [["A post with a link", r(x.linkPostRate)] as [string, string]] : []),
    ...(x.video && t.rates ? [["Videos, by size", videoSummary(t.rates, t.videoBands, p.currency)] as [string, string]] : []),
  ];
  const extra = x.extraPost > 0 || (x.extraLinkPost ?? 0) > 0;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="table-box">
        <table className="t"><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td className="mono" style={{ textAlign: "right" }}>{v}</td></tr>)}</tbody></table>
      </div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        Prices in {p.currency}, for Personal and Business workspaces. {t.welcomePosts && !extra ? `Each ${name} account you connect gets its first ${t.welcomePosts} posts free. ` : ""}
        {extra ? `${name} charges for every post it carries, so these posts are paid from your wallet from the first one. ` : ""}
        Failed or cancelled posts are never charged. <Link className="link" href="/pricing">All prices →</Link>
      </p>
    </div>
  );
}
