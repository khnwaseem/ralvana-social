"use client";
// Queue: what's scheduled next, and what has gone out.
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PostList } from "@/components/PostList";
import { useAuth } from "@/lib/auth";
import { canPost, usePosts } from "@/lib/social";
import { usePortfolios } from "@/lib/portfolios";
import { PortfolioNote } from "@/components/PortfolioSwitch";

function Queue() {
  const { current } = useAuth();
  const w = current!;
  const params = useSearchParams();
  const { selected } = usePortfolios();
  const { posts, error, reload } = usePosts(w.id, { portfolioId: selected?.id });
  const [tab, setTab] = useState<"next" | "sent">("next");
  const upcoming = (posts ?? []).filter((p) => p.status === "scheduled").sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : 1));
  const sent = (posts ?? []).filter((p) => p.status !== "scheduled");
  return (
    <>
      <div className="page-h"><h1>Queue</h1>{canPost(w.role) && <Link className="btn primary" href={selected ? `/dashboard/compose?portfolio=${encodeURIComponent(selected.id)}` : "/dashboard/compose"}>New post →</Link>}</div>
      {params.get("scheduled") && <p className="notice ok" role="status">Scheduled. Ralvana will publish it at that time.</p>}
      <PortfolioNote what="posts" />
      {error && <p className="error">{error}</p>}
      <div className="seg" role="group" aria-label="Show">
        <button aria-pressed={tab === "next"} onClick={() => setTab("next")}>Scheduled ({upcoming.length})</button>
        <button aria-pressed={tab === "sent"} onClick={() => setTab("sent")}>Sent and failed ({sent.length})</button>
      </div>
      <section className="card">
        {!posts ? <p className="muted">Loading…</p> : (
          <PostList posts={tab === "next" ? upcoming : sent} workspaceId={w.id} canEdit={canPost(w.role)} onChange={reload}
            empty={<p className="muted">{tab === "next" ? "Nothing scheduled. Write a post and pick a time." : "Nothing has gone out yet."}</p>} />
        )}
      </section>
    </>
  );
}
export default function QueuePage() { return <Suspense><Queue /></Suspense>; }
