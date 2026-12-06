// Draws the six sample photos the demo posts use (video/images/*.jpg): node video/mkimages.js
const { chromium } = require("playwright");
const path = require("node:path");
const IMGS = {
  sourdough: ["#7C2D12", "#F5A524", "Sourdough", "Baked fresh daily"],
  croissant: ["#B45309", "#FDE68A", "Croissants", "Butter, every morning"],
  bootcamp: ["#0E7490", "#14B8A6", "Beach bootcamp", "Sundays, 7 AM"],
  yoga: ["#134E4A", "#5EEAD4", "Sunrise yoga", "First class free"],
  studio: ["#1E3A8A", "#3B5BFD", "Brand launch", "A café, refreshed"],
  tips: ["#0F1B3D", "#818CF8", "5 design tips", "For small businesses"],
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
  for (const [k, [a, c, t, s]] of Object.entries(IMGS)) {
    await p.setContent(`<body style="margin:0;width:1080px;height:1080px;background:radial-gradient(circle at 30% 25%,${c},${a} 75%);display:flex;flex-direction:column;justify-content:flex-end;padding:90px;box-sizing:border-box;font-family:Arial Black,Arial,sans-serif;color:#fff"><div style="width:220px;height:220px;border-radius:50%;background:rgba(255,255,255,.22);position:absolute;right:110px;top:120px"></div><div style="font-size:120px;line-height:1;font-weight:900;text-transform:uppercase">${t}</div><div style="font-family:Arial;font-size:46px;margin-top:24px;opacity:.9">${s}</div></body>`);
    await p.screenshot({ path: path.join(__dirname, "images", `${k}.jpg`), quality: 85, type: "jpeg" });
  }
  await b.close();
})();
