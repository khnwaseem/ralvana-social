import type { Metadata } from "next";
import { PricingView } from "./PricingView";
import { breadcrumbLd, JsonLd, pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ title: "Pricing", description: "No fixed plans. A free allowance every month, then pay only for the accounts, posts, AI credits and seats you use, with a spending cap. Prices in INR, USD, AED and EUR.", path: "/pricing" });
export default function Pricing() {
  return <><JsonLd data={breadcrumbLd([{ name: "Pricing", path: "/pricing" }])} /><PricingView /></>;
}
