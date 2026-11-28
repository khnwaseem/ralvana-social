// Money the way ralvana-backend stores it (and the same display rules as eSkillsfy):
// amounts are minor units (1/100: paise, cents, fils); rates are rate units (1/10,000).
export type Currency = "INR" | "USD" | "AED" | "EUR";
export const CURRENCIES: Record<Currency, { symbol: string; name: string }> = {
  INR: { symbol: "₹", name: "Indian rupee" },
  USD: { symbol: "$", name: "US dollar" },
  AED: { symbol: "AED ", name: "UAE dirham" },
  EUR: { symbol: "€", name: "Euro" },
};
export const CURRENCY_CODES = Object.keys(CURRENCIES) as Currency[];
export const RATE_SCALE = 10_000;
export const MINOR_SCALE = 100;

/** "₹1,00,000", "$0.015", "AED 4.50". Shows decimals only when the amount has them. */
export function money(amount: number, currency: Currency, unit: "minor" | "rate" = "minor") {
  const scale = unit === "rate" ? RATE_SCALE : MINOR_SCALE;
  const n = (amount || 0) / scale;
  const abs = Math.abs(n);
  let dec = Number.isInteger(abs) ? 0 : 2;
  while (dec < 4 && Math.round(abs * 10 ** dec) / 10 ** dec !== abs) dec++;
  const s = abs.toLocaleString(currency === "INR" ? "en-IN" : "en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return `${n < 0 ? "-" : ""}${CURRENCIES[currency]?.symbol ?? ""}${s}`;
}
export const toMajor = (amount: number, unit: "minor" | "rate" = "minor") => amount / (unit === "rate" ? RATE_SCALE : MINOR_SCALE);
export const fromMajor = (major: number, unit: "minor" | "rate" = "minor") => Math.round(major * (unit === "rate" ? RATE_SCALE : MINOR_SCALE));
