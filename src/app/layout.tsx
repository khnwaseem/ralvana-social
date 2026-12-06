import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./learn.css";
import { AuthProvider } from "@/lib/auth";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import { GoogleTagManager, GoogleTagManagerNoScript, getGtmId } from "@/components/GoogleTagManager";
import { DEFAULT_TITLE } from "@/lib/seo";
import { Pulse } from "@/components/Pulse";
import { MetaPixel } from "@/components/MetaPixel";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["social media planner", "social media scheduler", "content calendar", "auto-post to Instagram", "schedule Facebook posts", "LinkedIn scheduler", "YouTube scheduler", "Pinterest scheduler", "Bluesky scheduler", "X scheduler", "social media tool for agencies", "Ralvana Social"],
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", url: "/", title: DEFAULT_TITLE, description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image", title: DEFAULT_TITLE, description: SITE_DESCRIPTION },
  formatDetection: { email: false, telephone: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0F1B3D" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const gtm = await getGtmId();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <GoogleTagManager id={gtm} />
        <MetaPixel />
        {/* Pinterest domain verification for social.ralvana.com */}
        <meta name="p:domain_verify" content="4ec1c92cc8d4649270c89ecd7b06b372" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,500..900&family=Instrument+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap" />
      </head>
      <body><GoogleTagManagerNoScript id={gtm} /><AuthProvider>{children}</AuthProvider><Pulse /></body>
    </html>
  );
}
