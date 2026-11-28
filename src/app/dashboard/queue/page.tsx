import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Queue" };

// Scaffold: the screen is designed; publishing needs the network connections (OAuth) first.
export default function Page() {
  return (
    <>
      <div className="page-h"><h1>Queue</h1></div>
      <div className="card stack" style={{ alignItems: "flex-start" }}>
        <h2>Coming next</h2>
        <p className="muted">Recurring weekly slots that the queue fills in order. This opens once your social accounts are connected.</p>
        <Link className="btn" href="/dashboard/settings#accounts">Connect accounts</Link>
      </div>
    </>
  );
}
