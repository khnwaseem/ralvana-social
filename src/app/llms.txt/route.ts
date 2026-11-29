import { llmsTxt, textResponse } from "@/lib/llms";
import { getPricing, priceFacts } from "@/lib/pricing-live";

// The pricing line comes from the live price book; built again every 10 minutes.
export const revalidate = 600;
export async function GET() { return textResponse(llmsTxt(priceFacts(await getPricing()))); }
