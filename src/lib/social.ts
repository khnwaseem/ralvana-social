"use client";
// Connected accounts, posts and image uploads (ralvana-backend /social routes).
import { useCallback, useEffect, useState } from "react";
import twitterText from "twitter-text";
import { API_BASE, ApiError, api } from "./api";
import type { PlatformPrice } from "./types";

export type Network = "facebook" | "instagram" | "linkedin" | "youtube" | "pinterest" | "tiktok" | "bluesky" | "x" | "threads" | "gbp" | "telegram" | "mastodon" | "tumblr" | "snapchat";
export type SocialAccount = {
  id: string; network: Network; networkLabel: string; kind: "page" | "profile" | "person" | "organization" | "channel" | "location" | "group" | "blog"; name: string; username: string; pictureUrl: string;
  status: "active" | "needs_reconnect"; lastError: string; connectedAt: string; connectedByName: string;
  /** Pinterest: "BUSINESS" or "PINNER" (personal). */
  accountType?: string;
  /** LinkedIn only: the day the connection runs out (LinkedIn allows 60 days), or null if it renews itself. */
  expiresAt: string | null;
  /** Google Business Profile: the location's address, its Maps page, the link that asks for a review, and whether Google lets it post (verified). */
  address?: string; mapsUri?: string; reviewUri?: string; canPost?: boolean;
  /** Mastodon: the most characters its server allows, and its biggest video (bytes). */
  maxChars?: number; videoMax?: number;
  /** Mastodon and Tumblr: the profile or blog's address. */
  url?: string;
};
/** Which connect buttons work on this server. */
export type Available = {
  meta: boolean; linkedin: boolean; linkedinPages: boolean;
  /** YouTube can be connected; audited: YouTube has approved Ralvana, so uploads aren't kept Private. */
  youtube?: boolean; youtubeAudited?: boolean; videoMaxMb?: number;
  /** Pinterest can be connected; sandbox: Pinterest hasn't approved Ralvana yet, so Pins go to its test area. */
  pinterest?: boolean; pinterestSandbox?: boolean;
  /** TikTok can be connected; audited: TikTok has approved Ralvana's posting, so posts can be public. */
  tiktok?: boolean; tiktokAudited?: boolean;
  /** Bluesky can be connected ("Sign in with Bluesky"). */
  bluesky?: boolean;
  /** X can be connected (X charges per post, so X posts are paid from the wallet). */
  x?: boolean;
  /** Threads can be connected. */
  threads?: boolean;
  /** Google Business Profile can be connected (only once Google has approved Ralvana's API access). */
  gbp?: boolean;
  /** Telegram channels and groups can be connected (through Ralvana's bot). */
  telegram?: boolean;
  /** Mastodon accounts on any server can be connected. */
  mastodon?: boolean;
  /** Tumblr blogs can be connected. */
  tumblr?: boolean;
  /** Snapchat Public Profiles can be connected (testers only until Snap approves Ralvana). */
  snapchat?: boolean;
  /** Networks that take a first comment right now (switched on in admin). */
  firstComment?: Network[];
};
/** What a post to X costs this workspace. Rates in rate units (1/10,000 of the currency). */
export type XPrice = { currency: string; post: number; xPost: number; xLinkPost: number; wallet: boolean; creditBalanceMinor: number; contract: boolean };
/** What each platform costs this workspace (GET /social/:id/prices), live from the price book or contract. */
export type Prices = {
  period: string; currency: string; accountType: string; source: "price_book" | "contract";
  platforms: PlatformPrice[];
  /** Free each month (general allowance; platform extras have none). */
  free: { account: number; post: number; video_gb: number };
  /** Video prices by size: the rates (video_m, video_l, video_gb) and the sizes they apply to. */
  rates: { account: number; post: number; video_m: number; video_l: number; video_gb: number; story_post?: number; reel_post?: number; carousel_post?: number };
  videoBands: import("./video").VideoBands;
  /** Free posts each connected social account gets once, ever (reconnecting doesn't reset them). */
  welcomePosts: number;
  /** Free posts accounts used this month (shown as free on the bill). */
  freeThisMonth: number;
  /** Free posts left for each connected account, by account id. */
  accountsFree: Record<string, number>;
  tiers: { from: number; pct: number }[];
  wallet: boolean; creditBalanceMinor: number; contract: boolean;
};
export function usePrices(workspaceId: string | undefined) {
  const [prices, setPrices] = useState<Prices | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!workspaceId) return;
    api<Prices>(`/social/${workspaceId}/prices`).then(setPrices).catch((e) => setError((e as Error).message));
  }, [workspaceId]);
  return { prices, error };
}
export type TikTokPrivacy = "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS" | "FOLLOWER_OF_CREATOR" | "SELF_ONLY";
export const TIKTOK_PRIVACY_LABEL: Record<TikTokPrivacy, string> = {
  PUBLIC_TO_EVERYONE: "Everyone", MUTUAL_FOLLOW_FRIENDS: "Friends (followers you follow back)", FOLLOWER_OF_CREATOR: "Followers", SELF_ONLY: "Only me",
};
/** What a TikTok account may post right now (read fresh from TikTok each time Compose shows it). */
export type TikTokCreator = {
  username: string; nickname: string; avatarUrl: string; privacyOptions: TikTokPrivacy[];
  commentDisabled: boolean; duetDisabled: boolean; stitchDisabled: boolean; maxVideoSeconds: number | null;
};
export type TikTokOptions = {
  mode: "direct" | "draft"; title: string; privacy: Record<string, TikTokPrivacy>;
  allowComment: boolean; allowDuet: boolean; allowStitch: boolean; commercial?: boolean; brandOrganic: boolean; brandedContent: boolean;
};
export type Board = { id: string; name: string; privacy: string; pinCount: number | null; imageUrl: string };
export type PinterestOptions = { title: string; link: string; altText: string; boards: Record<string, { id: string; name: string }> };
export type Privacy = "public" | "unlisted" | "private";
export type YouTubeOptions = { title: string; privacy: Privacy; madeForKids: boolean; short: boolean };
/** pending_approval and changes_requested: the post needs approval first and won't go out until it has it. */
export type PostStatus = "scheduled" | "published" | "partial" | "failed" | "cancelled" | "pending_approval" | "changes_requested"
  /** Only in the app: an AI month planner draft shown on the Calendar (lib/planner.ts). Never a real post. */
  | "draft";
