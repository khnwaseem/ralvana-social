// Records how-to videos from their scripts: node video/make.js social/compose [social/calendar …]
// For each script: narration per scene (tts_all.py) → a browser recording timed to it → title and
// end cards → compose.py (MP4 + captions + poster). Adds the video to out/<site>/videos.json, the
// file Ralvana Admin → How-to videos → "Upload a folder" reads.
// Needs the site running (see README.md) and ralvana-backend's scripts/demo-server.js (restarted per video,
// so each recording starts from the same sample brands). DRY=1 runs the scenes only (no voice, no video file).
const { chromium } = require("playwright");
const { execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { CURSOR, helpers } = require("./lib");
const { card } = require("./card");

const W = 1600, H = 900;
const OUT = process.env.OUT ?? path.join(__dirname, "out");

const BACKEND = path.resolve(process.env.BACKEND_DIR ?? path.join(__dirname, "../../ralvana-backend"));
async function demoServer() {
  const p = spawn("node", ["scripts/demo-server.js", path.join(__dirname, "images")], { cwd: BACKEND, env: { ...process.env, TZ: "Asia/Kolkata" }, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((res, rej) => { let buf = ""; p.stdout.on("data", (d) => { buf += d; if (buf.includes("Ready.")) res(); }); p.on("exit", (c) => rej(new Error("demo server exited " + c))); });
  return p;
}

async function record(name) {
  const spec = require(`./${name}`);
  const site = name.split("/")[0];
  const rec = fs.mkdtempSync(`/tmp/rec-${spec.slug}-`);
  const scenes = spec.scenes.map((s, i) => ({ id: `s${i + 1}`, say: s.say }));
  fs.writeFileSync(`${rec}/in.json`, JSON.stringify(scenes));
  const DRY = !!process.env.DRY;
  if (DRY) fs.writeFileSync(`${rec}/scenes.json`, JSON.stringify(scenes.map((s) => ({ ...s, dur: 0.3 }))));
  else execFileSync("python3", [path.join(__dirname, "tts_all.py"), `${rec}/in.json`, rec, process.env.VOICE ?? "af_heart"], { stdio: "inherit" });
  const timed = JSON.parse(fs.readFileSync(`${rec}/scenes.json`));

  const server = spec.demo === false ? null : await demoServer();
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, locale: "en-IN", timezoneId: "Asia/Kolkata", ...(DRY ? {} : { recordVideo: { dir: `${rec}/raw`, size: { width: W, height: H } } }) });
    const t0 = Date.now();
    if (spec.signIn) await spec.signIn(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    await page.addInitScript(() => { try { localStorage.setItem("theme", "light"); } catch {} });
    await page.addInitScript(CURSOR);
    // The top bar (How-to videos, Contact us) stays out of the way, on every page the video opens.
    await page.addInitScript((css) => { const add = () => { const st = document.createElement("style"); st.textContent = css; document.head.append(st); }; if (document.head) add(); else addEventListener("DOMContentLoaded", add); }, `.dash-top{display:none!important} ${spec.css ?? ""}`);
    page.on("dialog", (d) => d.accept(spec.dialogAnswer ?? ""));
    await page.goto(spec.url);
    await page.waitForLoadState("networkidle").catch(() => {});
    if (spec.ready) await spec.ready(page);
    const h = helpers(page, { W, H });
    await page.mouse.move(W / 2, H / 2); await h.wait(400);
    const start = (Date.now() - t0) / 1000;
    const marks = [];
    for (let i = 0; i < spec.scenes.length; i++) {
      const s0 = Date.now();
      marks.push({ id: timed[i].id, at: +((s0 - t0) / 1000 - start).toFixed(3) });
      try { await spec.scenes[i].do(h); } catch (e) { await page.screenshot({ path: `/tmp/fail-${spec.slug}-s${i + 1}.png` }); throw e; }
      const left = timed[i].dur * 1000 + 450 - (Date.now() - s0);
      if (left > 0) await h.wait(left);
    }
    await h.wait(700);
    const end = (Date.now() - t0) / 1000;
    await page.close(); const video = DRY ? "" : await page.video().path(); await ctx.close();
    fs.writeFileSync(`${rec}/timeline.json`, JSON.stringify({ start, end, marks, video }));
    const over = timed.map((t, i) => (marks[i + 1] ? marks[i + 1].at - marks[i].at - t.dur : 0)).filter((x) => x > 4);
    if (over.length) console.log(`  note: ${over.length} scene(s) run more than 4 s past their narration`);
  } finally { await b.close(); server?.kill(); }

  if (DRY) { console.log(`✓ dry ${spec.slug}`); return; }
  const mins = Math.max(1, Math.round((JSON.parse(fs.readFileSync(`${rec}/timeline.json`)).end + 7) / 60));
  await card({ brand: spec.brand, kicker: `How-to video · ${mins} min`, title: spec.title, url: spec.cardUrl ?? spec.url }, `${rec}/intro.png`);
  await card({ brand: spec.brand, kicker: "That's it", title: spec.outro ?? "Watch more in How-to videos", foot: spec.foot ?? "Top right of every page · Questions: support@ralvana.com", url: spec.cardUrl ?? spec.url }, `${rec}/outro.png`);
  const dir = path.join(OUT, site); fs.mkdirSync(dir, { recursive: true });
  const outLine = execFileSync("python3", [path.join(__dirname, "compose.py"), rec, spec.slug, dir]).toString().trim();
  const sec = Math.round(Number(outLine.split(" ")[1]));
  const mf = path.join(dir, "videos.json");
  const list = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf)) : [];
  const entry = { order: spec.order ?? 99, title: spec.title, summary: spec.summary, category: spec.category, page: spec.page, steps: spec.steps, durationSec: sec, video: `${spec.slug}.mp4`, poster: `${spec.slug}.jpg`, captions: `${spec.slug}.vtt`, published: true };
  const next = [...list.filter((v) => v.video !== entry.video), entry].sort((a, b) => a.order - b.order);
  fs.writeFileSync(mf, JSON.stringify(next, null, 1));
  console.log(`✓ ${site}/${spec.slug}.mp4 · ${sec}s`);
}

(async () => {
  let failed = 0;
  for (const n of process.argv.slice(2)) { try { await record(n.replace(/\.js$/, "")); } catch (e) { failed++; console.error(`✗ ${n}: ${e.message.split("\n")[0]}`); } }
  process.exit(failed ? 1 : 0);
})();
