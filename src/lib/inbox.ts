// The Inbox API: comments and replies from every connected account, answered from Ralvana.
import { api } from "@/lib/api";
import type { Network } from "@/lib/social";

export type InboxItem = {
  id: string; accountId: string; network: Network; postId: string; postUrl: string; postText: string;
  commentId: string; parentId: string; text: string; at: string; url: string;
  author: { name: string; handle: string; picture: string; url: string }; mine: boolean; hidden: boolean;
  state: "open" | "done"; repliedAt: string | null; repliedByName: string; doneByName: string; canReply: boolean;
};
export type InboxAccountStatus = "ok" | "waiting" | "permission" | "reconnect" | "error" | "not_available";
export type InboxAccount = { accountId: string; network: Network; name: string; status: InboxAccountStatus; message: string; lastAt: string | null; canReply: boolean };
export type Inbox = { items: InboxItem[]; open: number; accounts: InboxAccount[]; days: number };

const base = (workspaceId: string) => `/social/${workspaceId}/inbox`;
const q = (portfolioId?: string) => (portfolioId ? `?portfolioId=${encodeURIComponent(portfolioId)}` : "");

export const getInbox = (workspaceId: string, portfolioId?: string) => api<Inbox>(`${base(workspaceId)}${q(portfolioId)}`);
export const syncInbox = (workspaceId: string, portfolioId?: string, force = false) => api<Inbox>(`${base(workspaceId)}/sync${q(portfolioId)}`, { body: { force } });
export const inboxCount = (workspaceId: string) => api<{ open: number }>(`${base(workspaceId)}/count`);
export const setInboxState = (workspaceId: string, ids: string[], state: "open" | "done") => api<{ items: InboxItem[] }>(`${base(workspaceId)}/state`, { body: { ids, state } });
export const replyInbox = (workspaceId: string, id: string, text: string) => api<{ item: InboxItem; reply: InboxItem }>(`${base(workspaceId)}/${encodeURIComponent(id)}/reply`, { body: { text } });

/** Longest answer on each network the Inbox can answer on. */
export const REPLY_MAX: Partial<Record<Network, number>> = { bluesky: 300, mastodon: 500, threads: 500, facebook: 8000, instagram: 2200, linkedin: 1250 };
