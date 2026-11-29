"use client";
// Get started (on Home, for people who can post): take the tour, connect a channel, schedule a first
// post from a sample. Each step is ticked from the workspace itself (a connected account, a post), so it's
// right on every device. A brand-new workspace gets the tour on its first visit. "Hide" puts the card
// away in this browser; "Get started" at the top of Home brings it back.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SamplePosts } from "@/components/SamplePosts";
import { Tour } from "@/components/Tour";
import { composeSample, getStartedHidden, setGetStartedHidden, setTourSeen, tourSeen } from "@/lib/onboarding";
import { canPost, useAccounts, usePosts } from "@/lib/social";
import type { Workspace } from "@/lib/types";

export function GetStarted({ workspace: w }: { workspace: Workspace }) {
  const router = useRouter();
  const [hidden, setHidden] = useState<boolean | null>(null);
  const [toured, setToured] = useState(true);
  const [touring, setTouring] = useState(false);
  useEffect(() => { setHidden(getStartedHidden(w.id)); setToured(tourSeen(w.id)); }, [w.id]);
  const show = hidden === false && canPost(w.role);
  const { accounts } = useAccounts(show ? w.id : undefined);
  const { posts } = usePosts(show ? w.id : undefined);

  // A brand-new workspace (nothing connected, never toured here) starts with the tour.
  useEffect(() => {
    if (show && accounts && !accounts.length && !tourSeen(w.id)) setTouring(true);
  }, [show, accounts, w.id]);
  const endTour = () => { setTouring(false); setTourSeen(w.id); setToured(true); };
  const hide = (v: boolean) => { setGetStartedHidden(w.id, v); setHidden(v); };

  if (!canPost(w.role) || hidden === null) return null;
  if (hidden) {
    return <button type="button" className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => hide(false)}>Show Get started</button>;
  }
  if (!accounts || !posts) return touring ? <Tour onClose={endTour} /> : null;

  const connected = accounts.some((a) => a.status === "active");
  const posted = posts.length > 0;
  const steps = [toured, connected, posted];
  const doneCount = steps.filter(Boolean).length;
  const all = doneCount === steps.length;
  const now = steps.findIndex((d) => !d);

  return (
    <section id="get-started" className="card stack get-started" aria-labelledby="gs-title">
      {touring && <Tour onClose={endTour} />}
      <div className="row between" style={{ alignItems: "flex-start" }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">Get started · {doneCount} of {steps.length} done</span>
          <h2 id="gs-title" style={{ fontSize: 22, textTransform: "uppercase" }}>{all ? "You're all set" : "Your first post in two minutes"}</h2>
        </div>
        <button type="button" className="btn sm" onClick={() => hide(true)}>Hide</button>
      </div>
      <div className="gs-bar" role="progressbar" aria-label="Get started" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount}><span style={{ width: `${(doneCount / steps.length) * 100}%` }} /></div>

      <ol className="gs-steps">
        <li className={toured ? "done" : now === 0 ? "now" : ""}>
          <span className="gs-n" aria-hidden="true">{toured ? "✓" : 1}</span>
          <div className="stack" style={{ gap: 4 }}>
            <b>Take the 30-second tour</b>
            <span className="muted">See where everything lives, or <Link className="link" href="/dashboard/guide">watch the video guide</Link> for every feature.</span>
          </div>
          <button type="button" className={`btn sm${!toured ? " primary" : ""}`} onClick={() => setTouring(true)}>{toured ? "Take it again" : "Start tour"}</button>
        </li>
        <li className={connected ? "done" : now === 1 ? "now" : ""}>
          <span className="gs-n" aria-hidden="true">{connected ? "✓" : 2}</span>
          <div className="stack" style={{ gap: 4 }}>
            <b>Connect a channel</b>
            <span className="muted">{connected ? `${accounts.filter((a) => a.status === "active").length} connected. Add more any time.` : "Instagram, Facebook, LinkedIn, YouTube, X, Threads and more. Your first posts on each one are free."}</span>
          </div>
          <Link className={`btn sm${!connected ? " primary" : ""}`} href="/dashboard/settings#accounts">{connected ? "Add another" : "Connect"}</Link>
        </li>
        <li className={posted ? "done" : connected ? "now" : ""}>
          <span className="gs-n" aria-hidden="true">{posted ? "✓" : 3}</span>
          <div className="stack" style={{ gap: 4 }}>
            <b>Schedule your first post</b>
            <span className="muted">{posted ? "Done. It's on your calendar." : "Pick a sample below, change a few words, press Schedule."}</span>
          </div>
          {posted ? <Link className="btn sm" href="/dashboard/calendar">Open calendar</Link> : <Link className="btn sm" href="/dashboard/compose">Write my own</Link>}
        </li>
      </ol>

      {!posted && (
        connected ? (
          <div className="stack" style={{ gap: 10 }}>
            <span className="label">Pick a sample post · what kind of business are you?</span>
            <SamplePosts pickLabel="Use this post →" onPick={(s) => router.push(composeSample(s, accounts))} />
          </div>
        ) : (
          <p className="muted" style={{ fontSize: 14 }}>Once a channel is connected, sample posts for your kind of business show up here, ready to schedule.</p>
        )
      )}
      {all && (
        <div className="row">
          <Link className="btn primary" href="/dashboard/calendar">Plan the rest of the month</Link>
          <button type="button" className="btn" onClick={() => hide(true)}>Done, hide this</button>
        </div>
      )}
    </section>
  );
}

/**
 * Back on Settings from a network's sign-in (?connect=ok) with nothing posted yet: point to the next
 * step, a first post from a sample, unless Get started was hidden.
 */
export function NextAfterConnect({ workspace: w }: { workspace: Workspace }) {
  const params = useSearchParams();
  const ok = params.get("connect") === "ok" && canPost(w.role);
  const [hidden, setHidden] = useState(true);
  useEffect(() => { setHidden(getStartedHidden(w.id)); }, [w.id]);
  const { posts } = usePosts(ok && !hidden ? w.id : undefined);
  if (!ok || hidden || !posts || posts.length) return null;
  return (
    <div className="notice ok row between" role="status">
      <span><b>Next:</b> schedule your first post. Pick a sample, change a few words, done.</span>
      <Link className="btn sm primary" href="/dashboard#get-started">Pick a sample post →</Link>
    </div>
  );
}
