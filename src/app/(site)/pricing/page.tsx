import type { Metadata } from "next";
import { PricingView } from "./PricingView";
import { breadcrumbLd, JsonLd, pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ title: "Pricing", description: "No plans or monthly fees. Connect unlimited social accounts and invite your team free, pay only per published post, your first posts free. Prices in INR, USD, AED and EUR.", path: "/pricing" });
export default function Pricing() {
  return <><JsonLd data={breadcrumbLd([{ name: "Pricing", path: "/pricing" }])} /><PricingView /></>;
}