export type ApprovalAction = "submitted" | "approved" | "changes_requested" | "resubmitted" | "edited" | "overdue" | "commented";
/** A post that needed approval: where it stands and who said what. via "client": through a portfolio's review link. */
export type Approval = {
  state: "pending" | "approved" | "changes_requested";
  /** It was "post now": it goes out as soon as it's approved. */
  asap: boolean;
  requestedAt: string; requestedByName: string; decidedAt: string | null; decidedByName: string; via: "team" | "client" | "";
  comment: string;
  /** Its time came while it waited, so it's held. */
  overdue: boolean;
  history: { action: ApprovalAction; byName: string; via: "team" | "client" | "system"; comment: string; at: string }[];
};
export type Target = {
  accountId: string; network: Network; name: string; status: PostStatus; url: string; error: string; publishedAt: string | null;
  /** This post was one of the account's free posts. */
  free?: boolean;
  /** For a failed account: what to do about it, in plain words. */
  fix?: string;
  /** Something worth knowing about a published post (e.g. YouTube kept it Private). */
  note?: string;
  /** A video upload under way: 0 to 1. */
  progress?: number | null;
  /** "uploading", or "processing" while Pinterest prepares a video. */
  stage?: string | null;
  /** Threads: the post's id on Threads, and when it was deleted from Threads (from Ralvana). */
  externalId?: string;
  deletedAt?: string | null;
  /** The post's first comment on this account: posted, or failed (with why and what to do). */
  comment?: { status: "posted" | "failed"; url: string; error: string; fix?: string; at: string | null } | null;
};
export type ThreadsReplyControl = "everyone" | "accounts_you_follow" | "mentioned_only" | "followers_only";
export const THREADS_REPLY_LABEL: Record<ThreadsReplyControl, string> = {
  everyone: "Anyone", followers_only: "Your followers", accounts_you_follow: "Profiles you follow", mentioned_only: "Only profiles you mention",
};
export type ThreadsOptions = { replyControl?: ThreadsReplyControl; topicTag?: string; altText?: string; linkAttachment?: string; carouselIds?: string[] };
export type ThreadsReply = { id: string; text: string; username: string; at: string | null; url: string; hidden: boolean; hideStatus: string; mine: boolean; hasReplies: boolean; repliedTo: string; mediaUrl: string; pictureUrl: string };
export type ThreadsInsights = { views: number; likes: number; replies: number; reposts: number; quotes: number; shares: number };
const thPath = (workspaceId: string, postId: string, accountId: string) => `/social/${workspaceId}/posts/${postId}/threads/${encodeURIComponent(accountId)}`;
/** A published Threads post's replies (all levels, oldest first). */
export const threadsReplies = async (workspaceId: string, postId: string, accountId: string) =>
  (await api<{ replies: ThreadsReply[]; postUrl: string }>(`${thPath(workspaceId, postId, accountId)}/replies`)).replies;
/** Answer the post (no replyToId) or one of its replies, as the account. */
export const answerThreads = async (workspaceId: string, postId: string, accountId: string, text: string, replyToId?: string) =>
  (await api<{ reply: { id: string; url: string } }>(`${thPath(workspaceId, postId, accountId)}/replies`, { body: { text, ...(replyToId ? { replyToId } : {}) } })).reply;
export const hideThreadsReply = async (workspaceId: string, postId: string, accountId: string, replyId: string, hide: boolean) =>
  api(`${thPath(workspaceId, postId, accountId)}/replies/${replyId}/hide`, { body: { hide } });
export const threadsInsights = async (workspaceId: string, postId: string, accountId: string) =>
  (await api<{ insights: ThreadsInsights }>(`${thPath(workspaceId, postId, accountId)}/insights`)).insights;
export const deleteFromThreads = async (workspaceId: string, postId: string, accountId: string) =>
  (await api<{ post: Post }>(thPath(workspaceId, postId, accountId), { method: "DELETE" })).post;
