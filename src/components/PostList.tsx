"use client";
// A list of posts with their status per account, and Cancel for scheduled ones.
import { useState } from "react";
import { api } from "@/lib/api";
import { NETWORK_LABEL, STATUS_BADGE, STATUS_LABEL, fmtWhen, type Post } from "@/lib/social";

export function PostList({ posts, workspaceId, canEdit, onChange, empty }: { posts: Post[]; workspaceId: string; canEdit: boolean; onChange: () => void; empty: React.ReactNode }) {
  const [error, setError] = useState("");
  if (!posts.length) return <>{empty}</>;
  const cancel = async (p: Post) => {
    if (!window.confirm("Cancel this post? It won't go out.")) return;
    setError("");
    try { await api(`/social/${workspaceId}/posts/${p.id}`, { method: "DELETE" }); onChange(); } catch (e) { setError((e as Error).message); }
  };
  return (
    <div>
      {error && <p className="error" role="alert">{error}</p>}
      {posts.map((p) => (
        <article key={p.id} className="post-row">
          {p.mediaUrls[0] ? <img className="thumb" src={p.mediaUrls[0]} alt="" /> : <span className="thumb" aria-hidden="true" />}
          <div className="stack" style={{ gap: 6, minWidth: 0 }}>
            <span className="row" style={{ gap: 8 }}><span className={`badge ${STATUS_BADGE[p.status]}`}>{STATUS_LABEL[p.status]}</span><span className="mono muted" style={{ fontSize: 12 }}>{fmtWhen(p.scheduledAt)}</span></span>
            {p.text && <p className="text">{p.text}</p>}
            <ul style={{ listStyle: "none", margin: 0, padding: 0, fontSize: 13 }}>
              {p.targets.map((t) => (
                <li key={t.accountId}>
                  {NETWORK_LABEL[t.network]} · {t.name}:{" "}
                  {t.status === "published" ? (t.url ? <a className="link" href={t.url} target="_blank" rel="noopener noreferrer">published ↗</a> : "published")
                    : <span className={t.status === "failed" ? "error" : "muted"}>{STATUS_LABEL[t.status].toLowerCase()}{t.error ? `. ${t.error}` : ""}</span>}
                </li>
              ))}
            </ul>
          </div>
          {canEdit && p.status === "scheduled" && !p.targets.some((t) => t.status === "published") ? <button className="btn sm" onClick={() => cancel(p)}>Cancel</button> : <span />}
        </article>
      ))}
    </div>
  );
}
