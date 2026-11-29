// llms.txt (https://llmstxt.org): a plain Markdown map of the site for AI assistants and crawlers.
// llms-full.txt adds the full text of the key pages so a model can answer without crawling.
// Only networks that are live or announced are named here.
import { BLOG_LIVE, BLOG_PATH, COMPANY_URL, LIVE_PLATFORMS, NETWORKS, PLATFORMS, SITE_DESCRIPTION, SITE_URL, SUPPORT_EMAIL } from "./site";

const u = (p: string) => `${SITE_URL}${p}`;
const ANNOUNCED = PLATFORMS.filter((p) => p.status === "soon").map((p) => p.name);

export function llmsTxt() {
  return `# Ralvana Social

> ${SITE_DESCRIPTION}

Ralvana Social is a social media planner and scheduler made by Ralvana (${COMPANY_URL}). Plan posts on one content calendar, write them once, adjust them per network, and Ralvana Social publishes them automatically at the scheduled time through each network's official API. It is for creators, small businesses, brands and agencies.

- Publishes to: ${NETWORKS.join(", ")}.
- Coming soon: ${ANNOUNCED.join(" and ")}.
- Pricing: no plans or monthly fees. Connecting social accounts and team seats are free; you pay per published post (X posts and video storage cost more), from a prepaid wallet. Each connected social account gets its first few posts free, once. Prices in INR, USD, AED and EUR. Enterprise contracts available.
- Sign-in uses one Ralvana account at ralvana.com. The app itself is at ${u("/dashboard")} and needs an account.

## Pages

- [Home](${SITE_URL}): What Ralvana Social does, how it works, who it is for, and common questions.
- [Features](${u("/features")}): Content calendar, composer, auto-posting, queue, team roles and approvals, analytics, AI help and exports.
- [Pricing](${u("/pricing")}): Usage-based pricing, the free monthly allowance, a cost estimator, and Enterprise sales.
${BLOG_LIVE ? `- [Blog](${u(BLOG_PATH)}): Guides on social media planning, scheduling, content ideas and growth.\n` : ""}
## Legal and support

- [Privacy policy](${COMPANY_URL}/privacy)
- [Terms of service](${COMPANY_URL}/terms)
- [Data deletion](${COMPANY_URL}/data-deletion)
- Contact: ${SUPPORT_EMAIL}

## Optional

- [Full text for AI assistants](${u("/llms-full.txt")})
- [Ralvana company llms.txt](${COMPANY_URL}/llms.txt)
- [Sitemap](${u("/sitemap.xml")})
`;
}

export function llmsFullTxt(faqs: { q: string; a: string }[], features: { k: string; items: string[][] }[]) {
  return `${llmsTxt()}
---

# Ralvana Social in detail

## How it works

1. Connect: link your social accounts with each network's own secure sign-in. Ralvana never sees or stores your social passwords.
2. Plan: lay out your posts on the content calendar.
3. Schedule: pick a time or let Ralvana suggest the best one.
4. Auto-post: Ralvana publishes on time, retries if a network has a problem, and tracks results.

## Supported networks

${LIVE_PLATFORMS.map((p) => `- **${p.name}**: ${p.what}${p.note ? ` (${p.note}.)` : ""}`).join("\n")}

Coming soon: ${ANNOUNCED.join(" and ")}. Several accounts of each network can be connected.

## Features

${features.map((g) => `### ${g.k}\n\n${g.items.map(([t, b]) => `- **${t}.** ${b}`).join("\n")}`).join("\n\n")}

## Pricing

There are no plans or monthly fees. Connecting any number of social accounts and adding team members is free. You pay per published post (cheaper as you post more), plus AI credits, video storage and a higher price for X posts, because Ralvana pays X and storage providers for those. Each connected social account gets its first few posts free, once in its life: disconnecting and reconnecting it, or connecting it in another workspace, does not reset them. Account types are Personal, Business and Enterprise. Enterprise customers get a yearly contract with their own rates, paid from a prepaid wallet. Each workspace has a prepaid wallet that can be recharged with Razorpay. Current prices: ${u("/pricing")}.

## Frequently asked questions

${faqs.map((f) => `### ${f.q}\n\n${f.a}`).join("\n\n")}

## Contact

Email ${SUPPORT_EMAIL} for support, sales, privacy or data deletion requests.
`;
}

export const textResponse = (body: string) =>
  new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
