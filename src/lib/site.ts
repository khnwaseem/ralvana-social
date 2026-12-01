import type { PlatformId } from "@/components/PlatformLogo";
export const SITE_NAME = "Ralvana Social";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://social.ralvana.com";
export const COMPANY_URL = "https://ralvana.com";
export const SITE_DESCRIPTION = "Plan your content on one calendar, write it once, and Ralvana Social publishes it to Instagram, Facebook, LinkedIn, YouTube, Pinterest, Bluesky and X, right on time.";
// Networks we publish to through each network's official API and sign-in. Each has its own page
// at /platforms/<id>. Keep this in step with what the dashboard can really connect. TikTok is not
// listed until TikTok finishes its review. Threads stays "soon" until Meta approves the app; then flip it to "live".
// Google Business Profile stays "soon" until Google approves Ralvana's API access; then flip it to "live".
// Snapchat stays "soon" until Snap allowlists Ralvana for the Public Profile API; then flip it to "live".
export type Platform = {
  id: PlatformId; name: string; status: "live" | "soon"; what: string; note?: string;
  /** For the platform page: who can connect, what can be posted, how connecting works. */
  accounts: string; formats: string[]; connect: string; limit: number; extra?: string;
  /** Connectable, but the network hasn't finished reviewing Ralvana yet: shown as "Limited" with this reason. Remove it once approved. */
  limited?: string;
};
export const PLATFORMS: Platform[] = [
  { id: "facebook", name: "Facebook", status: "live", what: "Pages: text and image posts.", accounts: "Facebook Pages you manage", formats: ["Text posts", "Image posts", "Links in the text"], connect: "Sign in with Facebook and choose which Pages to share. Instagram accounts linked to those Pages connect at the same time.", limit: 63206 },
  { id: "instagram", name: "Instagram", status: "live", what: "Business and creator accounts: image posts.", accounts: "Instagram Business and Creator accounts linked to a Facebook Page", formats: ["Image posts with a caption", "Hashtags and mentions in the caption"], connect: "Connect the Facebook Page your Instagram account is linked to. Personal Instagram accounts can't post through Instagram's API, so switch to a free Business or Creator account first.", limit: 2200 },
  { id: "linkedin", name: "LinkedIn", status: "live", what: "Personal profiles: text and image posts.", note: "Company Pages coming soon", accounts: "Your personal LinkedIn profile (company Pages are coming soon)", formats: ["Text posts", "Image posts", "Links in the text"], connect: "Sign in with LinkedIn and allow Ralvana to post for you. LinkedIn asks you to sign in again every 60 days.", limit: 3000 },
  { id: "youtube", name: "YouTube", status: "live", what: "Channels: videos and Shorts, with title and privacy.", accounts: "YouTube channels on your Google account", formats: ["Videos", "Shorts (vertical videos)", "Title, description and privacy (public, unlisted or private)"], connect: "Sign in with Google and pick the channel on Google's own screen.", limit: 5000, extra: "Videos are stored privately until they are published, then deleted.", limited: "Google is still reviewing Ralvana, so for now YouTube keeps uploads Private. You can make them public in YouTube Studio." },
  { id: "pinterest", name: "Pinterest", status: "live", what: "Boards: image and video Pins with a link.", accounts: "Pinterest accounts and their boards", formats: ["Image Pins", "Video Pins (MP4 or MOV, 4 seconds to 15 minutes)", "Title, description and a destination link", "Pick an existing board or create one"], connect: "Sign in with Pinterest and allow access for the account you are signed in to.", limit: 800, limited: "Pinterest is still reviewing Ralvana, so for now Pins go to Pinterest's test area and don't appear publicly yet." },
  { id: "bluesky", name: "Bluesky", status: "live", what: "Text, image and video posts, with alt text.", accounts: "Bluesky accounts", formats: ["Text posts", "Image posts with alt text", "Video posts", "Links and mentions"], connect: "Sign in with Bluesky on Bluesky's own page. No app password needed.", limit: 300 },
  { id: "threads", name: "Threads", status: "soon", what: "Text, image, carousel and video posts, with replies managed in Ralvana.", accounts: "Threads profiles", formats: ["Text posts with a link preview", "Image posts and carousels of up to 20 images", "Video posts (up to 5 minutes)", "Who can reply and a topic tag", "Read, answer and hide replies; see views, likes and reposts"], connect: "Sign in with Threads and allow access for the profile you are signed in to.", limit: 500 },
  { id: "gbp", name: "Google Business Profile", status: "soon", what: "Updates, offers and events for your business on Google Search and Maps, with reviews answered in Ralvana.", accounts: "Google Business Profile locations you own or manage", formats: ["Updates with a photo and a button (Book, Order online, Buy, Learn more, Sign up, Call)", "Events with dates and times", "Offers with a coupon code, link and terms", "Read and answer Google reviews", "Views on Search and Maps, calls, website clicks and directions"], connect: "Sign in with Google, then pick which of your business locations to connect.", limit: 1500 },
  { id: "telegram", name: "Telegram", status: "live", what: "Channels and groups: text, image and video posts through Ralvana's bot.", accounts: "Telegram channels and groups you run", formats: ["Text posts (up to 4,096 characters)", "Image and video posts with a caption", "Send silently, without a notification sound", "Member counts in Analytics"], connect: "Make Ralvana's bot an admin of your channel or group, then post the one-time code Ralvana shows you. No password or sign-in needed.", limit: 4096, extra: "The bot only reads the connect code, which it deletes. It never reads your chats." },
  { id: "mastodon", name: "Mastodon", status: "live", what: "Any Mastodon server: text, image and video posts with content warnings.", accounts: "Mastodon accounts on any server (mastodon.social, fosstodon.org and thousands more)", formats: ["Text posts (500 characters on most servers)", "Image and video posts with alt text", "Who can see it: public, quiet public or followers only", "Content warnings and sensitive media", "Favourites, replies and boosts in Analytics"], connect: "Type your server's address, then sign in on your own server and allow access.", limit: 500 },
  { id: "tumblr", name: "Tumblr", status: "live", what: "Blogs: text, image and video posts with tags.", accounts: "Tumblr blogs you run (every blog connects in one sign-in)", formats: ["Text posts in paragraphs", "Image posts with alt text", "Video posts", "Tags, and publish, save as a draft or add to the blog's queue", "Followers and notes in Analytics"], connect: "Sign in with Tumblr and allow access. Every blog you run connects; disconnect any you don't want.", limit: 4096 },
  { id: "snapchat", name: "Snapchat", status: "soon", what: "Public Profiles: Stories and Spotlight videos, with a caption and a link sticker.", accounts: "Snapchat Public Profiles (creator and business profiles)", formats: ["Stories with an image or video (up for a day, or up to a week)", "Spotlight videos with a description and hashtags", "A one-line caption and a link sticker", "Subscribers and Spotlight views and shares in Analytics"], connect: "Sign in with Snapchat and allow access for the Public Profile you are signed in to.", limit: 250, extra: "Snapchat posts need an image or a video. Personal Snapchat accounts without a Public Profile can't be posted to by any app." },
  { id: "x", name: "X", status: "live", what: "Text, image and video posts.", accounts: "X accounts", formats: ["Image posts", "Video posts", "Links (priced higher, because X charges more for them)"], connect: "Sign in with X and allow access for the account you are signed in to.", limit: 280, extra: "X charges for every post made through its API, so X posts cost more and are paid from your wallet from the first post." },
];
export const platformById = (id: string) => PLATFORMS.find((p) => p.id === id);
export const LIVE_PLATFORMS = PLATFORMS.filter((p) => p.status === "live");
export const NETWORKS = LIVE_PLATFORMS.map((p) => p.name);

// Sign-in and sign-up live on ralvana.com for every Ralvana product. They send people back to
// `next` afterwards, and the session cookie on .ralvana.com signs them in here too.
export const ACCOUNT_URL = (process.env.NEXT_PUBLIC_ACCOUNT_URL ?? COMPANY_URL).replace(/\/$/, "");
/** ralvana.com/login or /signup, returning to `path` on this site. Extra params (type, currency) pass through. */
export function accountUrl(page: "login" | "signup", path = "/dashboard", extra: Record<string, string> = {}) {
  const q = new URLSearchParams({ ...extra, next: `${SITE_URL}${path.startsWith("/") ? path : "/dashboard"}`, product: "social" });
  return `${ACCOUNT_URL}/${page}?${q}`;
}

// The public blog: articles come from the shared WordPress at blog.ralvana.com, category "social"
// (two a day written by the Ralvana API, plus any the team writes; see lib/blog.ts). Never link to
// blog.ralvana.com itself. BLOG_LIVE adds the blog to the header, footer, sitemap and llms.txt.
export const BLOG_PATH = "/blog";
export const BLOG_LIVE = true;
export const SUPPORT_EMAIL = "support@ralvana.com";
