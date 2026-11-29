"use client";
// Compose → Google Business Profile: an update, an event or an offer. Events and offers have a title
// and dates (in the business's own time; times are optional, empty = all day). Offers can have a
// coupon code, a link to redeem online and terms. Updates and events can have a button (Book, Order
// online, Buy, Learn more, Sign up, or Call now, which rings the number on the profile).
import { GBP_ACTION_LABEL, GBP_COUPON_MAX, GBP_TITLE_MAX, GBP_TYPE_LABEL, type GbpAction, type GbpOptions, type GbpType } from "@/lib/social";

export const GBP_START: GbpOptions = { type: "STANDARD" };
const isUrl = (v = "") => /^https?:\/\/\S+\.\S+/i.test(v.trim());
// Google rejects post text with a phone number in it.
const PHONE = /(\+?\d[\d\s().-]{8,}\d)/;
const today = () => new Date().toISOString().slice(0, 10);

/** What's missing or wrong, in plain words ("" = ready). */
export function gbpProblem(o: GbpOptions, { text, hasImage }: { text: string; hasImage: boolean }) {
  if (!text.trim() && !hasImage) return "Google Business Profile posts need text or a photo.";
  if (o.cta && o.type !== "OFFER" && o.cta.type !== "CALL" && !isUrl(o.cta.url)) return "Add the link (starting with https://) the Google post's button opens.";
  if (o.type !== "STANDARD") {
    const e = o.event;
    const what = o.type === "EVENT" ? "event" : "offer";
    if (!e?.title.trim()) return `Give the Google ${what} a title.`;
    if (!e.startDate || !e.endDate) return `Pick the ${what}'s start and end dates.`;
    if (!!e.startTime !== !!e.endTime) return `Give the ${what} both a start and an end time, or neither.`;
    if (`${e.endDate}T${e.endTime || "23:59"}` < `${e.startDate}T${e.startTime || "00:00"}`) return `The ${what} ends before it starts.`;
  }
  if (o.type === "OFFER" && o.offer?.redeemUrl && !isUrl(o.offer.redeemUrl)) return "The offer's link must start with https://.";
  return "";
}

/** The gbp options to send with the post. */
export function gbpBody(o: GbpOptions): GbpOptions {
  const out: GbpOptions = { type: o.type };
  if (o.cta && o.type !== "OFFER") out.cta = o.cta.type === "CALL" ? { type: "CALL" } : { type: o.cta.type, url: o.cta.url?.trim() };
  if (o.type !== "STANDARD" && o.event) out.event = { ...o.event, title: o.event.title.trim(), ...(o.event.startTime ? {} : { startTime: undefined, endTime: undefined }) };
  if (o.type === "OFFER" && o.offer) {
    const f = { couponCode: o.offer.couponCode?.trim() || undefined, redeemUrl: o.offer.redeemUrl?.trim() || undefined, terms: o.offer.terms?.trim() || undefined };
    if (f.couponCode || f.redeemUrl || f.terms) out.offer = f;
  }
  return out;
}

