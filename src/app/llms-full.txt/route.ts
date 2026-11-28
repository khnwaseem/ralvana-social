import { FAQS, FEATURE_GROUPS } from "@/lib/content";
import { llmsFullTxt, textResponse } from "@/lib/llms";

export const dynamic = "force-static";
export function GET() { return textResponse(llmsFullTxt(FAQS, FEATURE_GROUPS)); }