// ---------- Google Business Profile ----------
export type GbpType = "STANDARD" | "EVENT" | "OFFER";
export type GbpAction = "BOOK" | "ORDER" | "SHOP" | "LEARN_MORE" | "SIGN_UP" | "CALL";
export const GBP_TYPE_LABEL: Record<GbpType, string> = { STANDARD: "Update", EVENT: "Event", OFFER: "Offer" };
export const GBP_ACTION_LABEL: Record<GbpAction, string> = { BOOK: "Book", ORDER: "Order online", SHOP: "Buy", LEARN_MORE: "Learn more", SIGN_UP: "Sign up", CALL: "Call now" };
export const GBP_TITLE_MAX = 58;
export const GBP_COUPON_MAX = 58;
export const GBP_IMAGE_MAX = 5 * 1024 * 1024;
export type GbpOptions = {
  type: GbpType; cta?: { type: GbpAction; url?: string };
  event?: { title: string; startDate: string; endDate: string; startTime?: string; endTime?: string };
  offer?: { couponCode?: string; redeemUrl?: string; terms?: string };
};
export type GbpLocation = { id: string; account: string; accountName: string; title: string; address: string; canPost: boolean; mapsUri: string; reviewUri: string; connected: boolean };
export type GbpReview = { id: string; name: string; pictureUrl: string; stars: number | null; text: string; at: string | null; updatedAt: string | null; reply: { text: string; at: string | null } | null };
export type GbpReviews = { reviews: GbpReview[]; averageRating: number | null; totalReviewCount: number | null; nextPageToken: string; reviewUri: string; mapsUri: string };
export type GbpCounts = { searchViews: number; mapsViews: number; calls: number; websiteClicks: number; directions: number; messages: number; bookings: number };
export type GbpInsights = { days: number; totals: GbpCounts & { views: number }; daily: (GbpCounts & { date: string })[] };
const gbAcct = (workspaceId: string, accountId: string) => `/social/${workspaceId}/accounts/${encodeURIComponent(accountId)}/gbp`;
/** The locations from a Google sign-in, to pick from (kept 15 minutes). */
export const gbpPick = async (workspaceId: string, pickId: string) => api<{ expiresAt: string; locations: GbpLocation[] }>(`/social/${workspaceId}/gbp/picks/${encodeURIComponent(pickId)}`);
export const connectGbpLocations = async (workspaceId: string, pickId: string, locationIds: string[]) =>
  (await api<{ accounts: SocialAccount[] }>(`/social/${workspaceId}/gbp/picks/${encodeURIComponent(pickId)}`, { body: { locationIds } })).accounts;
export const gbpReviews = async (workspaceId: string, accountId: string, pageToken = "") =>
  api<GbpReviews>(`${gbAcct(workspaceId, accountId)}/reviews${pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ""}`);
export const replyToGbpReview = async (workspaceId: string, accountId: string, reviewId: string, text: string) =>
  (await api<{ reply: { text: string; at: string } }>(`${gbAcct(workspaceId, accountId)}/reviews/${encodeURIComponent(reviewId)}/reply`, { method: "PUT", body: { text } })).reply;
export const deleteGbpReply = async (workspaceId: string, accountId: string, reviewId: string) =>
  api(`${gbAcct(workspaceId, accountId)}/reviews/${encodeURIComponent(reviewId)}/reply`, { method: "DELETE" });
export const gbpInsights = async (workspaceId: string, accountId: string, days: number) => api<GbpInsights>(`${gbAcct(workspaceId, accountId)}/insights?days=${days}`);
export const deleteFromGbp = async (workspaceId: string, postId: string, accountId: string) =>
  (await api<{ post: Post }>(`/social/${workspaceId}/posts/${postId}/gbp/${encodeURIComponent(accountId)}`, { method: "DELETE" })).post;

