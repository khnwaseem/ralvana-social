"use client";
// The card that shows when the pointer rests on a post in the Calendar (or a post gets keyboard focus):
// picture, status, time, the start of the text, where it goes, and about what it costs.
import { useLayoutEffect, useRef, useState } from "react";
import { fmtDayLong, fmtTime, postCost, problemOf } from "@/lib/calendar";
import { approvalLine } from "@/components/ApprovalBox";
import { STATUS_BADGE, STATUS_LABEL, accountLabel, netLabel, type Post, type Prices } from "@/lib/social";
import { MediaBadge, NetLogos, Thumb, postTitle } from "./PostBits";

export function PostPreview({ post, anchor, prices }: { post: Post; anchor: DOMRect; prices: Prices | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  // Beside the post if there's room, else below or above it; always inside the window.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight, gap = 10;
    let left = anchor.right + gap, top = anchor.top;
    if (left + w > vw - 8) left = anchor.left - w - gap;
    if (left < 8) { left = Math.min(Math.max(8, anchor.left), vw - w - 8); top = anchor.bottom + gap; if (top + h > vh - 8) top = anchor.top - h - gap; }
    top = Math.min(Math.max(8, top), vh - h - 8);
    setPos({ left, top });
  }, [anchor, post]);
  const when = new Date(post.scheduledAt);
  const cost = postCost(post, prices);
  const problem = problemOf(post);
  const accounts = post.targets;
  return (
    <div ref={ref} className="cal-peek" role="tooltip" id="cal-peek" style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}>
      <div className="row between" style={{ gap: 8 }}>
        <span className={`badge ${STATUS_BADGE[post.status]}`}>{STATUS_LABEL[post.status]}</span>
        <NetLogos post={post} size={18} />
      </div>
      <p className="mono" style={{ fontSize: 12.5 }}>{fmtDayLong(when)} · {fmtTime(when)}</p>
      <div className="row" style={{ gap: 10, alignItems: "flex-start", flexWrap: "nowrap" }}>
        <Thumb post={post} size={56} />
        <span className="stack" style={{ gap: 4, minWidth: 0 }}><MediaBadge post={post} /><p className="peek-text">{postTitle(post)}</p></span>
      </div>
      <ul className="peek-accts">
        {accounts.slice(0, 4).map((t) => (
          <li key={t.accountId}>
            <span className={`dot s-${t.status}`} aria-hidden="true" />
            <span className="nm">{accountLabel({ network: t.network, name: t.name, username: "" })}</span>
            <span className="muted"> · {netLabel(post, t.network)}</span>
          </li>
        ))}
        {accounts.length > 4 && <li className="muted">+{accounts.length - 4} more account{accounts.length - 4 === 1 ? "" : "s"}</li>}
      </ul>
      {post.approval && (post.status === "pending_approval" || post.status === "changes_requested") && <p className="peek-problem">{approvalLine(post)}</p>}
      {problem && <p className="peek-problem">{post.status === "scheduled" ? "Retrying: " : ""}{problem}</p>}
      <div className="row between" style={{ gap: 8, fontSize: 12.5 }}>
        <span className="muted">{post.status === "draft" ? "Not scheduled yet" : <>{cost ? (cost.zero ? "Free post" : `About ${cost.amount}`) : ""}{cost && cost.free > 0 && !cost.zero ? ` · ${cost.free} free` : ""}</>}</span>
        <span className="muted">Click for details</span>
      </div>
    </div>
  );
}
