const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/settings"),
  slug: "social-connect", order: 2, category: "Getting started",
  title: "Connect your social accounts",
  summary: "Connect Facebook Pages, Instagram, LinkedIn, YouTube, Pinterest, TikTok, Bluesky, X and more, and see what each one costs.",
  steps: ["Open Settings → Social accounts", "Click Connect for a network and sign in on its own page", "Choose which Pages or accounts to share with Ralvana", "Each account shows its price per post and free posts left"],
  ready: (p) => p.getByRole("heading", { name: /Connected \(/ }).waitFor(),
  scenes: [
    { say: "Before you can post, connect your social accounts. Open Settings. At the top, you'll see every account that's already connected.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: /Connected \(/ })); } },
    { say: "Each one shows its network, who connected it, what a post costs, and how many free posts are left this month.", do: async (h) => { await h.tour([h.page.locator("main").getByText("@sunrisebakery").first(), h.page.getByText(/Instagram · connected by Aisha Khan/).first()], 1000); } },
    { say: "If an account's sign-in expires, it's marked here with a Reconnect button. Disconnect removes an account from Ralvana, and its scheduled posts stop.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: "Disconnect" }).first()); } },
    { say: "To add an account, scroll down to Add another account, and pick the network.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Add another account" })); } },
    { say: "You always sign in on the network's own page, so Ralvana never sees your password. On Facebook, you choose which Pages to share, and Instagram business accounts linked to them come along too.", do: async (h) => { await h.tour([h.page.getByRole("link", { name: "Connect more Pages" }), h.page.getByRole("link", { name: /Connect another YouTube/ }), h.page.getByRole("link", { name: /Connect another TikTok/ })], 900); } },
    { say: "Some networks, like Telegram or Mastodon, need a little more information first. Click the button and follow the steps on screen.", do: async (h) => { await h.click(h.page.getByRole("button", { name: "Telegram", exact: true })); await h.wait(1500); await h.click(h.page.getByRole("button", { name: "Telegram", exact: true })); } },
    { say: "Below that is a table of what each platform costs per post, in your currency. You only pay for posts that go out, from your prepaid wallet.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: /What each platform costs/ })); await h.scroll(300, 800); } },
  ],
};
