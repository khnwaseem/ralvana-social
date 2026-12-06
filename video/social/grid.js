const path = require("node:path");
const { site, URL } = require("./_site");
const base = site("/dashboard/grid");
// The demo accounts have no Instagram sign-in, so the posts already on the profile are filled in
// here (sample photos), as Instagram would return them.
const PHOTOS = { sunrise: ["sourdough", "croissant", "sourdough", "croissant", "sourdough", "croissant", "sourdough", "croissant", "sourdough"], coast: ["bootcamp", "yoga", "bootcamp", "yoga", "bootcamp", "yoga", "bootcamp", "yoga", "bootcamp"] };
async function signIn(ctx) {
  await base.signIn(ctx);
  await ctx.route("**/demo-img/*", (r) => r.fulfill({ path: path.join(__dirname, "../images", path.basename(new globalThis.URL(r.request().url()).pathname)) }));
  await ctx.route(/\/api\/v1\/social\/[^/]+\/grid/, async (r) => {
    if (r.request().method() !== "GET") return r.continue();
    const res = await r.fetch(); const j = await res.json();
    const which = (j.account?.username ?? "").includes("coast") ? "coast" : "sunrise";
    j.error = ""; j.published = PHOTOS[which].map((k, i) => ({ id: `p${i}`, text: "", at: new Date(Date.now() - (i + 1) * 3 * 864e5).toISOString(), url: "", imageUrl: `${URL}/demo-img/${k}.jpg`, mediaType: "IMAGE", likes: 120 + i * 7, comments: 4 + i }));
    await r.fulfill({ response: res, json: j });
  });
}
module.exports = {
  ...base, signIn,
  slug: "social-grid", order: 10, category: "Plan",
  title: "Plan your Instagram grid",
  summary: "See how your Instagram profile will look once your scheduled posts go out, and swap posts around until it looks right.",
  steps: ["Pick the Instagram account", "Scheduled posts sit on top of what's already published", "Drag one post onto another to swap their times, or use Swap", "Click a post to edit it"],
  ready: (p) => p.getByRole("heading", { name: "Instagram grid" }).waitFor(),
  scenes: [
    { say: "The Instagram grid shows how your profile will look once your scheduled posts go out. Your upcoming posts sit at the top, above what's already published.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: /^Open post\./ }).first()); await h.wait(300); await h.glide(900, 650, 1000); } },
    { say: "Pick which Instagram account to look at.", do: async (h) => { await h.select(h.page.getByLabel("Instagram account"), { index: 1 }); await h.wait(1200); await h.select(h.page.getByLabel("Instagram account"), { index: 0 }); await h.wait(800); } },
    { say: "Don't like the order? Drag one post onto another, and they swap times. Or press Swap and tap two posts. That works on a phone too.", do: async (h) => { const posts = h.page.getByRole("button", { name: /^Open post\./ }); await h.drag(posts.nth(0), posts.nth(1)); await h.wait(1200); } },
    { say: "The key on the right explains the colours: posts scheduled from Ralvana, posts waiting for approval or changes, and what's already on Instagram. The grid is free, so check it as often as you like.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "How to read it" })); await h.wait(400); await h.glide(1300, 420, 900); } },
    { say: "Click a scheduled post to open it and make changes. Hide published shows only what's coming up.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: /^Open post\./ }).first()); await h.wait(300); await h.hover(h.page.getByRole("button", { name: "Hide published" })); } },
  ],
};
