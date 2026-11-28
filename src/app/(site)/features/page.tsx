import type { Metadata } from "next";
import Link from "next/link";
import { accountUrl } from "@/lib/site";
import { Platforms } from "@/components/Platforms";

export const metadata: Metadata = { title: "Features", description: "Content calendar, one composer for every network, automatic publishing, approvals, AI help and reports." };

const GROUPS = [
  { k: "Plan", items: [
    ["Content calendar", "Month, week and list views across every account. Drag a post to move it."],
    ["Campaigns and labels", "Group posts by launch, client or theme, and filter the calendar by them."],
    ["Best-time suggestions", "We look at when your audience is active and suggest a time for each network."],
  ] },
  { k: "Publish", items: [
    ["One composer", "Write once, then adjust the text, image crop and hashtags per network."],
    ["Auto-post", "Ralvana publishes on time through each network's official API, and retries if a network is down."],
    ["Queue and recurring slots", "Fill weekly slots and let the queue keep your accounts active."],
  ] },
  { k: "Work as a team", items: [
    ["Roles", "Owner, admin, editor, approver and viewer. Approvers and viewers don't take a paid seat."],
    ["Approvals", "Editors send posts for review. Nothing is published until an approver says yes."],
    ["Comments and history", "Discuss a post where it lives and see every change."],
  ] },
  { k: "Improve", items: [
    ["Analytics", "Reach, engagement and follower growth for each account in one report."],
    ["AI help", "Captions, hashtags, rewrites and translations, paid per AI credit used."],
    ["Exports", "Share a PDF or CSV report with a client or your manager."],
  ] },
];

export default function Features() {
  return (
    <>
      <section className="wrap hero" style={{ paddingBottom: 0 }}>
        <div className="stack" style={{ gap: 18 }}>
          <span className="kicker">Features</span>
          <h1>Everything to plan,<br /><span className="accent">post</span> and grow</h1>
          <p className="lead" style={{ marginTop: 0 }}>Ralvana Social brings your calendar, your posts, your team and your results into one place, for one account or a hundred.</p>
        </div>
      </section>
      {GROUPS.map((g, i) => (
        <section key={g.k} className="wrap sec">
          <div className="sec-h"><h2>{String(i + 1).padStart(2, "0")} / {g.k}</h2></div>
          <div className="cells">{g.items.map(([t, b]) => <div key={t}><h3>{t}</h3><p className="muted">{b}</p></div>)}</div>
        </section>
      ))}
      <Platforms />
      <section className="wrap sec">
        <div className="cta">
          <div className="stack" style={{ gap: 8 }}><h2>Try it on your own accounts</h2><span style={{ color: "#E8ECFF" }}>Every month starts with a free allowance.</span></div>
          <div className="row"><a className="btn lg" href={accountUrl("signup")}>Start free →</a></div>
        </div>
      </section>
    </>
  );
}
