const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/grid"),
  slug: "social-grid", order: 10, category: "Plan",
  title: "Plan your Instagram grid",
  summary: "See how your Instagram profile will look once your scheduled posts go out, and swap posts around until it looks right.",
  steps: ["Pick the Instagram account", "Scheduled posts sit on top of what's already published", "Drag one post onto another to swap their times, or use Swap", "Click a post to edit it"],
  ready: (p) => p.getByRole("heading", { name: "Instagram grid" }).waitFor(),
  scenes: [
    { say: "The Instagram grid shows how your profile will look once your scheduled posts go out. Your upcoming posts sit at the top, above what's already published.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: /^Open post\./ }).first()); await h.wait(300); await h.glide(900, 650, 1000); } },
    { say: "Pick which Instagram account to look at.", do: async (h) => { await h.select(h.page.getByLabel("Instagram account"), { index: 1 }); await h.wait(1200); await h.select(h.page.getByLabel("Instagram account"), { index: 0 }); await h.wait(800); } },
    { say: "Don't like the order? Drag one post onto another, and they swap times. Or press Swap and tap two posts. That works on a phone too.", do: async (h) => { const posts = h.page.getByRole("button", { name: /^Open post\./ }); await h.drag(posts.nth(0), posts.nth(1)); await h.wait(1200); } },
    { say: "Click a scheduled post to open it and make changes. Hide published shows only what's coming up.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: /^Open post\./ }).first()); await h.wait(300); await h.hover(h.page.getByRole("button", { name: "Hide published" })); } },
  ],
};
