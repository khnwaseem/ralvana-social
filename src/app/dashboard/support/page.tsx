"use client";
// Contact us: chat with the Ralvana team (components/SupportChat.tsx), plus the support email.
import Link from "next/link";
import { Suspense } from "react";
import { useAuth } from "@/lib/auth";
import { SupportChat } from "@/components/SupportChat";
import { MailIcon, mailto, useSupport } from "@/components/Support";

function ContactUs() {
  const { current } = useAuth();
  const s = useSupport();
  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">Help</span><h1>Contact us</h1></div>
        <a className="btn" href={mailto(s.email, current?.name)}><MailIcon /> {s.email}</a>
      </div>
      <p className="muted" style={{ maxWidth: "70ch", marginTop: -8 }}>Send the Ralvana team a message. We answer here and email you when we do, so you can close this page. Learning your way around? The <Link className="link" href="/dashboard/guide">video guide</Link> shows every feature.</p>
      <SupportChat product="social" workspaceId={current?.id} />
    </>
  );
}
export default function ContactUsPage() { return <Suspense><ContactUs /></Suspense>; }
