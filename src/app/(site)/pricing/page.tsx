import type { Metadata } from "next";
import { PricingView } from "./PricingView";

export const metadata: Metadata = { title: "Pricing", description: "No fixed plans. A free allowance every month, then pay only for the accounts, posts, AI credits and seats you use." };
export default function Pricing() { return <PricingView />; }
