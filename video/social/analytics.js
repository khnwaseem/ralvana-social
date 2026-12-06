const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/analytics"),
  slug: "social-analytics", order: 15, category: "Results",
  title: "See what's working in Analytics",
  summary: "Followers, views and engagement across all your accounts, your best posts, and when your audience is most active.",
  steps: ["Pick 7, 30 or 90 days", "Choose one account or all of them", "Charts show engagement per day and follower growth", "Sort your posts by engagement to find your best ones"],
  ready: (p) => p.getByRole("heading", { name: "Engagement per day" }).waitFor(),
  scenes: [
    { say: "Analytics shows how your accounts are doing. The boxes at the top add up followers, views, posts, and engagement, across every account you've connected.", do: async (h) => { await h.tour([h.page.getByText("Followers", { exact: true }).first(), h.page.getByText("Views", { exact: true }).first(), h.page.getByText("Engagement", { exact: true }).first()], 800); } },
    { say: "Choose the period: seven, thirty or ninety days.", do: async (h) => { await h.click(h.page.getByRole("button", { name: "90 days" })); await h.wait(1200); } },
    { say: "To look at one account, pick it here. The numbers and charts change to just that account.", do: async (h) => { await h.select(h.page.getByLabel("Account"), { index: 2 }); await h.wait(1500); await h.select(h.page.getByLabel("Account"), { index: 0 }); await h.wait(600); } },
    { say: "Engagement per day shows when people reacted most, and Followers shows how your audience is growing.", do: async (h) => { await h.tour([h.page.getByRole("heading", { name: "Engagement per day" }), h.page.getByRole("heading", { name: "Followers" })], 900); } },
    { say: "By account compares each account side by side. And below, every post is listed with its likes, comments and shares. Sort by Most engagement to see what your audience loved.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "By account" })); await h.wait(300); await h.click(h.page.getByRole("button", { name: "Most engagement" })); await h.wait(1200); } },
    { say: "Need to share the numbers? PDF report makes a branded report you can download or email to a client.", do: async (h) => { await h.scroll(-4000, 800); await h.hover(h.page.getByRole("link", { name: "PDF report" })); } },
    { say: "And under Results, Competitors lets you track up to a few rival accounts, to see how your growth compares.", do: async (h) => { await h.hover(h.page.locator("aside.side nav").getByRole("link", { name: "Competitors" })); } },
  ],
};
