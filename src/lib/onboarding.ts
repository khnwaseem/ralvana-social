"use client";
// Getting started: the sample posts a new workspace can start from, and what this browser remembers
// about the tour and the Get started card (per workspace). Whether a step is done is never stored: it's
// read from the workspace itself (a connected account, a post), so it's right on every device.
import { saveDraft, composeUrl } from "./calendar";
import type { Network, SocialAccount } from "./social";

export type SampleKind = "shop" | "food" | "services" | "creator" | "agency" | "education" | "health" | "property";
export const SAMPLE_KINDS: { id: SampleKind; label: string }[] = [
  { id: "shop", label: "Shop" },
  { id: "food", label: "Café & food" },
  { id: "services", label: "Services" },
  { id: "creator", label: "Creator" },
  { id: "agency", label: "Agency" },
  { id: "education", label: "Education" },
  { id: "health", label: "Health & fitness" },
  { id: "property", label: "Real estate" },
];

/** A ready-made post: short enough for every network (under 280 characters, so X and Bluesky take it). */
export type Sample = { id: string; kind: SampleKind; title: string; text: string };

// Words in [brackets] are for the customer to change. Each text stays under 280 characters.
export const SAMPLES: Sample[] = [
  { id: "shop-hello", kind: "shop", title: "Say hello", text: "Hello from [Your shop]! 👋 We're now posting here too: new arrivals, behind the scenes and offers you won't find anywhere else. Follow along so you don't miss a drop." },
  { id: "shop-new", kind: "shop", title: "New arrival", text: "Just in: [product name] ✨ [One line on why people will love it]. Available now in store and online. Which colour would you pick?" },
  { id: "shop-offer", kind: "shop", title: "Weekend offer", text: "This weekend only: [10% off] everything in [category]. Use code [CODE] at checkout or show this post in store. Ends Sunday night!" },
  { id: "food-hello", kind: "food", title: "Say hello", text: "Fresh out of the kitchen at [Your café] ☕ We'll be sharing today's specials, new dishes and the people behind them right here. What should we cook up next?" },
  { id: "food-special", kind: "food", title: "Today's special", text: "Today's special: [dish name] 🍽️ [One line about it]. Here until it runs out, so come early. Open [hours] at [place]." },
  { id: "food-ask", kind: "food", title: "Ask your followers", text: "Help us decide! Which should go on the menu next: [option A] or [option B]? Tell us in the comments 👇" },
  { id: "services-hello", kind: "services", title: "Say hello", text: "Hi, we're [Your business] 👋 We help [who you help] with [what you do]. We'll share tips, recent work and answers to the questions we hear most. Ask us anything!" },
  { id: "services-tip", kind: "services", title: "Quick tip", text: "Quick tip: [one useful tip your customers can use today]. Small change, big difference. Want help with yours? Send us a message." },
  { id: "services-work", kind: "services", title: "Show recent work", text: "Before ➜ after. We just finished [project] for [client type] and we're proud of how it turned out. Swipe to see the difference. Booking for [month] now." },
  { id: "creator-hello", kind: "creator", title: "Say hello", text: "New here? Hi, I'm [name] 👋 I post about [your topic] every [day]. Expect [what people get]. Tell me what you'd like to see first!" },
  { id: "creator-bts", kind: "creator", title: "Behind the scenes", text: "Behind the scenes of my latest [video/post] 🎬 It took [time] and [a funny detail]. Want a full how-I-made-it? Let me know below." },
  { id: "creator-q", kind: "creator", title: "Ask a question", text: "Quick question for you: [your question about your topic]? Best answer gets a shout-out in my next post 👀" },
  { id: "agency-hello", kind: "agency", title: "Say hello", text: "We're [Agency name], and we help [type of brands] grow with [what you do]. Follow for ideas you can use, results from our work and the odd peek behind the scenes." },
  { id: "agency-result", kind: "agency", title: "Share a result", text: "Result we're proud of: [client] grew [metric] by [number] in [time] 📈 What worked: [one short insight]. Want the same for your brand? Let's talk." },
  { id: "agency-tip", kind: "agency", title: "Weekly tip", text: "Tip of the week: [one practical marketing tip]. Try it on your next post and tell us how it goes." },
  { id: "education-hello", kind: "education", title: "Say hello", text: "Welcome to [School/Academy name] 🎓 We'll share news, events and learning tips for students and parents right here. Follow to stay in the loop!" },
  { id: "education-admissions", kind: "education", title: "Admissions open", text: "Admissions are open for [course/class] starting [date] 📚 Limited seats. Visit [link] or call [number] to book a visit or a free trial class." },
  { id: "education-tip", kind: "education", title: "Study tip", text: "Study tip: [one simple tip]. It takes 5 minutes and really helps before exams. Share it with someone who needs it!" },
  { id: "health-hello", kind: "health", title: "Say hello", text: "Hello from [Your clinic/gym] 💪 We'll share health tips, class times and stories from our community here. Follow along and start feeling your best." },
  { id: "health-tip", kind: "health", title: "Health tip", text: "Health tip: [one simple tip]. Small habits add up. Questions? Our team is happy to help, just send us a message." },
  { id: "health-offer", kind: "health", title: "Free trial", text: "Try us free! Your first [class/consultation] at [Your clinic/gym] is on us this month. Book at [link] or call [number]." },
  { id: "property-hello", kind: "property", title: "Say hello", text: "Looking for your next home? 🏡 [Your agency] shares new listings, open houses and buying tips in [area] right here. Follow so you see them first." },
  { id: "property-listing", kind: "property", title: "New listing", text: "Just listed in [area]: [bedrooms]-bed [type], [one standout feature]. [Price]. Message us to book a viewing this week." },
  { id: "property-open", kind: "property", title: "Open house", text: "Open house this [day], [time] at [address] 🔑 Come and see it for yourself. No appointment needed." },
];

