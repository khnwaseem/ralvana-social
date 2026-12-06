const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/library"),
  slug: "social-library", order: 8, category: "Create",
  title: "Keep images in the media library",
  summary: "Store your team's images and videos in folders, edit them, and add them to any post.",
  steps: ["Upload images and videos, or save them from Compose", "Make a folder for each client", "Click an item to rename, move or edit it", "In Compose, press From library to use one"],
  ready: (p) => p.getByRole("heading", { name: "All media" }).waitFor(),
  scenes: [
    { say: "The media library keeps your images and videos in one place, for your whole team.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "All media" })); } },
    { say: "Press Upload to add files from your computer. Images you add in Compose can be saved here too.", do: async (h) => { await h.hover(h.page.getByText("Upload", { exact: true }).first()); } },
    { say: "Keep things tidy with folders, one for each client. Click a folder to see what's in it.", do: async (h) => { await h.click(h.page.getByRole("button", { name: "Sunrise Bakery", exact: true }).first()); await h.wait(1500); await h.click(h.page.getByRole("button", { name: "All media", exact: true }).first()); await h.wait(800); } },
    { say: "Filter by images or videos, and click any item to see it larger, rename it, move it to a folder, or edit it.", do: async (h) => { await h.click(h.page.getByRole("button", { name: "Images", exact: true })); await h.wait(600); await h.click(h.page.getByRole("button", { name: /^Butter croissants/ })); await h.wait(2500); await h.page.keyboard.press("Escape"); await h.wait(400); } },
    { say: "Logos from your brand kit are kept here too, so everyone on the team uses the right one. Each client's folder holds their own photos and logos together.", do: async (h) => { await h.tour([h.page.getByRole("button", { name: /^Sunrise Bakery logo/ }), h.page.getByRole("button", { name: /^Coast Fitness logo/ })], 900); } },
    { say: "When you write a post, press From library under Images, and pick what you need. That's the media library.", do: async (h) => { await h.go("/dashboard/compose"); await h.hover(h.page.getByRole("button", { name: "From library" }).last()); } },
  ],
};
