// Videos are priced by size, on each account a video goes to (from the price book's videoBands):
// free up to freeMb, one medium price up to midMb, one large price up to largeMb, then the large
// price plus a price for each GB above. Same maths as ralvana-backend's priceBook videoItems.
import { type Currency, money } from "./money";

export type VideoBands = { freeMb: number; midMb: number; largeMb: number };
export const DEFAULT_VIDEO_BANDS: VideoBands = { freeMb: 100, midMb: 500, largeMb: 1024 };
type Rates = Partial<Record<string, number>>;

export const sizeText = (mb: number) => (mb >= 1024 && mb % 1024 === 0 ? `${mb / 1024} GB` : `${mb} MB`);

/** The price of one video of `mb` MB on one account, in rate units. */
export function videoPrice(mb: number, rates: Rates, b: VideoBands = DEFAULT_VIDEO_BANDS) {
  const n = Math.max(0, Math.ceil(mb));
  if (n <= b.freeMb) return 0;
  if (n <= b.midMb) return rates.video_m ?? 0;
  return (rates.video_l ?? 0) + (n > b.largeMb ? ((rates.video_gb ?? 0) * (n - b.largeMb)) / 1024 : 0);
}

/** "Free up to 100 MB · ₹6 up to 500 MB · ₹12 up to 1 GB · then ₹15 per GB more" */
export function videoSummary(rates: Rates, b: VideoBands = DEFAULT_VIDEO_BANDS, cur: Currency) {
  const r = (n: number) => money(n, cur, "rate");
  return [
    b.freeMb ? `Free up to ${sizeText(b.freeMb)}` : "",
    b.midMb > b.freeMb ? `${r(rates.video_m ?? 0)} up to ${sizeText(b.midMb)}` : "",
    b.largeMb > b.midMb ? `${r(rates.video_l ?? 0)} up to ${sizeText(b.largeMb)}` : "",
    `then ${r(rates.video_gb ?? 0)} per GB more`,
  ].filter(Boolean).join(" · ");
}
