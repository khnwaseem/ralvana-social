// Meta (Facebook/Instagram) Pixel for Ralvana's ads. Loads only on the live site (LIVE_HOSTS), never on
// localhost, previews or staging. The ID is Ralvana's own pixel, separate from Eskillsfy's. Set
// NEXT_PUBLIC_META_PIXEL_ID to override (default: Ralvana pixel 1908542970394839, ad account act_980468034876587). Events go through src/lib/track.ts.
// Never also add this pixel as a tag in Google Tag Manager (that would count every event twice).
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1908542970394839";
const LIVE_HOSTS = ["social.ralvana.com"];
const VALID = /^\d{10,20}$/;

export function MetaPixel() {
  if (!VALID.test(META_PIXEL_ID)) return null;
  const js = `if(${JSON.stringify(LIVE_HOSTS)}.indexOf(location.hostname)>-1){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');}`;
  return <script dangerouslySetInnerHTML={{ __html: js }} />;
}
