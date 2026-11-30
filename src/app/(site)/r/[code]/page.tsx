// A friend's invite link: social.ralvana.com/r/CODE. Shows what the invite offers, remembers the
// code for 30 days (a cookie on .ralvana.com, read by the sign-up form on ralvana.com), and sends
// the visitor to sign up with it.
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Invite } from "./Invite";

export const metadata: Metadata = pageMeta({ title: "You're invited", description: "A friend invited you to Ralvana Social: plan, write and schedule your posts for every network from one calendar. Sign up with their link for bonus credit.", path: "/r", noindex: true });

export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Invite code={code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)} />;
}
