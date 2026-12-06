// Helpers for scripted how-to recordings: a visible cursor with click rings, smooth moves, clicks,
// typing, drag and drop (HTML5), and scenes timed to their narration.
const CURSOR = () => {
  const c = document.createElement("div");
  c.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M4 2l16 9-7 2-3 7z" fill="#0F1B3D" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  Object.assign(c.style, { position: "fixed", left: "0px", top: "0px", zIndex: 2147483647, pointerEvents: "none", transform: "translate(-100px,-100px)" });
  const ring = document.createElement("div");
  Object.assign(ring.style, { position: "fixed", width: "36px", height: "36px", marginLeft: "-18px", marginTop: "-18px", borderRadius: "50%", border: "3px solid #3B5BFD", zIndex: 2147483646, pointerEvents: "none", opacity: 0 });
  const mv = (e) => { c.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)`; };
  const mount = () => { document.body.append(ring, c); new MutationObserver(() => { if (c.parentNode !== document.body || document.body.lastChild !== c) document.body.append(ring, c); }).observe(document.body, { childList: true }); };
  if (document.body) mount(); else addEventListener("DOMContentLoaded", mount);
  addEventListener("mousemove", mv, true);
  addEventListener("mousedown", (e) => { ring.style.left = e.clientX + "px"; ring.style.top = e.clientY + "px"; ring.style.transition = "none"; ring.style.opacity = 1; ring.style.transform = "scale(.4)"; requestAnimationFrame(() => { ring.style.transition = "opacity .5s, transform .5s"; ring.style.opacity = 0; ring.style.transform = "scale(1.4)"; }); }, true);
};

function helpers(page, { W = 1600, H = 900 } = {}) {
  let pos = { x: W / 2, y: H / 2 };
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const h = {
    page,
    wait: (ms) => page.waitForTimeout(ms),
    async glide(x, y, ms = 650) {
      const steps = Math.max(8, Math.round(ms / 16));
      const from = pos;
      for (let i = 1; i <= steps; i++) { const e = ease(i / steps); await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e); await page.waitForTimeout(ms / steps); }
      pos = { x, y };
    },
    async center(loc) { await loc.scrollIntoViewIfNeeded().catch(() => {}); const r = await loc.boundingBox(); if (!r) throw new Error("not visible: " + loc); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; },
    async hover(loc, ms) { const c = await h.center(loc); await h.glide(c.x, c.y, ms); },
    async click(loc) { await h.hover(loc); await page.waitForTimeout(120); await page.mouse.down(); await page.waitForTimeout(70); await page.mouse.up(); await page.waitForTimeout(250); },
    async type(loc, text, delay = 45) { await h.click(loc); await page.keyboard.type(text, { delay }); },
    async fill(loc, text, delay = 45) { await h.click(loc); await page.keyboard.press("Control+A"); await page.keyboard.type(text, { delay }); },
    async select(loc, value) { await h.hover(loc); await page.waitForTimeout(200); await loc.selectOption(value); await page.waitForTimeout(300); },
    /** Points at several things in turn (a tour of a screen). */
    async tour(locs, ms = 900) { for (const l of locs) { await h.hover(l, ms); await page.waitForTimeout(350); } },
    async scroll(dy, ms = 700) { const steps = 20; for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, dy / steps); await page.waitForTimeout(ms / steps); } },
    /** HTML5 drag and drop with a card that follows the cursor. */
    async drag(src, target) {
      const a = await h.center(src); await h.glide(a.x, a.y); await page.waitForTimeout(250);
      await page.mouse.down();
      await src.evaluate((el) => {
        const dt = new DataTransfer(); window.__dt = dt; window.__src = el;
        el.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
        const r = el.getBoundingClientRect(); const g = el.cloneNode(true);
        Object.assign(g.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", zIndex: 2147483600, pointerEvents: "none", transform: "rotate(-2deg)", boxShadow: "5px 5px 0 #0F1B3D", background: "#fff" });
        window.__g = { g, off: { x: r.left, y: r.top }, sx: null, sy: null }; document.body.append(g);
        window.__mv = (e) => { const s = window.__g; if (s.sx === null) { s.sx = e.clientX; s.sy = e.clientY; } s.g.style.left = (s.off.x + e.clientX - s.sx) + "px"; s.g.style.top = (s.off.y + e.clientY - s.sy) + "px"; };
        addEventListener("mousemove", window.__mv, true);
      });
      const c = await target.boundingBox(); await h.glide(c.x + c.width / 2, c.y + Math.min(160, c.height / 2), 1100);
      await target.evaluate((el) => el.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: window.__dt })));
      await page.waitForTimeout(250); await page.mouse.up();
      await target.evaluate((el) => { el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: window.__dt })); window.__src.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: window.__dt })); removeEventListener("mousemove", window.__mv, true); window.__g.g.remove(); });
      await page.waitForTimeout(400);
    },
    async go(path) { await page.goto(new URL(path, page.url()).href); await page.waitForLoadState("networkidle").catch(() => {}); await page.waitForTimeout(500); },
  };
  return h;
}
module.exports = { CURSOR, helpers };