export type TelegramOptions = { silent?: boolean; noPreview?: boolean };
export type MastodonVisibility = "public" | "unlisted" | "private";
export const MASTODON_VISIBILITY_LABEL: Record<MastodonVisibility, string> = { public: "Public", unlisted: "Quiet public (not in trends or public timelines)", private: "Followers only" };
export type MastodonOptions = { visibility?: MastodonVisibility; spoiler?: string; altText?: string; sensitive?: boolean };
export type TumblrState = "published" | "draft" | "queue";
export const TUMBLR_STATE_LABEL: Record<TumblrState, string> = { published: "Publish", draft: "Save as a draft on Tumblr", queue: "Add to the blog's queue" };
export type TumblrOptions = { tags?: string[]; state?: TumblrState; altText?: string };
/** Snapchat: a Story (image or video) or a Spotlight (video only); how long a Story stays up; a link sticker. */
export type SnapchatKind = "story" | "spotlight";
export type SnapchatTtl = "ONE_DAY" | "TWO_DAYS" | "THREE_DAYS" | "ONE_WEEK";
export const SNAPCHAT_TTL_LABEL: Record<SnapchatTtl, string> = { ONE_DAY: "24 hours", TWO_DAYS: "2 days", THREE_DAYS: "3 days", ONE_WEEK: "1 week" };
export type SnapchatOptions = { kind?: SnapchatKind; ttl?: SnapchatTtl; link?: string; linkText?: string };
/** Snapchat: Story captions are one line of up to 250 characters, without emoji; Spotlight descriptions up to 160. */
export const SNAPCHAT_CAPTION_MAX = 250;
export const SNAPCHAT_DESCRIPTION_MAX = 160;
export const SNAPCHAT_LINK_TEXT_MAX = 40;
export const SNAPCHAT_VIDEO_MAX = 1024 * 1024 * 1024;
export const hasEmoji = (t: string) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(t);
/** What's wrong with this text for Snapchat, or "". */
export function snapchatTextProblem(text: string, kind: SnapchatKind = "story") {
  if (kind === "spotlight") return text.length > SNAPCHAT_DESCRIPTION_MAX ? `Snapchat Spotlight descriptions can be up to ${SNAPCHAT_DESCRIPTION_MAX} characters.` : "";
  const line = text.replace(/\s*\n+\s*/g, " ").trim();
  if (line.length > SNAPCHAT_CAPTION_MAX) return `Snapchat Story captions are one line of up to ${SNAPCHAT_CAPTION_MAX} characters.`;
  if (hasEmoji(line)) return "Snapchat Story captions can't have emoji. Remove them, or give Snapchat its own text.";
  return "";
}
/** Connecting a Telegram chat: a one-time code to post there once Ralvana's bot is an admin. */
export type TelegramCode = { code: string; bot: string; expiresAt: string };
export type TelegramCodeState = { state: "waiting" | "connected" | "expired"; error: string; account: SocialAccount | null; expiresAt?: string };
export const startTelegramConnect = async (workspaceId: string) => api<TelegramCode>(`/social/${workspaceId}/telegram/connect`, { method: "POST" });
export const telegramCodeState = async (workspaceId: string, code: string) => api<TelegramCodeState>(`/social/${workspaceId}/telegram/connect/${encodeURIComponent(code)}`);
export type Post = {
  id: string; text: string; texts?: Partial<Record<Network, string>> | null;
  /** Posted as the first comment (a reply on Threads, Bluesky, Mastodon and X) right after the post. */
  firstComment?: string;
  mediaIds: string[]; mediaUrls: string[]; scheduledAt: string; status: PostStatus; targets: Target[]; createdAt: string; createdByName: string;
  video?: { id: string; name: string; bytes: number; deleted?: boolean } | null; youtube?: YouTubeOptions | null; pinterest?: PinterestOptions | null; tiktok?: TikTokOptions | null;
  bluesky?: { altText: string } | null;
  x?: { link: boolean; altText?: string } | null;
  threads?: ThreadsOptions | null;
  gbp?: GbpOptions | null;
  telegram?: TelegramOptions | null;
  mastodon?: MastodonOptions | null;
  tumblr?: TumblrOptions | null;
  snapchat?: SnapchatOptions | null;
  instagram?: MetaOptions | null;
  facebook?: MetaOptions | null;
  approval?: Approval | null;
  /** A repost from the evergreen queue (lib/evergreen.ts). */
  evergreen?: { itemId: string; version: number } | null;
  /** A PDF document for LinkedIn (people swipe through its pages). */
  document?: { id: string; name: string; bytes: number; title: string } | null;
};

// Carousels: up to 20 images in one post. How many each network shows in one post; networks not
// listed take one image (they get the first). Same numbers as the API (services/social.js).
export const MAX_IMAGES = 20;
export const IMAGE_LIMITS: Partial<Record<Network, number>> = { instagram: 10, facebook: 10, linkedin: 20, threads: 20, x: 4, bluesky: 4, mastodon: 4, pinterest: 5, telegram: 10, tumblr: 10, tiktok: 20 };
export const imageLimit = (n: Network) => IMAGE_LIMITS[n] ?? 1;
/** How a network shows several images, for Compose's notes. */
export const CAROUSEL_WORD: Partial<Record<Network, string>> = { instagram: "carousel", facebook: "multi-photo post", linkedin: "multi-image post", threads: "carousel", x: "image grid", bluesky: "image grid", mastodon: "gallery", pinterest: "carousel Pin", telegram: "album", tumblr: "photo set", tiktok: "photo carousel" };
/** Images in a post (a carousel when 2 or more), counting a Threads carousel saved the older way. */
export const imageCount = (p: Pick<Post, "mediaIds" | "threads">) => new Set([...(p.mediaIds ?? []), ...(p.threads?.carouselIds ?? [])]).size;

