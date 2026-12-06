import type { Currency } from "./money";

export type AccountType = "personal" | "business" | "enterprise";
export type Unit = "account" | "post" | "ai_credit" | "seat" | "video_m" | "video_l" | "video_gb";
/** The general price lines. Each platform also has its own (see PlatformPrice). Videos are priced by size (lib/video.ts). */
export const UNIT_KEYS: Unit[] = ["account", "post", "ai_credit", "seat", "video_m", "video_l", "video_gb"];
export const VIDEO_UNITS: Unit[] = ["video_m", "video_l", "video_gb"];
/**
 * What one social platform costs, from the live price book (or the Enterprise contract): the general
 * account and post price plus the platform's own extra. Rates in rate units (1/10,000 of the currency).
 */
export type PlatformPrice = {
  network: "facebook" | "instagram" | "linkedin" | "youtube" | "pinterest" | "tiktok" | "bluesky" | "x" | "threads" | "gbp" | "telegram" | "mastodon" | "tumblr" | "snapchat"; label: string;
  accountRate: number; postRate: number; extraAccount: number; extraPost: number;
  /** X only: a post with a link. */
  linkPostRate?: number; extraLinkPost?: number;
  video: boolean; videoGbRate: number;
};
export const TYPE_LABEL: Record<AccountType, string> = { personal: "Personal", business: "Business", enterprise: "Enterprise" };

export type User = { id: string; name: string; email: string; emailVerified: boolean; blocked?: boolean };
export type Workspace = {
  id: string; name: string; product: string; accountType: AccountType; currency: Currency; currencyLocked: boolean;
  capMinor: number | null; warnPct: number | null; paymentMode: string; creditBalanceMinor: number; contractId: string | null; status: string; role?: string;
  /** Every post needs approval before it goes out. */
  approvalRequired?: boolean;
  /** The signed-in person's access, set by owners and admins in Settings → Team. */
  access?: MemberAccess;
  /** Ralvana products switched on in this workspace: social, reviews, listen (lib/apps.ts). */
  apps?: string[];
};
/** reviewPosts: an editor whose posts always wait for approval. portfolioIds: the clients
 * (portfolios) they work on; empty means every account. */
export type MemberAccess = { reviewPosts: boolean; portfolioIds: string[] };
export type TypePrices = {
  accountType: AccountType; label: string; who: string; currency: Currency;
  allowance?: Record<Unit, number>; rates?: Record<Unit, number>; tiers?: { from: number; pct: number }[];
  features: string[]; defaultCapMinor?: number; minCommitYearlyMinor?: number; platforms?: PlatformPrice[];
  /** Free posts for a new workspace, once. */
  welcomePosts?: number;
  /** Video sizes for the video prices (see lib/video.ts). */
  videoBands?: import("./video").VideoBands;
  /** Media library storage: free GB, and the most a workspace can keep (priced per GB a month as storage_gb). */
  storage?: { freeGb: number; maxGb: number };
};
export type Pricing = {
  version: number; currency: Currency; units: Record<Unit, { label: string; per: string; note: string }>;
  accountTypes: Record<AccountType, TypePrices>; packs: { amountMinor: number; bonusPct: number }[]; warnPct: number;
  /** AI tools customers can use somewhere; the public pages show only these. */
  ai?: { tasks: string[] };
};
/** `unit` is a general unit or a platform's own line (like "instagram_post" or "x_link_post"). */
export type BillLine = { unit: string; quantity: number; freeQuantity: number; billable: number; rate: number; amountMinor: number };

const PLATFORM_NAME: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", youtube: "YouTube", pinterest: "Pinterest", tiktok: "TikTok", bluesky: "Bluesky", x: "X" };
const UNIT_NAME: Record<string, string> = { account: "Connected accounts", post: "Posts", ai_credit: "AI credits", seat: "Seats", video_m: "Medium videos", video_l: "Large videos", video_gb: "Very large videos (GB above the large size)", x_post: "X posts", x_link_post: "X posts with a link", storage_gb: "Media library storage (GB-months above the free GB)" };
/** "Posts", "Instagram posts", "X posts with a link" … */
export function unitName(u: string) {
  if (UNIT_NAME[u]) return UNIT_NAME[u];
  const [n, kind] = u.split("_");
  return PLATFORM_NAME[n] ? `${PLATFORM_NAME[n]} ${kind === "account" ? "accounts" : "posts"}` : u;
}
/** Platform lines show only when something was used or charged on them. */
export const showLine = (l: BillLine) => (UNIT_KEYS as string[]).includes(l.unit) || l.quantity > 0 || l.amountMinor > 0;
