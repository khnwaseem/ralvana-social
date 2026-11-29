// Copy shared by the public pages and llms-full.txt / JSON-LD, so they always match.

export const FAQS: { q: string; a: string }[] = [
  { q: "Which social networks can I post to?", a: "Facebook Pages, Instagram business and creator accounts, LinkedIn profiles, YouTube channels and Pinterest today. LinkedIn company Pages, Bluesky and X are coming soon. You can connect several accounts of each." },
  { q: "Does it really post for me automatically?", a: "Yes. Once a post is scheduled, Ralvana publishes it at that time through the network's official API. If a network has a problem, we retry and let you know." },
  { q: "Is my account safe?", a: "You sign in on each network's own page. Ralvana never sees or stores your social passwords, and you can disconnect anytime." },
  { q: "Can my team review posts first?", a: "Yes. Editors draft posts and send them for approval. Nothing goes out until an approver says yes. Approvers don't take a paid seat." },
  { q: "How does pricing work?", a: "There are no plans or monthly fees. Connecting social accounts and adding team members is free. You pay only for posts that go live (X posts and videos cost a little more, because X and storage cost us), from a wallet you top up. Each social account you connect gets its first few posts free, once." },
];

export const FEATURE_GROUPS: { k: string; items: string[][] }[] = [
  { k: "Plan", items: [
    ["Content calendar", "Month, week and list views across every account. Drag a post to move it."],
    ["Campaigns and labels", "Group posts by launch, client or theme, and filter the calendar by them."],
    ["Best-time suggestions", "We look at when your audience is active and suggest a time for each network."],
  ] },
  { k: "Publish", items: [
    ["One composer", "Write once, then adjust the text, image crop and hashtags per network."],
    ["Auto-post", "Ralvana publishes on time through each network's official API, and retries if a network is down."],
    ["Queue and recurring slots", "Fill weekly slots and let the queue keep your accounts active."],
  ] },
  { k: "Work as a team", items: [
    ["Roles", "Owner, admin, editor, approver and viewer. Approvers and viewers don't take a paid seat."],
    ["Approvals", "Editors send posts for review. Nothing is published until an approver says yes."],
    ["Comments and history", "Discuss a post where it lives and see every change."],
  ] },
  { k: "Improve", items: [
    ["Analytics", "Reach, engagement and follower growth for each account in one report."],
    ["AI help", "Captions, hashtags, rewrites and translations, paid per AI credit used."],
    ["Exports", "Share a PDF or CSV report with a client or your manager."],
  ] },
];
