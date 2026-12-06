// Renders a title or end card (1600x900 PNG) in the site's own fonts: node card.js '<json>' out.png
// json: { brand, kicker, title, foot?, url } — url is any page of the running site (for its fonts).
const { chromium } = require("playwright");
async function card(o, out) {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await p.goto(o.url ?? "http://localhost:3004/");
  await p.evaluate((o) => {
    const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    document.body.innerHTML = `<div style="position:fixed;inset:0;z-index:2147483647;background:#0F1B3D;color:#fff;display:flex;flex-direction:column;justify-content:center;padding:0 140px;gap:28px;font-family:var(--body, system-ui)">
      <div style="display:flex;align-items:center;gap:16px;font-family:var(--display, system-ui);font-size:34px;font-weight:800"><span style="width:56px;height:56px;background:#3B5BFD;display:grid;place-items:center;font-size:34px">${esc(o.brand[0])}</span>${esc(o.brand)}</div>
      <div style="font-family:var(--mono, monospace);color:#14B8A6;font-size:24px;letter-spacing:.12em;text-transform:uppercase">${esc(o.kicker)}</div>
      <div style="font-family:var(--display, system-ui);font-size:${o.title.length > 34 ? 70 : 84}px;line-height:1.02;font-weight:800;font-stretch:112%;text-transform:uppercase;max-width:1280px">${esc(o.title)}</div>
      <div style="height:10px;width:220px;background:linear-gradient(90deg,#3B5BFD,#14B8A6,#F5A524)"></div>
      ${o.foot ? `<div style="font-size:28px;color:#C7CDE0">${esc(o.foot)}</div>` : ""}</div>`;
  }, o);
  await p.waitForTimeout(400); await p.screenshot({ path: out }); await b.close();
}
module.exports = { card };
if (require.main === module) card(JSON.parse(process.argv[2]), process.argv[3]);
