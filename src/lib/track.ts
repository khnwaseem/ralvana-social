// Marketing events for ads and analytics: one call sends the event to Google Tag Manager's
// dataLayer (GA4 reads it there) and to the Meta Pixel when it is loaded (src/components/MetaPixel.tsx).
// sign_up → CompleteRegistration, begin_checkout → InitiateCheckout, purchase → Purchase.
// Never send names, emails or other personal data here.

type Params = { value?: number; currency?: string; transaction_id?: string; method?: string; [k: string]: unknown };

declare global {
  interface Window { dataLayer?: unknown[]; fbq?: (...a: unknown[]) => void }
}

const META: Record<string, string> = { sign_up: "CompleteRegistration", begin_checkout: "InitiateCheckout", purchase: "Purchase" };

export function track(event: string, params: Params = {}) {
  if (typeof window === "undefined") return;
  try {
    (window.dataLayer ??= []).push({ event, ...params });
    const meta = META[event];
    if (meta && window.fbq) {
      const data: Record<string, unknown> = {};
      if (params.value !== undefined) data.value = params.value;
      if (params.currency) data.currency = params.currency;
      // eventID lets Meta drop a duplicate if the same purchase is also sent from the server later.
      window.fbq("track", meta, data, params.transaction_id ? { eventID: params.transaction_id } : undefined);
    }
  } catch { /* tracking must never break the app */ }
}

/** Fires an event at most once per browser for a given key (e.g. one sign_up per account). */
export function trackOnce(key: string, event: string, params: Params = {}) {
  try {
    const k = `ralvana_tracked:${key}`;
    if (localStorage.getItem(k)) return;
    localStorage.setItem(k, "1");
  } catch { /* storage blocked: still send it */ }
  track(event, params);
}