/** LinkedIn PDF documents: up to 30 MB here (LinkedIn takes 300 pages). */
export const DOCUMENT_MAX = 30 * 1024 * 1024;
export const DOC_TITLE_MAX = 400;
export async function uploadDocument(workspaceId: string, file: File): Promise<{ id: string; name: string; bytes: number }> {
  if (file.size > DOCUMENT_MAX) throw new ApiError("PDFs can be up to 30 MB here. Make the file smaller (for example, export it at a lower image quality).", 400, "too_big");
  const res = await fetch(`${API_BASE}/social/${workspaceId}/documents?name=${encodeURIComponent(file.name)}`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/pdf" }, body: file });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Upload failed (${res.status})`, res.status, data.code ?? "");
  return data.media;
}

export const NETWORK_LABEL: Record<Network, string> = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", youtube: "YouTube", pinterest: "Pinterest", tiktok: "TikTok", bluesky: "Bluesky", x: "X", threads: "Threads", gbp: "Google Business Profile", telegram: "Telegram", mastodon: "Mastodon", tumblr: "Tumblr", snapchat: "Snapchat" };
/** Most characters each network accepts in one post (YouTube: the video description; Pinterest: the Pin description). */
export const TEXT_LIMIT: Record<Network, number> = { facebook: 63206, instagram: 2200, linkedin: 3000, youtube: 5000, pinterest: 800, tiktok: 2200, bluesky: 300, x: 280, threads: 500, gbp: 1500, telegram: 4096, mastodon: 500, tumblr: 4096, snapchat: 250 };
export const YT_TITLE_MAX = 100;
export const PIN_TITLE_MAX = 100;
export const TIKTOK_PHOTO_TITLE_MAX = 90;
/** Networks a video can go to (Facebook and Instagram: as a Reel or a Story). */
export const VIDEO_NETWORKS: Network[] = ["facebook", "instagram", "youtube", "pinterest", "tiktok", "bluesky", "x", "threads", "telegram", "mastodon", "tumblr", "snapchat"];
/** Telegram: a caption (text with an image or video) can be up to 1,024 characters; bots send videos up to 50 MB. */
export const TELEGRAM_CAPTION_MAX = 1024;
export const TELEGRAM_VIDEO_MAX = 50 * 1024 * 1024;
/** Mastodon: alt text and content warning lengths; videos up to the server's limit (99 MB on most). */
export const MASTODON_ALT_MAX = 1500;
export const MASTODON_SPOILER_MAX = 500;
export const MASTODON_VIDEO_MAX = 99 * 1024 * 1024;
/** Tumblr: videos up to 500 MB; up to 30 tags. */
export const TUMBLR_VIDEO_MAX = 500 * 1024 * 1024;
export const TUMBLR_TAGS_MAX = 30;
export const TUMBLR_ALT_MAX = 4096;
/** Threads videos: MP4 or MOV, up to 1 GB and 5 minutes. Carousels: 2 to 20 images. */
export const THREADS_VIDEO_MAX = 1024 * 1024 * 1024;
export const THREADS_CAROUSEL_MAX = 20;
export const THREADS_ALT_MAX = 1000;
export const THREADS_TOPIC_MAX = 50;
/** X videos: MP4 or MOV, up to 512 MB (and 2 minutes 20 seconds without X Premium). */
export const X_VIDEO_MAX = 512 * 1024 * 1024;
export const X_ALT_MAX = 1000;
/** Does X see a link in this text? X charges much more for posts with one. Same rules as X. */
export const xHasLink = (text: string) => twitterText.extractUrls(text).length > 0;
/** Bluesky videos: up to 100 MB (and 3 minutes). */
export const BLUESKY_VIDEO_MAX = 100 * 1024 * 1024;
export const BLUESKY_ALT_MAX = 2000;
/** Characters as a network counts them. Bluesky counts what people see (an emoji is one); X counts a link as 23 and most emoji as 2. */
export function textLength(text: string, network?: Network) {
  if (network === "x") return twitterText.parseTweet(text).weightedLength;
  // Mastodon counts a link as 23 and @user@server as @user; then each character people see.
  if (network === "mastodon") text = text.replace(/\bhttps?:\/\/[^\s<>"']+/gi, "x".repeat(23)).replace(/(^|[^\w])@(\w+)@[\w.-]+\w/g, "$1@$2");
  if (network !== "bluesky" && network !== "threads" && network !== "mastodon") return text.length;
  let n = 0;
  // Threads counts an emoji as its UTF-8 bytes (usually 4).
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)) n += network === "threads" && /\p{Extended_Pictographic}/u.test(segment) ? new TextEncoder().encode(segment).length : 1;
  return n;
}
/** How an account is shown in lists: Instagram by @handle, everything else by name. */
export const accountLabel = (a: Pick<SocialAccount, "network" | "name" | "username">) => (a.network === "instagram" && a.username ? `@${a.username}` : a.name);
/** "Facebook Page", "Instagram", "LinkedIn profile", "LinkedIn Page", "YouTube channel", "Pinterest". */
export const accountKind = (a: Pick<SocialAccount, "network" | "kind">) =>
  a.network === "facebook" ? "Facebook Page" : a.network === "telegram" ? (a.kind === "group" ? "Telegram group" : "Telegram channel") : a.network === "tumblr" ? "Tumblr blog" : a.network === "snapchat" ? "Snapchat Public Profile" : a.network === "gbp" ? "Business Profile location" : a.network === "youtube" ? "YouTube channel" : a.network === "linkedin" ? (a.kind === "organization" ? "LinkedIn Page" : "LinkedIn profile") : NETWORK_LABEL[a.network];
export const STATUS_LABEL: Record<PostStatus, string> = {
  scheduled: "Scheduled", published: "Published", partial: "Partly published", failed: "Failed", cancelled: "Cancelled",
  pending_approval: "Needs approval", changes_requested: "Changes requested", draft: "AI draft",
};
export const STATUS_BADGE: Record<PostStatus, string> = { scheduled: "blue", published: "teal", partial: "amber", failed: "amber", cancelled: "", pending_approval: "amber", changes_requested: "amber", draft: "" };
export const canPost = (role?: string) => role === "owner" || role === "admin" || role === "editor";
/** Owners, admins and approvers approve posts or send them back. */
export const canApprove = (role?: string) => role === "owner" || role === "admin" || role === "approver";
export const canManage = (role?: string) => role === "owner" || role === "admin";
/** Limited to some clients (portfolios) in Settings → Team: sees only their accounts and posts. */
export const isLimited = (w?: { access?: { portfolioIds: string[] } } | null) => (w?.access?.portfolioIds?.length ?? 0) > 0;
/** An editor whose own posts always wait for approval (Settings → Team). */
export const reviewsMine = (w?: { role?: string; access?: { reviewPosts: boolean } } | null) => w?.role === "editor" && !!w.access?.reviewPosts;
/** Waiting for approval, or sent back to its author. */
export const isUnapproved = (p: Pick<Post, "status">) => p.status === "pending_approval" || p.status === "changes_requested";

/** Approve a post (it goes out at its time, or now if that has passed or a new time). */
export const approvePost = async (workspaceId: string, postId: string, body: { comment?: string; scheduledAt?: string } = {}) =>
  (await api<{ post: Post }>(`/social/${workspaceId}/posts/${postId}/approve`, { body })).post;
/** Send a post back to its author with what should change. */
export const requestChanges = async (workspaceId: string, postId: string, comment: string) =>
  (await api<{ post: Post }>(`/social/${workspaceId}/posts/${postId}/request-changes`, { body: { comment } })).post;
/** A comment on a post with an approval, without deciding (the client sees it on the review page). */
export const commentOnPost = async (workspaceId: string, postId: string, comment: string) =>
  (await api<{ post: Post }>(`/social/${workspaceId}/posts/${postId}/comment`, { body: { comment } })).post;
/** Send a post that had changes requested for approval again. */
export const resubmitPost = async (workspaceId: string, postId: string, comment = "") =>
  (await api<{ post: Post }>(`/social/${workspaceId}/posts/${postId}/submit`, { body: { comment } })).post;
/** Every post in the workspace needs approval (owners and admins; Business and Enterprise). */
export const setWorkspaceApproval = async (workspaceId: string, required: boolean) =>
  api<{ approvalRequired: boolean }>(`/social/${workspaceId}/approvals`, { method: "PUT", body: { required } });

/** A full-page link: the API sends the person to Facebook and back to Settings. */
export const connectFacebookUrl = (workspaceId: string) => `${API_BASE}/social/connect/facebook?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to LinkedIn: their own profile, or the company Pages they administer. */
export const connectLinkedInUrl = (workspaceId: string, kind: "person" | "pages" = "person") =>
  `${API_BASE}/social/connect/linkedin?workspaceId=${encodeURIComponent(workspaceId)}&kind=${kind}`;
/** The API sends the person to Google to pick a YouTube channel. */
export const connectYouTubeUrl = (workspaceId: string) => `${API_BASE}/social/connect/youtube?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to Pinterest to allow access. */
export const connectPinterestUrl = (workspaceId: string) => `${API_BASE}/social/connect/pinterest?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to TikTok to allow access. */
export const connectTikTokUrl = (workspaceId: string) => `${API_BASE}/social/connect/tiktok?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to Bluesky's sign-in: bsky.social, or the server of the handle they typed. */
export const connectBlueskyUrl = (workspaceId: string, handle = "") =>
  `${API_BASE}/social/connect/bluesky?workspaceId=${encodeURIComponent(workspaceId)}${handle ? `&handle=${encodeURIComponent(handle)}` : ""}`;
/** The API sends the person to X to allow access. */
export const connectXUrl = (workspaceId: string) => `${API_BASE}/social/connect/x?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to Threads to allow access. */
export const connectThreadsUrl = (workspaceId: string) => `${API_BASE}/social/connect/threads?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to Google, then back to Settings to pick which locations to connect. */
export const connectGbpUrl = (workspaceId: string) => `${API_BASE}/social/connect/gbp?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to their Mastodon server's sign-in (host like mastodon.social). */
export const connectMastodonUrl = (workspaceId: string, instance: string) =>
  `${API_BASE}/social/connect/mastodon?workspaceId=${encodeURIComponent(workspaceId)}&instance=${encodeURIComponent(instance)}`;
/** The API sends the person to Tumblr; every blog they run connects. */
export const connectTumblrUrl = (workspaceId: string) => `${API_BASE}/social/connect/tumblr?workspaceId=${encodeURIComponent(workspaceId)}`;
/** The API sends the person to Snapchat to connect their Public Profile. */
export const connectSnapchatUrl = (workspaceId: string) => `${API_BASE}/social/connect/snapchat?workspaceId=${encodeURIComponent(workspaceId)}`;
/** Where "Reconnect" goes for an account (Telegram reconnects with a new code, in Settings). */
export const reconnectUrl = (workspaceId: string, a: Pick<SocialAccount, "network" | "kind"> & { username?: string }) =>
  a.network === "mastodon" ? connectMastodonUrl(workspaceId, (a.username ?? "").split("@").pop() ?? "") : a.network === "tumblr" ? connectTumblrUrl(workspaceId) : a.network === "snapchat" ? connectSnapchatUrl(workspaceId) : a.network === "gbp" ? connectGbpUrl(workspaceId) : a.network === "threads" ? connectThreadsUrl(workspaceId) : a.network === "x" ? connectXUrl(workspaceId) : a.network === "bluesky" ? connectBlueskyUrl(workspaceId, a.username ?? "") : a.network === "tiktok" ? connectTikTokUrl(workspaceId) : a.network === "pinterest" ? connectPinterestUrl(workspaceId) : a.network === "youtube" ? connectYouTubeUrl(workspaceId) : a.network === "linkedin" ? connectLinkedInUrl(workspaceId, a.kind === "organization" ? "pages" : "person") : connectFacebookUrl(workspaceId);

export function useAccounts(workspaceId?: string) {
  const [accounts, setAccounts] = useState<SocialAccount[] | null>(null);
  const [available, setAvailable] = useState<Available | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const r = await api<{ accounts: SocialAccount[]; available?: Available }>(`/social/${workspaceId}/accounts`);
      setAccounts(r.accounts); setAvailable(r.available ?? null); setError("");
    }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId]);
  useEffect(() => { reload(); }, [reload]);
  return { accounts, available, error, reload };
}

/** A Pinterest account's boards. */
export const listBoards = async (workspaceId: string, accountId: string) =>
  (await api<{ boards: Board[] }>(`/social/${workspaceId}/accounts/${encodeURIComponent(accountId)}/boards`)).boards;
export const createBoard = async (workspaceId: string, accountId: string, name: string, secret = false) =>
  (await api<{ board: Board }>(`/social/${workspaceId}/accounts/${encodeURIComponent(accountId)}/boards`, { body: { name, secret } })).board;

/** A TikTok account's current posting options. */
export const tiktokCreator = async (workspaceId: string, accountId: string) =>
  (await api<{ creator: TikTokCreator; audited: boolean }>(`/social/${workspaceId}/accounts/${encodeURIComponent(accountId)}/tiktok`));

/** Posts in a date range; with portfolioId, only posts to at least one of that portfolio's accounts. */
export function usePosts(workspaceId?: string, range?: { from?: string; to?: string; portfolioId?: string }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState("");
  const from = range?.from, to = range?.to, portfolioId = range?.portfolioId;
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    const q = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}), ...(portfolioId ? { portfolioId } : {}) });
    try { setPosts((await api<{ posts: Post[] }>(`/social/${workspaceId}/posts?${q}`)).posts); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId, from, to, portfolioId]);
  useEffect(() => { reload(); }, [reload]);
  return { posts, error, reload };
}

/**
 * Turns any image into a JPEG that Instagram, Facebook and LinkedIn accept: at most 1440px wide, and
 * cropped to between 4:5 (portrait) and 1.91:1 (landscape) if it is narrower or wider.
 */
export async function toPostJpeg(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPEG or PNG).");
  const bmp = await createImageBitmap(file);
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  const ratio = sw / sh;
  if (ratio < 0.8) { const h = Math.round(sw / 0.8); sy = Math.round((sh - h) / 2); sh = h; }
  else if (ratio > 1.91) { const w = Math.round(sh * 1.91); sx = Math.round((sw - w) / 2); sw = w; }
  const scale = Math.min(1, 1440 / sw);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); // PNG transparency → white
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("Couldn't read that image.");
  return blob;
}

export async function uploadImage(workspaceId: string, jpeg: Blob): Promise<string> {
  const res = await fetch(`${API_BASE}/social/${workspaceId}/media`, { method: "POST", credentials: "include", headers: { "Content-Type": "image/jpeg" }, body: jpeg });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Upload failed (${res.status})`, res.status, data.code ?? "");
  return data.media.id as string;
}

