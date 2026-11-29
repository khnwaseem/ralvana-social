// Copy shared by the public pages, llms-full.txt and JSON-LD, so they always match.
// Prices are never written here: the pricing answers come from the live price book (pricing-live.ts).
import { CURRENCY_CODES } from "./money";
import { pricingSummary, type PriceFacts } from "./pricing-live";
import { COMPANY_URL, PLATFORMS } from "./site";

const LIVE = PLATFORMS.filter((p) => p.status === "live").map((p) => p.name);
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : a.join(""));

export type Faq = { q: string; a: string };

/** Every question on /faq. `top` marks the ones the home page shows. */
export function faqs(f: PriceFacts | null): (Faq & { top?: boolean })[] {
  return [
    { top: true, q: "Which social networks can I post to?", a: `${list(LIVE)}. You can connect several accounts of each. LinkedIn company Pages are coming soon.` },
    { q: "Can I move a post after scheduling it?", a: "Yes. Drag it to another day or time on the calendar, or open it to change the text or time. You can do this until it starts going out." },
    { top: true, q: "Does it really post for me automatically?", a: "Yes. Once a post is scheduled, Ralvana publishes it at that time through each network's official API. You don't need to be online." },
    { top: true, q: "What happens if a post fails?", a: "You get an email and a notice in the app that says what went wrong and how to fix it. Fix it and press Retry. A failed post is never charged." },
    { top: true, q: "How does pricing work?", a: pricingSummary(f) },
    { q: "Can AI write my captions?", a: "Yes. In Compose, AI can write or rewrite a caption, make a version for each network, suggest hashtags, translate, turn a long post into a thread, write image alt text and create an image. It can also suggest replies, plan a week of ideas, explain your analytics and find your best times to post. AI is paid in AI credits from your wallet: you see the price first and pay only when it answers." },
    { q: "Do I need a subscription?", a: "No. Ralvana Social is prepaid: add money to your wallet with Razorpay (cards, UPI, netbanking and international cards) and each post is paid from it. The app shows what a post costs before you schedule it." },
    { q: "Why do X posts cost more?", a: "X charges for every post made through its API, and more for posts with a link. That cost is passed on, so X posts have their own price, shown before you post." },
    { q: "Which currencies can I pay in?", a: `${list([...CURRENCY_CODES])}. We suggest one from where you are, and you can change it until your first payment.` },
    { top: true, q: "Is my account safe?", a: "You sign in on each network's own page. Ralvana never sees or stores your social passwords, and you can disconnect an account anytime." },
    { q: "Can I manage social accounts for clients?", a: "Yes. Put each client's accounts in a portfolio, then switch between clients from the sidebar. The calendar, queue and analytics show only that client's posts." },
    { q: "Can my team work with me?", a: "Yes. Invite people by email as admins, editors, approvers or viewers. Everyone signs in with their own Ralvana account." },
    { q: "Can posts be approved before they go out?", a: "Yes, on Business and Enterprise. Turn on approvals for the whole workspace or for one client's portfolio. Posts then wait until an owner, admin or approver approves them, or the client does through a review link that needs no account. Nothing is published or charged before that, and a post whose time passes while it waits is held, never sent unapproved." },
    { q: "Where do I sign in?", a: `One Ralvana account works for every Ralvana product. You sign in at ${COMPANY_URL.replace("https://", "")}, and it takes you back to your dashboard.` },
    { q: "How do I delete my data?", a: `Disconnect an account in Settings to stop posting to it, or ask us to delete your data at ${COMPANY_URL.replace("https://", "")}/data-deletion.` },
  ];
}

export type FeaturePage = {
  slug: string; name: string; kicker: string; title: string; titleAccent: string;
  /** Meta description, about 150 characters. */
  description: string; lead: string;
  points: [string, string][];
  /** Short loops of the app for some points, by point title (files in public/media/features). */
  clips?: Record<string, { name: string; alt: string }>;
};

