const { site } = require("./_site");
const item = (h, name) => h.page.locator("main button", { hasText: name }).first();
module.exports = {
  ...site("/dashboard/inbox"),
  slug: "social-inbox", order: 14, category: "Engage",
  title: "Answer comments in the Inbox",
  summary: "Read and answer comments from all your accounts in one place, and mark them done as you go.",
  steps: ["To answer lists new comments, newest first", "Filter by network or account", "Click a comment to read the thread and reply as your account", "Mark done when it's handled"],
  ready: (p) => p.getByText("Priya Sharma").first().waitFor(),
  scenes: [
    { say: "The Inbox brings comments from all your accounts into one list, so you don't have to open every app.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Inbox" })); } },
    { say: "To answer shows the comments you haven't dealt with yet. Each one shows who wrote it, on which network, and which of your posts it's on.", do: async (h) => { await h.tour([item(h, "Priya Sharma"), item(h, "Marcus Lee"), item(h, "Daniel Ortiz")], 800); } },
    { say: "Looking after one client? Filter by network, or by account.", do: async (h) => { await h.select(h.page.locator("main select").first(), { index: 1 }); await h.wait(1000); await h.select(h.page.locator("main select").first(), { index: 0 }); } },
    { say: "Click a comment to open it. Write your answer here, and Send reply posts it as your account, right under their comment.", do: async (h) => {
      await h.click(item(h, "Priya Sharma")); await h.wait(900);
      await h.type(h.page.getByPlaceholder(/^Answer Priya/), "Thank you, Priya! We'll share the palette as a free download this Friday.", 28);
      await h.hover(h.page.getByRole("button", { name: "Send reply" }));
    } },
    { say: "When a comment needs no answer, or you've answered it somewhere else, press Mark done, and it moves to Done.", do: async (h) => { await h.click(item(h, "Tom Becker")); await h.wait(700); await h.click(h.page.getByRole("button", { name: "Mark done" }).first()); await h.wait(1000); } },
    { say: "The number next to Inbox in the menu shows how many comments are waiting, so you always know when someone's talking to you.", do: async (h) => { await h.hover(h.page.locator("aside.side nav").getByRole("link", { name: /^Inbox/ })); } },
  ],
};
