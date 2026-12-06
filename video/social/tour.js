const { site } = require("./_site");
const nav = (h, name) => h.page.locator("aside.side nav").getByRole("link", { name, exact: true });
const grp = (h, name) => h.page.locator("aside.side nav").getByRole("button", { name: new RegExp(`^${name}`) });
module.exports = {
  ...site("/dashboard"),
  slug: "social-tour", order: 1, category: "Getting started",
  title: "A tour of your dashboard",
  summary: "What's on your Home page, where every tool lives in the menu, and how to switch between your clients.",
  steps: ["Home shows what needs you today", "The menu groups tools by what you do: Create, Plan, Engage, Results", "Pick a portfolio to see one client at a time", "How-to videos and Contact us sit at the top right of every page"],
  ready: (p) => p.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }).waitFor(),
  scenes: [
    { say: "Welcome to Ralvana Social. This is your Home page. It's the first thing you see when you sign in, and it shows what needs you today.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: /Good/ })); } },
    { say: "If you're new, the Get started card walks you through your first post: take the short tour, connect a channel, and schedule something. Each step ticks itself off as you go.", do: async (h) => { await h.tour([h.page.getByRole("button", { name: "Start tour" }), h.page.getByText("Connect a channel"), h.page.getByText("Schedule your first post")], 900); } },
    { say: "Needs your attention lists anything that went wrong or is waiting on you. Here, one post didn't go out, one is waiting for approval, and there are comments to answer. Each row takes you straight to the right page.", do: async (h) => { await h.tour([h.page.getByText("1 post didn't go out everywhere"), h.page.getByText("1 post waits for approval"), h.page.getByText(/comments to answer/)], 1000); } },
    { say: "Scroll down for the numbers at a glance, the posts coming up next, and your wallet balance.", do: async (h) => { await h.scroll(560, 1400); await h.wait(500); await h.hover(h.page.getByRole("heading", { name: "Coming up" })); await h.wait(400); await h.hover(h.page.getByRole("heading", { name: "Wallet" })); } },
    { say: "On the left is the menu, grouped by what you want to do. Create is where you write posts, and keep your captions, templates, brand kit and images.", do: async (h) => { await h.scroll(-900, 600); await h.tour([nav(h, "Compose"), nav(h, "Captions & hashtags"), nav(h, "Brand kit"), nav(h, "Media library")], 700); } },
    { say: "Plan holds your calendar, the Instagram grid, the queue, approvals, and posts that repeat on their own.", do: async (h) => { await h.tour([nav(h, "Calendar"), nav(h, "Instagram grid"), nav(h, "Queue"), nav(h, "Evergreen")], 700); } },
    { say: "Engage is for comments, reviews and alerts. And Results has your analytics, competitors, client reports and tracked links. Click a group's name to open or close it.", do: async (h) => { await h.click(grp(h, "Create")); await h.wait(300); await h.click(grp(h, "Engage")); await h.wait(400); await h.click(grp(h, "Results")); await h.wait(400); } },
    { say: "If you manage several brands, pick one here, under Portfolio. Then the calendar, queue and analytics show only that client's accounts.", do: async (h) => { await h.select(h.page.getByLabel("Portfolio"), { label: "Sunrise Bakery (3)" }); await h.wait(1200); await h.select(h.page.getByLabel("Portfolio"), { index: 0 }); } },
    { say: "And at the top right of every page, How-to videos opens a library of short videos like this one. Videos for the page you're on come first.", do: async (h) => { await h.click(h.page.locator(".dash-top").getByRole("button", { name: "How-to videos" })); await h.wait(1500); await h.hover(h.page.locator(".learn-item").nth(2)); await h.wait(600); await h.hover(h.page.locator(".learn-cats")); } },
    { say: "Still stuck? Press Contact us, and send a message straight to our team. We'll answer right here.", do: async (h) => { await h.click(h.page.getByRole("dialog").getByRole("button", { name: "Close" })); await h.wait(300); await h.hover(h.page.locator(".dash-top").getByRole("link", { name: /Contact us/ })); } },
  ],
  css: ".dash-top{display:flex!important}",
};
