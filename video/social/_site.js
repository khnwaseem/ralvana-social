// Shared by the Social scripts: the site, its brand and the demo sign-in (ralvana-backend scripts/demo-server.js).
const URL = process.env.SOCIAL_URL ?? "http://localhost:3002";
async function signIn(ctx) {
  const r = await ctx.request.post("http://localhost:4000/api/v1/auth/login", { headers: { Origin: URL }, data: { email: "demo@bloomstudio.test", password: "DemoPass123!" } });
  if (!r.ok()) throw new Error(`demo sign-in failed: ${r.status()}`);
  // The How-to videos button lists these scripts (Admin isn't part of the demo), with posters already made.
  await ctx.route("**/api/v1/learn?site=social", (route) => route.fulfill({ json: { videos: library() } }));
  await ctx.route("**/demo-learn/**", (route) => { const f = path.join(OUT, path.basename(new globalThis.URL(route.request().url()).pathname)); return fs.existsSync(f) ? route.fulfill({ path: f }) : route.fulfill({ status: 404 }); });
}
const fs = require("node:fs");
const path = require("node:path");
const OUT = path.join(__dirname, "../out/social");
function library() {
  return fs.readdirSync(__dirname).filter((f) => !f.startsWith("_") && f.endsWith(".js")).map((f) => require(`./${f}`))
    .sort((a, b) => a.order - b.order)
    .map((s) => ({ id: s.slug, title: s.title, summary: s.summary, category: s.category, page: s.page, steps: s.steps, durationSec: 75, youtube: "", video: `${URL}/demo-learn/${s.slug}.mp4`, poster: `${URL}/demo-learn/${s.slug}.jpg`, captions: "" }));
}
// The menu groups stay open, so each video starts with the same sidebar.
const site = (path, extra) => ({ brand: "Ralvana Social", url: URL + path, cardUrl: URL + "/", page: path, signIn, ...extra });
module.exports = { site, URL };
