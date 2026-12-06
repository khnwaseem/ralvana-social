const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/evergreen"),
  slug: "social-evergreen", order: 13, category: "Plan",
  title: "Repost your best posts with Evergreen",
  summary: "Keep your calendar full: pick posts worth sharing again, set weekly time slots, and let Ralvana repost them in turn. Smart reposting suggests your top posts.",
  steps: ["Add posts from your past posts, or write a new one with a few versions", "Set weekly time slots, or use a quick start", "Switch on Repost evergreen posts automatically and Save", "Smart reposting suggests your best older posts"],
  ready: (p) => p.getByRole("heading", { name: "Time slots" }).waitFor(),
  scenes: [
    { say: "Evergreen posts are posts worth sharing again, like tips, best sellers or how-tos. Ralvana reposts them for you, so your calendar never runs empty.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Evergreen", exact: true })); } },
    { say: "First, pick the time slots. Each slot gets the evergreen post that has waited the longest. Add a day and time, or use a quick start, like weekdays at ten.", do: async (h) => {
      await h.hover(h.page.getByRole("group", { name: "Weekly time slots" })); await h.wait(300);
      await h.click(h.page.getByRole("button", { name: "Weekdays at 10:00" })); await h.wait(600);
    } },
    { say: "Choose how far ahead to plan. The reposts appear on your calendar, so you can move or cancel any of them.", do: async (h) => { await h.hover(h.page.getByText("Plan ahead").first()); } },
    { say: "Tick Repost evergreen posts automatically, and press Save. That's it.", do: async (h) => {
      await h.click(h.page.getByText("Repost evergreen posts automatically").first()); await h.wait(300);
      await h.click(h.page.getByRole("button", { name: /^(Switch on and save|Save)$/ })); await h.wait(1500);
    } },
    { say: "To add posts, press Add posts. Pick from your past posts, or write a new one, with a few different versions, so people don't see the same words each time.", do: async (h) => {
      await h.click(h.page.getByRole("button", { name: "Add posts" }).first()); await h.wait(1500);
      await h.click(h.page.getByRole("group", { name: "Add from" }).getByRole("button", { name: "Write a new one" })); await h.wait(1500);
      await h.click(h.page.getByRole("dialog").getByRole("button", { name: "Close" }));
    } },
    { say: "Smart reposting looks at your older posts and suggests the ones that did best. Add one with a single click, and AI can even write a fresh version.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Smart reposting" })); await h.wait(300); await h.hover(h.page.getByRole("button", { name: "Add to evergreen" }).first()); } },
    { say: "Your evergreen posts are listed at the bottom. Edit, pause, or remove any of them at any time.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Evergreen posts" })); await h.wait(300); await h.hover(h.page.getByRole("button", { name: "Pause" }).first()); } },
  ],
};
