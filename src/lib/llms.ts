// llms.txt (https://llmstxt.org): a plain Markdown map of the site for AI assistants and crawlers.
// llms-full.txt adds the full text of the key pages so a model can answer without crawling.
// Only live networks are named. Pricing text comes from the live price book (see pricing-live.ts).
import { coming, faqs, liveFeatures, STEPS } from "./content";
import { pricingSummary, type PriceFacts } from "./pricing-live";
import { BLOG_LIVE, BLOG_PATH, COMPANY_URL, LIVE_PLATFORMS, NETWORKS, SITE_DESCRIPTION, SITE_URL, SUPPORT_EMAIL } from "./site";

const u = (p: string) => `${SITE_URL}${p}`;

type Article = { slug: string; title: string; description: string };

/** `posts`: the newest blog articles (lib/blog.ts postIndex), listed under the blog. */
export function llmsTxt(f: PriceFacts | null, posts: Article[] = []) {
  return `# Ralvana Social

> ${SITE_DESCRIPTION}

Ralvana Social is a social media planner and scheduler made by Ralvana (${COMPANY_URL}). Plan posts on one content calendar, write them once, adjust them per network, and Ralvana Social publishes them automatically at the scheduled time through each network's official API. It is for creators, small businesses, brands and agencies.

- Publishes to: ${NETWORKS.join(", ")}.
- Pricing: ${pricingSummary(f)} Prices in INR, USD, AED and EUR. Current prices: ${u("/pricing")}.
- Sign-in uses one Ralvana account at ralvana.com. The app itself is at ${u("/dashboard")} and needs an account.

## Pages

- [Home](${SITE_URL}): What Ralvana Social does, how it works, who it is for, and common questions.
- [Features](${u("/features")}): All features, and what is coming next.
${liveFeatures(f).map((x) => `- [${x.name}](${u(`/features/${x.slug}`)}): ${x.description}`).join("\n")}
- [Platforms](${u("/platforms")}): The social networks Ralvana Social publishes to.
${LIVE_PLATFORMS.map((p) => `- [${p.name} scheduler](${u(`/platforms/${p.id}`)}): What can be posted to ${p.name}, how to connect, and the live price.`).join("\n")}
- [For agencies](${u("/agencies")}): Portfolios per client, team roles, alerts and sales contact.
- [Pricing](${u("/pricing")}): Live prices per platform, a cost estimator, and Enterprise sales.
- [How it works](${u("/how-it-works")}): Connect, plan, schedule and auto-post, step by step.
- [FAQ](${u("/faq")}): Common questions and answers.
- [Contact](${u("/contact")}): Support, sales, privacy and data deletion.
${BLOG_LIVE ? `- [Blog](${u(BLOG_PATH)}): Guides on social media planning, scheduling, content ideas and growth. New articles every morning and evening.\n` : ""}${BLOG_LIVE && posts.length ? `\n## Latest articles\n\n${posts.slice(0, 30).map((p) => `- [${p.title}](${u(`${BLOG_PATH}/${p.slug}`)}): ${p.description}`).join("\n")}\n` : ""}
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

export function llmsFullTxt(f: PriceFacts | null, posts: Article[] = []) {
  return `${llmsTxt(f, posts)}
---

# Ralvana Social in detail

## How it works

${STEPS.map((s) => `${s.n}. ${s.t}: ${s.b}`).join("\n")}

Ralvana never sees or stores social network passwords: every account is connected through the network's own sign-in.

## Supported networks

${LIVE_PLATFORMS.map((p) => `### ${p.name}\n\n- Accounts: ${p.accounts}.\n- Can post: ${p.formats.join("; ")}.\n- Text limit: ${p.limit.toLocaleString("en-US")} characters.\n- Connecting: ${p.connect}${p.extra ? `\n- Note: ${p.extra}` : ""}`).join("\n\n")}

Several accounts of each network can be connected.

## Features

${liveFeatures(f).map((x) => `### ${x.name}\n\n${x.lead}\n\n${x.points.map(([t, b]) => `- **${t}.** ${b}`).join("\n")}`).join("\n\n")}

### Coming soon (not available yet)

${coming(f).map(([t, b]) => `- **${t}.** ${b}`).join("\n")}

## Pricing

${pricingSummary(f)} Account types are Personal, Business and Enterprise. Enterprise customers get a yearly contract with their own rates. Every workspace pays from a prepaid wallet, recharged with Razorpay. The exact prices, which the Ralvana team sets and can change, are always on ${u("/pricing")}.

## Frequently asked questions

${faqs(f).map((q) => `### ${q.q}\n\n${q.a}`).join("\n\n")}

## Contact

Email ${SUPPORT_EMAIL} for support, sales, privacy or data deletion requests.
`;
}

export const textResponse = (body: string) =>
  new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