export function GbpSettings({ value: o, onChange, text }: { value: GbpOptions; onChange: (o: GbpOptions) => void; text: string }) {
  const set = (p: Partial<GbpOptions>) => onChange({ ...o, ...p });
  const ev = o.event ?? { title: "", startDate: today(), endDate: today() };
  const setEv = (p: Partial<NonNullable<GbpOptions["event"]>>) => set({ event: { ...ev, ...p } });
  const what = o.type === "EVENT" ? "Event" : "Offer";
  return (
    <div className="stack" style={{ gap: 12 }}>
      <span className="label">Google Business Profile</span>
      <div className="seg" role="group" aria-label="Kind of Google post">
        {(Object.keys(GBP_TYPE_LABEL) as GbpType[]).map((t) => (
          <button key={t} type="button" aria-pressed={o.type === t} onClick={() => set({ type: t, ...(t !== "STANDARD" && !o.event ? { event: ev } : {}) })}>{GBP_TYPE_LABEL[t]}</button>
        ))}
      </div>
      {o.type !== "STANDARD" && (
        <div className="stack" style={{ gap: 8 }}>
          <label className="field" style={{ margin: 0 }}>{what} title
            <input className="input" value={ev.title} maxLength={GBP_TITLE_MAX} onChange={(e) => setEv({ title: e.target.value })} placeholder={o.type === "EVENT" ? "Bread making class" : "20% off all loaves"} />
          </label>
          <div className="row" style={{ gap: 8, alignItems: "flex-end" }}>
            <label className="field" style={{ margin: 0 }}>Starts
              <input className="input" type="date" value={ev.startDate} onChange={(e) => setEv({ startDate: e.target.value, ...(ev.endDate < e.target.value ? { endDate: e.target.value } : {}) })} />
            </label>
            <label className="field" style={{ margin: 0 }}>Time (optional)
              <input className="input" type="time" value={ev.startTime ?? ""} onChange={(e) => setEv({ startTime: e.target.value || undefined })} />
            </label>
            <label className="field" style={{ margin: 0 }}>Ends
              <input className="input" type="date" value={ev.endDate} min={ev.startDate} onChange={(e) => setEv({ endDate: e.target.value })} />
            </label>
            <label className="field" style={{ margin: 0 }}>Time (optional)
              <input className="input" type="time" value={ev.endTime ?? ""} onChange={(e) => setEv({ endTime: e.target.value || undefined })} />
            </label>
          </div>
          <small className="muted">In the business&apos;s own time. Leave the times empty for all day. Google shows it until it ends.</small>
        </div>
      )}
      {o.type === "OFFER" && (
        <div className="stack" style={{ gap: 8 }}>
          <label className="field" style={{ margin: 0 }}>Coupon code (optional)
            <input className="input" value={o.offer?.couponCode ?? ""} maxLength={GBP_COUPON_MAX} onChange={(e) => set({ offer: { ...o.offer, couponCode: e.target.value } })} placeholder="BREAD20" />
          </label>
          <label className="field" style={{ margin: 0 }}>Link to redeem online (optional)
            <input className="input" type="url" inputMode="url" value={o.offer?.redeemUrl ?? ""} onChange={(e) => set({ offer: { ...o.offer, redeemUrl: e.target.value } })} placeholder="https://your-site.com/offer" />
          </label>
          <label className="field" style={{ margin: 0 }}>Terms (optional)
            <textarea rows={2} value={o.offer?.terms ?? ""} onChange={(e) => set({ offer: { ...o.offer, terms: e.target.value } })} placeholder="One per customer. Not valid with other offers." />
          </label>
        </div>
      )}
      {o.type !== "OFFER" && (
        <div className="row" style={{ gap: 8, alignItems: "flex-end" }}>
          <label className="field" style={{ margin: 0 }}>Button (optional)
            <select className="input" value={o.cta?.type ?? ""} onChange={(e) => set({ cta: e.target.value ? { type: e.target.value as GbpAction, url: o.cta?.url ?? "" } : undefined })}>
              <option value="">No button</option>
              {(Object.keys(GBP_ACTION_LABEL) as GbpAction[]).map((k) => <option key={k} value={k}>{GBP_ACTION_LABEL[k]}</option>)}
            </select>
          </label>
          {o.cta && o.cta.type !== "CALL" && (
            <label className="field" style={{ margin: 0, flex: 1, minWidth: 220 }}>Button link
              <input className="input" type="url" inputMode="url" value={o.cta.url ?? ""} onChange={(e) => set({ cta: { type: o.cta!.type, url: e.target.value } })} placeholder="https://your-site.com/book" />
            </label>
          )}
        </div>
      )}
      {o.cta?.type === "CALL" && <small className="muted">Call now rings the phone number on the Business Profile.</small>}
      {PHONE.test(text) && <p className="notice" style={{ margin: 0 }}>Google rejects posts with a phone number in the text. Remove it and use the Call now button instead.</p>}
      <small className="muted">Up to 1,500 characters; the first 100 or so show in Google Search. A photo (JPG, 10 KB to 5 MB) gets more views.</small>
    </div>
  );
}
