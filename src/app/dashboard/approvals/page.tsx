"use client";
// Approvals: every post waiting for a decision, the ones on hold (their time came) first. Approvers
// approve or send back from here; authors see what was sent back to them.
import Link from "next/link";
import { useState } from "react";
import { PostList } from "@/components/PostList";
import { useAuth } from "@/lib/auth";
import { canApprove, canManage, canPost, usePosts } from "@/lib/social";
import { usePortfolios } from "@/lib/portfolios";
import { PortfolioNote } from "@/components/PortfolioSwitch";

export default function ApprovalsPage() {
  const { current } = useAuth();
  const w = current!;
  const { selected, portfolios } = usePortfolios();
  const { posts, error, reload } = usePosts(w.id, { portfolioId: selected?.id });
  const [msg, setMsg] = useState("");
  const now = Date.now();
  const held = (p: { scheduledAt: string; approval?: { overdue: boolean } | null }) => !!p.approval?.overdue || new Date(p.scheduledAt).getTime() < now;
  const waiting = (posts ?? []).filter((p) => p.status === "pending_approval")
    .sort((a, b) => Number(held(b)) - Number(held(a)) || (a.scheduledAt < b.scheduledAt ? -1 : 1));
  const back = (posts ?? []).filter((p) => p.status === "changes_requested").sort((a, b) => (a.scheduledAt < b.scheduledAt ? -1 : 1));
  const inUse = w.approvalRequired || (portfolios ?? []).some((p) => p.approvalRequired);
  const approver = canApprove(w.role);

  return (
    <>
      <div className="page-h"><h1>Approvals</h1>{canPost(w.role) && <Link className="btn primary" href="/dashboard/compose">New post →</Link>}</div>
      <p className="muted" style={{ maxWidth: 680 }}>
        {approver ? "Posts here won't go out until someone approves them. Approve to schedule a post, or request changes with a comment for its author." : "Your posts wait here until an owner, admin or approver approves them. If they ask for changes, you'll see their comment below."}
      </p>
      {!inUse && (
        <p className="notice">
          Nothing needs approval in this workspace yet.{" "}
          {canManage(w.role) ? <>Turn it on for every post in <Link className="link" href="/dashboard/settings#approvals">Settings</Link>, or for one client in <Link className="link" href="/dashboard/portfolios">Portfolios</Link>.</> : "An owner or admin can turn it on in Settings."}
        </p>
      )}
      {msg && <p className="notice ok" role="status">{msg}</p>}
      <PortfolioNote what="posts" />
      {error && <p className="error">{error}</p>}
      <section className="card stack">
        <h2 style={{ fontSize: 18 }}>Waiting for approval ({waiting.length})</h2>
        {!posts ? <p className="muted">Loading…</p> : (
          <PostList posts={waiting} workspaceId={w.id} canEdit={canPost(w.role)} role={w.role} onChange={reload} onMessage={setMsg}
            empty={<p className="muted">Nothing is waiting. You&apos;re all caught up.</p>} />
        )}
      </section>
      {back.length > 0 && (
        <section className="card stack">
          <h2 style={{ fontSize: 18 }}>Changes requested ({back.length})</h2>
          <PostList posts={back} workspaceId={w.id} canEdit={canPost(w.role)} role={w.role} onChange={reload} onMessage={setMsg} empty={null} />
        </section>
      )}
    </>
  );
}
