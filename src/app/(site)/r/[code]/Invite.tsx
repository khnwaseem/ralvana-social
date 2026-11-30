"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { money, type Currency } from "@/lib/money";
import { accountUrl } from "@/lib/site";
import { useAuth } from "@/lib/auth";

type Offer = { code: string; on: boolean; from: string; friend: { currency: Currency; rewardMinor: number; minRechargeMinor: number; windowDays: number } };
export const REF_COOKIE = "ralvana_ref";

/** Keeps the code for 30 days on every Ralvana site, so signing up later still counts. */
function remember(code: string) {
  const host = window.location.hostname;
  const domain = host.endsWith("ralvana.com") ? "; domain=.ralvana.com" : "";
  document.cookie = `${REF_COOKIE}=${code}; path=/; max-age=${30 * 86400}; samesite=lax${domain}${window.location.protocol === "https:" ? "; secure" : ""}`;
}

export function Invite({ code }: { code: string }) {
  const { user } = useAuth();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [bad, setBad] = useState("");
  useEffect(() => {
    api<Offer>(`/referrals/${encodeURIComponent(code)}`).then((o) => { setOffer(o); if (o.on) remember(o.code); }).catch((e) => setBad((e as Error).message));
  }, [code]);
  const signup = accountUrl("signup", "/dashboard", { ref: code });

  return (
    <section className="wrap sec">
      <div className="card ref-invite stack" style={{ gap: 18, padding: "clamp(20px, 4vw, 40px)" }}>
        {bad ? <>
          <span className="kicker">Invite</span>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 40px)", textTransform: "uppercase", fontStretch: "125%" }}>This invite link doesn&apos;t work</h1>
          <p className="muted" style={{ margin: 0 }}>{bad} You can still sign up for Ralvana Social without it.</p>
          <div className="row"><a className="btn primary lg" href={accountUrl("signup")}>Sign up free</a><Link className="btn lg" href="/">See Ralvana Social</Link></div>
        </> : !offer ? <p className="muted">Opening your invite…</p> : <>
          <span className="kicker">{offer.from} invited you</span>
          {offer.on ? <>
            <div className="big">{money(offer.friend.rewardMinor, offer.friend.currency)} free</div>
            <h1 style={{ fontSize: "clamp(24px, 3.2vw, 34px)", textTransform: "uppercase", fontStretch: "125%", margin: 0 }}>Plan, write and post to every network from one calendar</h1>
            <p className="muted" style={{ margin: 0, fontSize: 17 }}>Sign up for Ralvana Social with {offer.from}&apos;s link. When you make your first recharge of {money(offer.friend.minRechargeMinor, offer.friend.currency)} or more within {offer.friend.windowDays} days, we add {money(offer.friend.rewardMinor, offer.friend.currency)} bonus credit to your wallet. Pay only for what you post.</p>
          </> : <>
            <h1 style={{ fontSize: "clamp(24px, 3.2vw, 34px)", textTransform: "uppercase", fontStretch: "125%", margin: 0 }}>Plan, write and post to every network from one calendar</h1>
            <p className="muted" style={{ margin: 0, fontSize: 17 }}>Our referral bonus is paused right now, but you can still sign up and get free posts on every social account you connect.</p>
          </>}
          <div className="row">
            {user ? <Link className="btn primary lg" href="/dashboard">Open your dashboard</Link> : <a className="btn primary lg" href={signup}>Create your free account →</a>}
            <Link className="btn lg" href="/how-it-works">How it works</Link>
          </div>
          {user ? <small className="muted">You already have a Ralvana account, so this invite is for someone new.</small>
            : <small className="muted">Free to start, no card needed. Bonus credit pays for posts and can&apos;t be refunded. Prices shown in {offer.friend.currency}; you get the bonus in your own currency.</small>}
        </>}
      </div>
    </section>
  );
}
