"use client";
// Small pieces the Calendar's post chips, hover card and detail panel share.
import { PlatformLogo } from "@/components/PlatformLogo";
import { META_KIND_LABEL, postKind, type Network, type Post } from "@/lib/social";

/** One logo per network the post goes to (in the order they appear). */
export function NetLogos({ post, size = 16, max = 5 }: { post: Post; size?: number; max?: number }) {
  const nets = [...new Set(post.targets.map((t) => t.network))] as Network[];
  return (
    <span className="net-logos" aria-hidden="true">
      {nets.slice(0, max).map((n) => <PlatformLogo key={n} id={n} size={size} />)}
      {nets.length > max && <span className="mono" style={{ fontSize: 11 }}>+{nets.length - max}</span>}
      {/* Instagram or Facebook Stories and Reels: a small tag, so they stand out from feed posts. */}
      {[...new Set(nets.map((n) => postKind(post, n)).filter((k) => k !== "feed"))].map((k) => <span key={k} className="kind-tag">{META_KIND_LABEL[k]}</span>)}
    </span>
  );
}

/** The post's picture, a ▶ tile for a video, or nothing. */
export function Thumb({ post, size }: { post: Post; size: number }) {
  if (post.mediaUrls[0]) return <img className="cal-thumb" src={post.mediaUrls[0]} alt="" width={size} height={size} style={{ width: size, height: size }} />;
  if (post.video) return <span className="cal-thumb vid" aria-hidden="true" style={{ width: size, height: size }}>▶</span>;
  return null;
}

/** What to call a post in one line: its text, a title, or what's attached. */
export const postTitle = (p: Post) => p.text || p.youtube?.title || p.pinterest?.title || (p.video ? "Video" : p.mediaUrls.length ? "Image" : "Post");
