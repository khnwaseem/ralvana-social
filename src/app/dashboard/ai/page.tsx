"use client";
// AI helper: reply suggestions for comments, and a week of post ideas. Each part shows only when it is
// switched on for the workspace and has a working model; the page is in the menu only then.
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { composeUrl, saveDraft } from "@/lib/calendar";
import { hasAi, useAiView } from "@/components/AiCaption";
import { IdeasTool, RepliesTool } from "@/components/AiTools";
import { canPost } from "@/lib/social";

export default function AiHelperPage() {
  const { current } = useAuth();
  const w = current!;
  const router = useRouter();
  const view = useAiView(w.id);
  const any = hasAi(view, "replies") || hasAi(view, "ideas");
  return (
    <div className="stack" style={{ gap: 20, maxWidth: 820 }}>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>AI helper</h1></div>
      </div>
      <p className="muted" style={{ margin: 0 }}>Paid in AI credits from your wallet. You see the price first, and pay only when the AI answers.</p>
      {!canPost(w.role) ? <p className="notice">Your role can&apos;t use AI in this workspace.</p>
        : !view ? <p className="muted">Loading…</p>
        : !any ? <p className="notice">AI isn&apos;t available in this workspace right now.</p>
        : (
          <>
            <RepliesTool workspaceId={w.id} />
            <IdeasTool workspaceId={w.id} onUse={(caption) => { saveDraft({ text: caption, accountIds: [] }); router.push(composeUrl(undefined, undefined, true)); }} />
          </>
        )}
    </div>
  );
}
