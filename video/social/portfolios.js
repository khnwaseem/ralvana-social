const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/portfolios"),
  slug: "social-portfolios", order: 3, category: "Getting started",
  title: "Manage clients with portfolios",
  summary: "Group each client's accounts into a portfolio, so you can post to all of them in one click, see them on their own, and get client approval.",
  steps: ["Portfolios → New portfolio: name, colour and accounts", "Post to all picks every account of that client", "Choose the portfolio in the menu to see only that client", "Turn on Posts need approval and share a review link with the client"],
  ready: (p) => p.getByRole("heading", { name: "Sunrise Bakery" }).waitFor(),
  scenes: [
    { say: "If you look after several brands or clients, portfolios keep them apart. Each portfolio groups one client's accounts.", do: async (h) => { await h.tour([h.page.getByRole("heading", { name: "Bloom Studio" }), h.page.getByRole("heading", { name: "Coast Fitness" }), h.page.getByRole("heading", { name: "Sunrise Bakery" })], 800); } },
    { say: "To make one, press New portfolio. Give it a name and a colour, and tick the accounts that belong to the client.", do: async (h) => { await h.click(h.page.getByRole("button", { name: "New portfolio" })); await h.wait(700);
      const form = h.page.getByRole("region", { name: "New portfolio" });
      await h.type(form.getByPlaceholder(/Client or brand/), "Green Leaf Café", 50); await h.wait(400);
      await h.click(form.locator("label", { hasText: "Instagram" }).first()); await h.wait(900);
      await h.click(form.getByRole("button", { name: "Cancel" })); await h.wait(300); } },
    { say: "Post to all opens Compose with every account of that client already picked. And Open calendar shows only that client's posts.", do: async (h) => { await h.tour([h.page.getByRole("link", { name: "Post to all" }).first(), h.page.getByRole("button", { name: "Open calendar" }).first()], 900); } },
    { say: "Turn on Posts need approval, and every post for this client waits to be approved first.", do: async (h) => { await h.hover(h.page.getByText("Posts need approval").first()); } },
    { say: "Then share a review link with the client. They can see the posts coming up and approve them, or ask for changes, without making an account.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: "Share a review link with the client" }).first()); } },
    { say: "Anywhere in the dashboard, choose a portfolio in the menu, and the calendar, queue, inbox and analytics show only that client.", do: async (h) => { await h.select(h.page.getByLabel("Portfolio"), { label: "Coast Fitness (3)" }); await h.wait(1200); await h.go("/dashboard/calendar"); await h.wait(1000); } },
  ],
};
