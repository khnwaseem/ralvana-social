"use client";
// Queue: what's waiting for approval, what's scheduled next, and what has gone out.
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PostList } from "@/components/PostList";
import { useAuth } from "@/lib/auth";
import { canPost, isUnapproved, usePosts } from "@/lib/social";
import { usePortfolios } from "@/lib/portfolios";
import { PortfolioNote } from "@/components/PortfolioSwitch";

type Tab = "approval" | "next" | "sent";
const byTime = (a: { scheduledAt: string }, b: { scheduledAt: string }) => (a.scheduledAt < b.scheduledAt ? -1 : 1);

function Queue() {
  const { current } = useAuth();
  const w = current!;
  const params = useSearchParams();
  const { selected } = usePortfolios();
  const { posts, error, reload } = usePosts(w.id, { portfolioId: selected?.id });
  const [tab, setTab] = useState<Tab>(params.get("tab") === "approval" ? "approval" : params.get("tab") === "sent" ? "sent" : "next");
  const [msg, setMsg] = useState("");
  const approval = (posts ?? []).filter(isUnapproved).sort(byTime);
  const upcoming = (posts ?? []).filter((p) => p.status === "scheduled").sort(byTime);
  const sent = (posts ?? []).filter((p) => p.status !== "scheduled" && !isUnapproved(p));
  const list = tab === "approval" ? approval : tab === "next" ? upcoming : sent;
  return (
    <>
      <div className="page-h"><h1>Queue</h1>{canPost(w.role) && <Link className="btn primary" href={selected ? `/dashboard/compose?portfolio=${encodeURIComponent(selected.id)}` : "/dashboard/compose"}>New post →</Link>}</div>
      {params.get("scheduled") && <p className="notice ok" role="status">Scheduled. Ralvana will publish it at that time.</p>}
      {params.get("sent") && <p className="notice ok" role="status">Sent for approval. Approvers have been told, and it goes out once one of them approves it.</p>}
      {msg && <p className="notice ok" role="status">{msg}</p>}
      <PortfolioNote what="posts" />
      {error && <p className="error">{error}</p>}
      <div className="seg" role="group" aria-label="Show">
        {(approval.length > 0 || w.approvalRequired || tab === "approval") && <button aria-pressed={tab === "approval"} onClick={() => setTab("approval")}>Needs approval ({approval.length})</button>}
        <button aria-pressed={tab === "next"} onClick={() => setTab("next")}>Scheduled ({upcoming.length})</button>
        <button aria-pressed={tab === "sent"} onClick={() => setTab("sent")}>Sent and failed ({sent.length})</button>
      </div>
      <section className="card">
        {!posts ? <p className="muted">Loading…</p> : (
          <PostList posts={list} workspaceId={w.id} canEdit={canPost(w.role)} role={w.role} onChange={reload} onMessage={setMsg}
            empty={<p className="muted">{tab === "approval" ? "Nothing is waiting for approval." : tab === "next" ? "Nothing scheduled. Write a post and pick a time." : "Nothing has gone out yet."}</p>} />
        )}
      </section>
    </>
  );
}
export default function QueuePage() { return <Suspense><Queue /></Suspense>; }