/** /features/<slug>: each feature has its own page. Everything listed here is in the app today. */
export const FEATURE_PAGES: FeaturePage[] = [
  {
    slug: "content-calendar", name: "Content calendar", kicker: "Plan", title: "See your whole", titleAccent: "month",
    description: "A drag-and-drop social media calendar with Month, Week and Day views for Instagram, Facebook, LinkedIn, YouTube, Pinterest, Bluesky and X. Preview, create and reschedule posts in place.",
    lead: "Every post on every network sits on one calendar. Preview a post by resting on it, start one by clicking an empty slot, and drag it to a new time.",
    points: [
      ["Month, Week and Day", "See the whole month, or a week or day by the hour, with a line at the current time."],
      ["Hover to preview", "Rest the pointer on a post to see its text, image, accounts and status."],
      ["Click a slot to post", "Click an empty day or time to write a post for that moment, then schedule it without leaving the calendar."],
      ["Drag to reschedule", "Drag a post that hasn't gone out yet to another day or time."],
      ["Details in one panel", "Open a post to edit its text, move it, cancel it, copy it, or retry it if it failed."],
      ["Filter by client", "Pick a portfolio and the calendar shows only that client's accounts."],
    ],
    clips: {
      "Month, Week and Day": { name: "cal-views", alt: "Switching the calendar from Month to Week to Day, then stepping through the days." },
      "Hover to preview": { name: "cal-hover", alt: "Resting the pointer on posts in the week view shows each post's text, image and accounts." },
      "Click a slot to post": { name: "cal-slot", alt: "Clicking an empty time on the calendar opens a quick post for that time, with the text typed and a client picked." },
      "Drag to reschedule": { name: "cal-drag", alt: "Dragging a post from Tuesday to Wednesday; the calendar confirms the new time with an Undo button." },
      "Details in one panel": { name: "cal-panel", alt: "Opening a post that failed on one network shows what happened, how to fix it, and a Retry button." },
      "Filter by client": { name: "cal-filter", alt: "Picking a client in the sidebar shows only that client's posts on the calendar." },
    },
  },
  {
    slug: "publishing", name: "Compose and auto-publish", kicker: "Publish", title: "Write once,", titleAccent: "post everywhere",
    description: "Write one post, adjust it for each network, add images or video, schedule it, and Ralvana Social publishes it on time through each network's official API.",
    lead: "One composer for every network. Pick the accounts, write the post, add your media and choose a time. Ralvana posts it for you.",
    points: [
      ["One composer", "Choose any mix of accounts and write the post once, or start a quick post right from the calendar."],
      ["AI when you want it", "Write, rewrite, translate or add hashtags with AI, or give each network its own version. Paid from your wallet, price shown first."],
      ["Fits every network", "Live character counts for each network, so a post that's too long for X or Bluesky is caught before it's scheduled."],
      ["Images and video", "Add images, or upload a video for YouTube, Pinterest, Bluesky and X. Video prices depend on size, as shown on the pricing page. Videos are kept privately until they're published, then deleted."],
      ["Network options", "YouTube title and privacy, Pinterest board and link, Bluesky alt text."],
      ["Schedule or post now", "Pick a date and time in your own time zone, or publish straight away."],
      ["Official APIs only", "Posts go out through each network's own API and sign-in. No passwords shared, no browser tricks."],
    ],
    clips: {
      "One composer": { name: "compose", alt: "Picking four accounts in the composer and typing a post, with a live preview beside it." },
    },
  },
  {
    slug: "ai-assistant", name: "AI assistant", kicker: "Write faster", title: "Captions in", titleAccent: "seconds",
    description: "AI for social media: write and rewrite captions, a version per network, hashtags, translations, alt text, images, reply ideas, weekly ideas and best times to post.",
    lead: "AI helps at every step, from the first idea to the best time to post. You see the price before anything runs, and it's paid from your wallet only when the AI answers.",
    points: [
      ["Write or rewrite a caption", "Start from a few words, or improve what you wrote. Pick the tone, length, language, emojis and hashtags."],
      ["A version for each network", "One caption per network, each cut to fit, so X and Bluesky get short ones and LinkedIn a fuller one."],
      ["Hashtag ideas", "Hashtags that suit the post and the networks it goes to."],
      ["Translate", "The post in other languages, each within the networks' limits."],
      ["Repurpose a long post", "Turn a long post into a thread, a short caption or a video script."],
      ["Create an image", "Describe the picture you want and add it to the post."],
      ["Alt text for images", "A description of the image for screen readers, on Bluesky, X and Pinterest."],
      ["Reply suggestions", "Three replies to a comment, in your brand's voice."],
      ["Weekly ideas", "A week of post ideas from what you do and what you posted lately."],
      ["Analytics in plain words", "What worked and what didn't, from your Analytics page."],
      ["Best times to post", "When each account's posts did best over the last 90 days, in your time zone."],
      ["Price first, from your wallet", "AI is paid in AI credits from the same prepaid wallet. You see the price first and pay only when the AI answers."],
    ],
  },
  {
    slug: "queue-and-alerts", name: "Queue, alerts and retry", kicker: "Stay on top", title: "Know when", titleAccent: "something breaks",
    description: "A queue of every scheduled, published and failed post, with email and in-app alerts that explain what went wrong, how to fix it, and a Retry button.",
    lead: "Networks reject posts for all kinds of reasons. Ralvana tells you straight away, in plain words, and lets you try again in one click.",
    points: [
      ["The queue", "Every post with its status: scheduled, published, partly published, failed or cancelled."],
      ["Alerts by email and in the app", "A bell in the dashboard and an email when a post fails or an account needs attention."],
      ["Reasons and fixes", "Each failure says what the network said and what to do about it."],
      ["Retry", "Fix the problem and send the post again from the alert or the queue."],
      ["Your choice of alerts", "Choose which alerts you get by email for each topic in Settings."],
      ["Never charged for failures", "Only posts that go live are paid for."],
    ],
    clips: {
      "The queue": { name: "queue", alt: "Scrolling the queue of scheduled posts, each with its time, accounts and status." },
      "Retry": { name: "alerts", alt: "An alert for a post that failed on Pinterest, saying what happened and how to fix it, with a Retry button." },
    },
  },
  {
    slug: "analytics", name: "Analytics", kicker: "Improve", title: "Know what", titleAccent: "works",
    description: "Social media analytics for every connected account: engagement per day, follower growth, results by account and by post, in one report.",
    lead: "See how your posts do across every network in one place, so next month's plan is better than this one.",
    points: [
      ["Engagement per day", "Likes, comments, shares and views over time, where each network shares them."],
      ["Followers", "Follower growth for each account."],
      ["By account", "Compare your accounts side by side."],
      ["By post", "See which posts did best, with a link to each one on its network."],
      ["Filter by client", "Pick a portfolio to see one client's numbers on their own."],
      ["Summary in plain words", "Ask the AI what worked and what didn't, and what to try next."],
      ["Best times to post", "When each account's posts did best, worked out from its own past posts."],
    ],
  },
  {
    slug: "team", name: "Team and roles", kicker: "Work together", title: "Bring your", titleAccent: "team",
    description: "Invite your team to Ralvana Social as admins, editors, approvers or viewers. Everyone uses their own Ralvana account; no shared passwords.",
    lead: "Give each person the access they need. Everyone signs in with their own Ralvana account, so nobody shares a password.",
    points: [
      ["Roles", "Owner, admin, editor, approver and viewer."],
      ["Invite by email", "Send an invite from Settings. People join with their own Ralvana account."],
      ["One account for everything", "The same Ralvana sign-in works for every Ralvana product."],
      ["Clear ownership", "Owners and admins manage accounts, the team and the wallet; editors write and schedule; approvers sign off."],
    ],
  },
  {
    slug: "approvals", name: "Post approvals", kicker: "Sign off", title: "Nothing goes out", titleAccent: "unapproved",
    description: "Post approvals for teams and agencies: editors send posts for review, approvers or clients approve or ask for changes, and nothing is published until approved.",
    lead: "Editors write, approvers sign off. Turn it on for the whole workspace or for one client, and nothing is published until someone says yes.",
    points: [
      ["For the workspace or one client", "Ask for approval on every post, or only on a client's portfolio."],
      ["Approve or ask for changes", "Approvers approve in one click, or send a post back with a comment the author sees."],
      ["Client review link", "Share a link so a client can approve their posts without a Ralvana account. Turn it off anytime."],
      ["Never sent unapproved", "If a post's time comes before anyone approves it, Ralvana holds it and tells the approvers and the author."],
      ["Alerts and history", "Approvers get an email and an alert in the app, and every post keeps who approved it and what they said."],
      ["Approvers are free", "Approvers don't take a paid seat, and nothing is charged until a post goes out."],
    ],
  },
  {
    slug: "portfolios", name: "Portfolios", kicker: "For agencies", title: "One login,", titleAccent: "every client",
    description: "Group each client's social accounts into a portfolio, switch clients from the sidebar, and see only their calendar, queue and analytics.",
    lead: "Agencies and freelancers run many brands. Portfolios keep each client's accounts, posts and numbers apart.",
    points: [
      ["Group accounts by client", "Put a client's Instagram, Facebook, LinkedIn and other accounts in one portfolio."],
      ["Switch from the sidebar", "Move from one client to the next in a click."],
      ["Filtered views", "The calendar, queue and analytics show only the chosen client."],
      ["Faster composing", "Pick a portfolio in the composer to select all of that client's accounts at once."],
    ],
    clips: {
      "Group accounts by client": { name: "portfolios", alt: "The portfolios page with one card per client, then choosing a client in the sidebar." },
      "Filtered views": { name: "cal-filter", alt: "Picking a client in the sidebar shows only that client's posts on the calendar." },
    },
  },
  {
    slug: "wallet", name: "Prepaid wallet", kicker: "Pay as you go", title: "Pay only", titleAccent: "for what you post",
    description: "Ralvana Social is prepaid. Top up your wallet with Razorpay, see what each post costs before you schedule it, and never pay a monthly fee.",
    lead: "No plans and no surprise bills. Add money when you need it, and each post is paid from your wallet.",
    points: [
      ["Top up with Razorpay", "Cards, UPI and netbanking, plus international cards. You get a receipt by email."],
      ["Price before you post", "The composer and the calendar show what a post costs before you schedule it, and which accounts still have free posts."],
      ["Your currency", `${list([...CURRENCY_CODES])}.`],
      ["AI from the same wallet", "AI captions, images and the other AI tools are paid in AI credits from the same balance, price shown first."],
      ["Clear history", "Your wallet lists every top-up and payment, and the dashboard shows this month's usage."],
    ],
  },
];
export const featureBySlug = (slug: string) => FEATURE_PAGES.find((f) => f.slug === slug);

/** In progress. Shown as "on the way" so nothing on the site promises what isn't built yet. */
export const COMING: [string, string][] = [
  ["Client reports", "Share a PDF or CSV report with a client."],
  ["LinkedIn company Pages", "Waiting for LinkedIn to approve Page access."],
];

export const STEPS: { n: string; t: string; b: string }[] = [
  { n: "1", t: "Connect", b: "Link your social accounts with each network's own secure sign-in." },
  { n: "2", t: "Plan", b: "Lay your posts out on the calendar, and drag them until the plan looks right." },
  { n: "3", t: "Schedule", b: "Write once, adjust per network, and pick a time." },
  { n: "4", t: "Auto-post", b: "Ralvana publishes on time, tells you if anything fails, and tracks results." },
];
