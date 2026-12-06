// Per-page SEO: one call gives a public page its title, description, canonical URL, Open Graph
// and Twitter card. Next.js replaces (does not merge) openGraph/twitter from the layout, so every
// public page goes through here to keep the shared fields and the share image.
import type { Metadata } from "next";
import { COMPANY_URL, NETWORKS, SITE_DESCRIPTION, SITE_NAME, SITE_URL, SUPPORT_EMAIL } from "./site";
import { RATE_SCALE } from "./money";
import { pricingSummary, type PriceFacts } from "./pricing-live";

export const DEFAULT_TITLE = `${SITE_NAME} · Plan once, post everywhere`;
// app/opengraph-image.tsx. Listed explicitly: a page's own openGraph would otherwise drop it.
const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: DEFAULT_TITLE };

/** Search results show about 160 characters: cut at a word and end with a full stop. */
export function clampDescription(d: string, max = 160): string {
  if (d.length <= max) return d;
  const cut = d.slice(0, max - 1);
  const dot = cut.lastIndexOf(". ");
  if (dot > max * 0.6) return cut.slice(0, dot + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…";
}

export function pageMeta({ title, description: raw, path, noindex = false }: { title?: string; description: string; path: string; noindex?: boolean }): Metadata {
  const description = clampDescription(raw);
  const full = title ? `${title} · ${SITE_NAME}` : DEFAULT_TITLE;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", url: path, title: full, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title: full, description, images: [OG_IMAGE.url] },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Schema.org JSON-LD, rendered as a <script> in the page body. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export const ORG_ID = `${COMPANY_URL}/#organization`;
export const SOFTWARE_ID = `${SITE_URL}/#software`;

/** Organization, app and website. The offer is written from the live price book, never by hand. */
export function softwareLd(f: PriceFacts | null) {
  const offers = f?.lowPostRate
    ? { "@type": "AggregateOffer", lowPrice: String(f.lowPostRate / RATE_SCALE), priceCurrency: f.currency, url: `${SITE_URL}/pricing`, description: pricingSummary(f) }
    : { "@type": "Offer", price: "0", priceCurrency: f?.currency ?? "USD", url: `${SITE_URL}/pricing`, description: pricingSummary(f) };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: "Ralvana",
        url: COMPANY_URL,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/logo-512.png`, width: 512, height: 512 },
        email: SUPPORT_EMAIL,
      },
      {
        "@type": "SoftwareApplication",
        "@id": SOFTWARE_ID,
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Social media management",
        operatingSystem: "Web",
        image: `${SITE_URL}/opengraph-image`,
        publisher: { "@id": ORG_ID },
        featureList: ["Content calendar", "One composer for every network", "Automatic publishing", "Failure alerts and retry", "Portfolios for agencies", "Team roles", "Analytics", "Prepaid wallet", ...NETWORKS.map((n) => `Publish to ${n}`)],
        offers,
      },
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, publisher: { "@id": ORG_ID }, inLanguage: "en" },
    ],
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${SITE_URL}${it.path === "/" ? "" : it.path}` })),
  };
}

export function faqLd(faqs: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** A product page about one part of Ralvana Social, tied to the app for AI search and rich results. */
export function webPageLd(name: string, path: string, description: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name,
    url: `${SITE_URL}${path}`,
    description,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@type": "SoftwareApplication", "@id": SOFTWARE_ID, name: SITE_NAME, applicationCategory: "BusinessApplication", operatingSystem: "Web", url: SITE_URL },
    publisher: { "@type": "Organization", "@id": ORG_ID, name: "Ralvana", url: COMPANY_URL },
  };
}
