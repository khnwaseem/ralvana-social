"use client";
// First comment: hashtags or a link that Ralvana posts on the post right after it goes out. A comment
// on Instagram, Facebook, LinkedIn and YouTube; the account's own reply on Threads, Bluesky, Mastodon
// and X. Which networks take it right now comes from the server (available.firstComment): Instagram,
// Facebook and YouTube wait for Meta's and Google's approval. Used in Compose and the Calendar.
import {
  FIRST_COMMENT_AS_REPLY, FIRST_COMMENT_MAX, FIRST_COMMENT_NETWORKS, NETWORK_LABEL, firstCommentProblem, textLength,
  type Network, type SocialAccount,
} from "@/lib/social";

type Acc = Pick<SocialAccount, "network" | "name" | "username" | "maxChars">;
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const labels = (nets: Network[]) => list([...new Set(nets)].map((n) => NETWORK_LABEL[n]));

/** The picked accounts that take a first comment now. */
export const firstCommentAccounts = <T extends Acc>(accounts: T[], on: Network[] | undefined) => accounts.filter((a) => (on ?? []).includes(a.network));

export function FirstCommentField({ value, onChange, accounts, on, xReplyPrice, compact = false }: {
  value: string; onChange: (v: string) => void; accounts: Acc[]; on: Network[] | undefined;
  /** What the reply on X costs each time (X charges for it like a post), already formatted. */
  xReplyPrice?: string;
  compact?: boolean;
}) {
  const nets = [...new Set(accounts.map((a) => a.network))];
  const yes = nets.filter((n) => (on ?? []).includes(n));
  const soon = nets.filter((n) => FIRST_COMMENT_NETWORKS.includes(n) && !(on ?? []).includes(n));
  const never = nets.filter((n) => !FIRST_COMMENT_NETWORKS.includes(n));
  if (!yes.length && !soon.length) return null;
  const comments = yes.filter((n) => !FIRST_COMMENT_AS_REPLY.includes(n));
  const replies = yes.filter((n) => FIRST_COMMENT_AS_REPLY.includes(n));
  const problem = firstCommentProblem(value, accounts.filter((a) => yes.includes(a.network)));
  const tightest = accounts.filter((a) => yes.includes(a.network)).map((a) => textLength(value.trim(), a.network));
  return (
    <div className="first-comment stack" style={{ gap: 6 }}>
      <label className="field" style={{ margin: 0 }}>
        <span className="row between" style={{ gap: 8 }}>
          {compact ? <span className="sr-only">First comment</span> : <span>First comment <span className="muted">(optional)</span></span>}
          {value.trim() && <small className="muted">{Math.max(0, ...tightest).toLocaleString()} characters</small>}
        </span>
        <textarea
          rows={compact ? 2 : 3} value={value} maxLength={FIRST_COMMENT_MAX} disabled={!yes.length}
          onChange={(e) => onChange(e.target.value)}
          placeholder={yes.length ? "Hashtags or a link, posted as the first comment right after the post" : "Not available for these accounts yet"}
        />
      </label>
      {yes.length > 0 && (
        <small className="muted">
          Posted right after the post{comments.length ? ` as a comment on ${labels(comments)}` : ""}{comments.length && replies.length ? "," : ""}{replies.length ? ` as your own reply on ${labels(replies)}` : ""}.
          {" "}Free{yes.includes("x") ? `, except on X, where X charges for the reply like a post${xReplyPrice ? ` (${xReplyPrice} each)` : ""}` : ""}. If it fails, the post still goes out and you can retry the comment from the Queue.
        </small>
      )}
      {soon.length > 0 && (
        <small className="muted">{labels(soon)}: coming soon. {soon.some((n) => n === "instagram" || n === "facebook") ? "Meta is still reviewing Ralvana's comment permission" : "Google is still reviewing Ralvana's comment permission"}, so no comment is added there yet.</small>
      )}
      {value.trim() && never.length > 0 && yes.length > 0 && <small className="muted">Not added on {labels(never)}: {never.length === 1 ? "it doesn't" : "they don't"} let apps comment.</small>}
      {problem && <p className="notice" style={{ margin: 0 }}>{problem}</p>}
    </div>
  );
}
