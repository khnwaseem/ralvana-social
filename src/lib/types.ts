import type { Currency } from "./money";

export type AccountType = "personal" | "business" | "enterprise";
export type Unit = "account" | "post" | "ai_credit" | "seat" | "video_gb";
export const UNIT_KEYS: Unit[] = ["account", "post", "ai_credit", "seat", "video_gb"];
export const TYPE_LABEL: Record<AccountType, string> = { personal: "Personal", business: "Business", enterprise: "Enterprise" };

export type User = { id: string; name: string; email: string; emailVerified: boolean };
export type Workspace = {
  id: string; name: string; product: string; accountType: AccountType; currency: Currency; currencyLocked: boolean;
  capMinor: number | null; warnPct: number | null; paymentMode: string; creditBalanceMinor: number; contractId: string | null; status: string; role?: string;
};
export type TypePrices = {
  accountType: AccountType; label: string; who: string; currency: Currency;
  allowance?: Record<Unit, number>; rates?: Record<Unit, number>; tiers?: { from: number; pct: number }[];
  features: string[]; defaultCapMinor?: number; minCommitYearlyMinor?: number;
};
export type Pricing = {
  version: number; currency: Currency; units: Record<Unit, { label: string; per: string; note: string }>;
  accountTypes: Record<AccountType, TypePrices>; packs: { amountMinor: number; bonusPct: number }[]; warnPct: number;
};
export type BillLine = { unit: Unit; quantity: number; freeQuantity: number; billable: number; rate: number; amountMinor: number };
