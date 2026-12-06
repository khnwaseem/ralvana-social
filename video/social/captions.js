const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/saved"),
  slug: "social-captions", order: 6, category: "Create",
  title: "Save captions and hashtag groups",
  summary: "Keep the lines and hashtags you use again and again, and add them to any post in one click.",
  steps: ["Captions & hashtags → New caption, or switch to Hashtag groups", "Give it a name; keep it for one client or all", "In Compose, open Saved captions or Hashtag groups and click one", "Or save a post's hashtags straight from Compose"],
  ready: (p) => p.getByRole("heading", { name: "Free trial class" }).waitFor(),
  scenes: [
    { say: "Captions and hashtags is where you keep the words you use again and again, like a sign-off, an offer, or a set of hashtags.", do: async (h) => { await h.tour([h.page.getByRole("heading", { name: "Free trial class" }), h.page.getByRole("heading", { name: "Pre-order sign-off" })], 900); } },
    { say: "To add one, press New caption. Give it a name, write the text, and choose whether it's for one client or for everyone.", do: async (h) => {
      await h.click(h.page.getByRole("button", { name: "New caption" })); await h.wait(500);
      await h.type(h.page.getByPlaceholder("e.g. Weekend offer"), "Christmas orders", 45);
      await h.type(h.page.getByPlaceholder(/Order by Friday/), "Christmas orders close on 20 December. Order early and we'll keep yours ready!", 25);
      await h.click(h.page.getByRole("button", { name: "Save", exact: true })); await h.wait(1200);
    } },
    { say: "Hashtag groups work the same way. Paste a list of hashtags, and Ralvana tidies them up for you.", do: async (h) => { await h.click(h.page.getByRole("button", { name: /^Hashtag groups/ })); await h.wait(1000); await h.hover(h.page.getByRole("heading", { name: "Bakery" })); } },
    { say: "Use in a post opens Compose with it filled in. Copy puts it on your clipboard, to use anywhere.", do: async (h) => { await h.tour([h.page.getByRole("button", { name: "Use in a post" }).first(), h.page.getByRole("button", { name: "Copy" }).first()], 800); } },
    { say: "In Compose, the Saved captions and Hashtag groups buttons sit right under your text. Click one, pick an item, and it's added to your post.", do: async (h) => {
      await h.go("/dashboard/compose"); await h.page.getByPlaceholder("What do you want to say?").scrollIntoViewIfNeeded();
      await h.click(h.page.getByRole("button", { name: /Saved captions/ })); await h.wait(800);
      await h.click(h.page.locator(".snip-item").first()); await h.wait(1200);
    } },
  ],
};