/** A YouTube thumbnail: 16:9, 1280×720 at most, JPEG under YouTube's 2 MB limit. */
export async function toThumbnailJpeg(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPEG or PNG).");
  const bmp = await createImageBitmap(file);
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  if (sw / sh > 16 / 9) { const w = Math.round(sh * 16 / 9); sx = Math.round((sw - w) / 2); sw = w; }
  else { const h = Math.round(sw * 9 / 16); sy = Math.round((sh - h) / 2); sh = h; }
  const scale = Math.min(1, 1280 / sw);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bmp.close();
  for (const q of [0.9, 0.8, 0.65]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size < 2 * 1024 * 1024) return blob;
  }
  throw new Error("That image is too detailed for a thumbnail. Try a smaller one.");
}

/** What the browser can tell about a video before uploading: size in pixels and length in seconds. */
export function probeVideo(file: File): Promise<{ width: number; height: number; seconds: number }> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (r: { width: number; height: number; seconds: number }) => { URL.revokeObjectURL(url); resolve(r); };
    v.preload = "metadata";
    v.onloadedmetadata = () => done({ width: v.videoWidth, height: v.videoHeight, seconds: v.duration });
    v.onerror = () => done({ width: 0, height: 0, seconds: 0 }); // some formats (MKV, AVI) can't be read here; YouTube still takes them
    v.src = url;
  });
}

