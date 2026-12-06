const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/billing"),
  slug: "social-wallet", order: 18, category: "Account",
  title: "Wallet, recharge and usage",
  summary: "Ralvana Social is pay as you go: recharge your wallet, see every charge, set a spending cap, and download your statement.",
  steps: ["Usage & billing shows this month's posts and what they cost", "Recharge the wallet in Settings; bigger recharges get a bonus", "Set a monthly spending cap and a warning", "Download the month as CSV or PDF"],
  ready: (p) => p.getByRole("heading", { name: "How it adds up" }).waitFor(),
  scenes: [
    { say: "Ralvana Social is pay as you go. There's no monthly plan: you pay only for the posts that go out, from a prepaid wallet.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Usage & billing" })); } },
    { say: "Usage and billing shows how this month adds up: how many posts went out on each network, how many were free, and what was charged.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "How it adds up" })); await h.scroll(300, 900); } },
    { say: "Everything used lists each charge. Pick another month here, and download it as a CSV or a PDF for your accounts.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Everything used" })); await h.wait(300); await h.scroll(-300, 600); await h.tour([h.page.getByLabel("Month"), h.page.getByRole("button", { name: "Download PDF" })], 800); } },
    { say: "To add money, go to Settings, Wallet. Pick an amount, or type your own. Bigger recharges come with a bonus. Click an amount, and pay securely with Razorpay.", do: async (h) => {
      await h.go("/dashboard/settings#wallet"); await h.page.getByRole("heading", { name: /^Wallet/ }).last().scrollIntoViewIfNeeded(); await h.wait(400);
      await h.tour([h.page.getByRole("button", { name: /₹500/ }), h.page.getByRole("button", { name: /₹2,000/ }), h.page.getByRole("button", { name: /₹10,000/ })], 700); await h.hover(h.page.getByRole("button", { name: "Recharge", exact: true }));
    } },
    { say: "To stay in control, set a monthly spending cap. You'll get a warning as you get close, and posts that cost money pause when you reach it.", do: async (h) => { await h.page.getByRole("heading", { name: /Spending cap/ }).scrollIntoViewIfNeeded(); await h.wait(300); await h.type(h.page.getByLabel(/Monthly cap/), "1500", 80); await h.hover(h.page.getByRole("button", { name: "Save cap" })); } },
    { say: "If your wallet runs low, a banner at the top of the dashboard tells you, so your posts never stop by surprise.", do: async (h) => { await h.scroll(-3000, 900); } },
  ],
};