const KIND_KEY = "ralvana-social-sample-kind";
const TOUR_KEY = (ws: string) => `ralvana-social-tour:${ws}`;
const HIDE_KEY = (ws: string) => `ralvana-social-getstarted:${ws}`;
const SAMPLE_KEY = "ralvana-social-sample";

const get = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const set = (k: string, v: string) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* private mode */ } };

export const savedKind = () => (SAMPLE_KINDS.some((k) => k.id === get(KIND_KEY)) ? (get(KIND_KEY) as SampleKind) : null);
export const saveKind = (k: SampleKind) => set(KIND_KEY, k);
export const tourSeen = (ws: string) => !!get(TOUR_KEY(ws));
export const setTourSeen = (ws: string) => set(TOUR_KEY(ws), "1");
export const getStartedHidden = (ws: string) => !!get(HIDE_KEY(ws));
export const setGetStartedHidden = (ws: string, hidden: boolean) => set(HIDE_KEY(ws), hidden ? "1" : "");

/**
 * Which connected account a sample is ticked for: one that takes a text-only post (so it can be
 * scheduled without adding a photo), and not X, which charges for every post.
 */
const TEXT_OK: Network[] = ["facebook", "linkedin", "threads", "bluesky", "mastodon", "telegram", "tumblr", "gbp"];
const PAID_EACH: Network[] = ["x"];

/** Tomorrow at 10:00 in the browser's time zone: a good first slot that's never in the past. */
export function firstSlot(now = new Date()) {
  const d = new Date(now); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0);
  return d;
}

/**
 * Open Compose with a sample: its text, one connected account ticked (see TEXT_OK), and tomorrow 10:00 as the time. The customer edits it and presses Schedule.
 */
export function composeSample(s: Sample, accounts: SocialAccount[] | null | undefined) {
  const active = (accounts ?? []).filter((a) => a.status === "active" && (a.network !== "gbp" || a.canPost !== false));
  const pick = active.find((a) => TEXT_OK.includes(a.network)) ?? active.find((a) => !PAID_EACH.includes(a.network)) ?? active[0];
  const at = firstSlot();
  saveDraft({ text: s.text, accountIds: pick ? [pick.id] : [], at: at.toISOString() });
  try { sessionStorage.setItem(SAMPLE_KEY, s.id); } catch { /* fine without the hint */ }
  return composeUrl(at, undefined, true);
}
/** Compose asks once whether it was opened from a sample (to show the "change the [words]" hint). */
export function takeSampleHint() {
  try { const v = sessionStorage.getItem(SAMPLE_KEY); sessionStorage.removeItem(SAMPLE_KEY); return v ?? ""; } catch { return ""; }
}
/** The [words] still left in a sample text, to remind the customer before it goes out. */
export const placeholders = (text: string) => [...new Set(text.match(/\[[^\]\n]{1,40}\]/g) ?? [])];

/** The guided tour asks the dashboard menu to open the group holding an item (detail: its data-tour key). */
export const NAV_REVEAL = "ralvana:nav-reveal";
