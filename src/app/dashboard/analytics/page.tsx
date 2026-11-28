import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Analytics" };

// Scaffold: the screen is designed; publishing needs the network connections (OAuth) first.
export default function Page() {
  return (
    <>
      <div className="page-h"><h1>Analytics</h1></div>
      <div className="card stack" style={{ alignItems: "flex-start" }}>
        <h2>Coming next</h2>
        <p className="muted">Reach, engagement and follower growth per account. This opens once your social accounts are connected.</p>
        <Link className="btn" href="/dashboard/settings#accounts">Connect accounts</Link>
      </div>
    </>
  );
}
