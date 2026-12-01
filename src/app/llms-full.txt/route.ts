import { llmsFullTxt, textResponse } from "@/lib/llms";
import { getPricing, priceFacts } from "@/lib/pricing-live";
import { postIndex } from "@/lib/blog";

// The pricing text comes from the live price book; built again every 10 minutes.
export const revalidate = 600;
export async function GET() { return textResponse(llmsFullTxt(priceFacts(await getPricing()), await postIndex())); }