const VIDEO_TYPES: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", avi: "video/x-msvideo", mpg: "video/mpeg", mpeg: "video/mpeg", "3gp": "video/3gpp" };

/**
 * Uploads a video for YouTube. The API opens an upload, the file goes straight to storage
 * (with progress, 0 to 1), then the API checks it all arrived. Returns the video's id.
 */
export async function uploadVideo(workspaceId: string, file: File, onProgress: (p: number) => void, info?: { width: number; height: number; seconds: number }): Promise<string> {
  const type = VIDEO_TYPES[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? file.type;
  // The size in pixels and length (if the browser could read them) let the API check a Reel's or Story's limits.
  const start = await api<{ media: { id: string }; uploadUrl: string; direct: boolean }>(`/social/${workspaceId}/videos`, { body: { name: file.name, type, bytes: file.size, ...(info ?? {}) } });
  await new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", start.uploadUrl);
    x.withCredentials = !start.direct;
    x.setRequestHeader("Content-Type", type);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error("The video upload didn't finish. Check your connection and try again.")));
    x.onerror = () => reject(new Error("The video upload didn't finish. Check your connection and try again."));
    x.send(file);
  });
  await api(`/social/${workspaceId}/videos/${start.media.id}/done`, { method: "POST" });
  return start.media.id;
}

