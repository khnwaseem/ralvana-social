import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Calendar" };

// Scaffold: the screen is designed; publishing needs the network connections (OAuth) first.
export default function Page() {
  return (
    <>
      <div className="page-h"><h1>Calendar</h1></div>
      <div className="card stack" style={{ alignItems: "flex-start" }}>
        <h2>Coming next</h2>
        <p className="muted">Every scheduled post on every account, by month and week. This opens once your social accounts are connected.</p>
        <Link className="btn" href="/dashboard/settings#accounts">Connect accounts</Link>
      </div>
    </>
  );
}
