// Instagram grid preview (free): GET /social/:ws/grid/:accountId and POST …/order.
import { api } from "@/lib/api";

export type UpcomingTile = {
  postId: string; scheduledAt: string; status: "scheduled" | "pending_approval" | "changes_requested"; text: string;
  imageUrl: string; images: number; otherAccounts: number; movable: boolean;
};
export type PublishedTile = {
  id: string; text: string; at: string | null; url: string; imageUrl: string; mediaType: string; likes: number | null; comments: number | null;
};
export type Grid = {
  account: { id: string; name: string; username: string; pictureUrl: string; status: string };
  upcoming: UpcomingTile[]; published: PublishedTile[]; readAt: string; error: string;
};

export const loadGrid = (workspaceId: string, accountId: string, refresh = false) =>
  api<Grid>(`/social/${workspaceId}/grid/${encodeURIComponent(accountId)}${refresh ? "?refresh=1" : ""}`);

/** postIds: the movable upcoming posts in their new order, top-left first. */
export const reorderGrid = (workspaceId: string, accountId: string, postIds: string[]) =>
  api<{ moved: number; upcoming: UpcomingTile[] }>(`/social/${workspaceId}/grid/${encodeURIComponent(accountId)}/order`, { body: { postIds } });

/** The movable posts' order after swapping a and b. */
export function swapOrder(upcoming: UpcomingTile[], a: string, b: string) {
  return upcoming.filter((t) => t.movable).map((t) => t.postId).map((id) => (id === a ? b : id === b ? a : id));
}