// ---------- Instagram and Facebook: a post, a Story or a Reel ----------
export type MetaKind = "feed" | "story" | "reel";
export type MetaOptions = { kind: MetaKind; shareToFeed?: boolean; coverAt?: number };
export const META_KIND_LABEL: Record<MetaKind, string> = { feed: "Post", story: "Story", reel: "Reel" };
/** What Meta takes for each (its media specs): videos MP4 or MOV, sizes in bytes, lengths in seconds. */
export const META_LIMITS: Record<"instagram" | "facebook", Record<"story" | "reel", { maxBytes: number; minSec: number; maxSec: number; vertical?: boolean }>> = {
  instagram: { story: { maxBytes: 100 * 1024 ** 2, minSec: 3, maxSec: 60 }, reel: { maxBytes: 300 * 1024 ** 2, minSec: 3, maxSec: 900 } },
  facebook: { story: { maxBytes: 1024 ** 3, minSec: 3, maxSec: 60 }, reel: { maxBytes: 1024 ** 3, minSec: 3, maxSec: 90, vertical: true } },
};
/** "feed", "story" or "reel": what a post is on this network. */
export const postKind = (p: Pick<Post, "instagram" | "facebook">, n: Network): MetaKind => (n === "instagram" || n === "facebook" ? p[n]?.kind ?? "feed" : "feed");
/** "Instagram Reel", "Facebook Story", or just the network's name. */
export const netLabel = (p: Pick<Post, "instagram" | "facebook">, n: Network) => (postKind(p, n) === "feed" ? NETWORK_LABEL[n] : `${NETWORK_LABEL[n]} ${META_KIND_LABEL[postKind(p, n)]}`);

/**
 * Like toPostJpeg, but keeps tall images up to 9:16 (Stories are 9:16), at most 1080px wide.
 * Wider than 1.91:1 is still cut, which suits feeds too.
 */
export async function toStoryJpeg(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPEG or PNG).");
  const bmp = await createImageBitmap(file);
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  const ratio = sw / sh;
  if (ratio < 9 / 16) { const h = Math.round(sw * 16 / 9); sy = Math.round((sh - h) / 2); sh = h; }
  else if (ratio > 1.91) { const w = Math.round(sh * 1.91); sx = Math.round((sw - w) / 2); sw = w; }
  const scale = Math.min(1, 1080 / sw);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bmp.close();
  // Facebook Stories take images up to 4 MB.
  for (const q of [0.9, 0.8, 0.65]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size < 4 * 1024 * 1024) return blob;
  }
  throw new Error("That image is too detailed for a Story. Try a smaller one.");
}

export const fmtWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// ---------- First comment ----------
/** Networks where the first comment is the account's own reply rather than a comment. */
export const FIRST_COMMENT_AS_REPLY: Network[] = ["threads", "bluesky", "mastodon", "x"];
/** Networks that could take a first comment (each is switched on or off in admin). */
export const FIRST_COMMENT_NETWORKS: Network[] = ["instagram", "facebook", "linkedin", "youtube", "threads", "bluesky", "mastodon", "x"];
/** Most characters a first comment can have on each network. */
export const FIRST_COMMENT_LIMIT: Partial<Record<Network, number>> = { instagram: 2200, facebook: 8000, linkedin: 1250, youtube: 10000, threads: 500, bluesky: 300, mastodon: 500, x: 280 };
export const FIRST_COMMENT_MAX = 2200;
/** What's wrong with this first comment for these accounts, or "". */
export function firstCommentProblem(text: string, accounts: Pick<SocialAccount, "network" | "name" | "username" | "maxChars">[]) {
  const t = text.trim();
  if (!t) return "";
  for (const a of accounts) {
    const max = a.network === "mastodon" ? a.maxChars ?? 500 : FIRST_COMMENT_LIMIT[a.network] ?? FIRST_COMMENT_MAX;
    if (textLength(t, a.network) > max) return `The first comment is too long for ${a.network === "mastodon" ? a.username : NETWORK_LABEL[a.network]} (up to ${max.toLocaleString()} characters${a.network === "x" ? ", a link counts as 23" : ""}).`;
    if (a.network === "instagram" && (t.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > 30) return "Instagram allows up to 30 hashtags in a comment.";
  }
  return t.length > FIRST_COMMENT_MAX ? `Keep the first comment to ${FIRST_COMMENT_MAX.toLocaleString()} characters.` : "";
}
/** Try a failed first comment again on one account. */
export const retryFirstComment = async (workspaceId: string, postId: string, accountId: string) =>
  (await api<{ post: Post }>(`/social/${workspaceId}/posts/${postId}/first-comment/${encodeURIComponent(accountId)}/retry`, { body: {} })).post;
