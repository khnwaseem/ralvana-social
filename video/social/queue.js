const { site } = require("./_site");
const tab = (h, name) => h.page.getByRole("button", { name: new RegExp(`^${name}`) });
module.exports = {
  ...site("/dashboard/queue"),
  slug: "social-queue", order: 11, category: "Plan",
  title: "Check the queue and fix a failed post",
  summary: "See what's going out next, cancel a post, and find out why a post failed and send it again.",
  steps: ["Scheduled lists what goes out next, soonest first", "Cancel takes a post off the schedule", "Sent and failed shows what each network said", "Fix the problem, then press Retry"],
  ready: (p) => p.getByRole("heading", { name: "Queue" }).waitFor(),
  scenes: [
    { say: "The queue is a list of your posts, in the order they'll go out. Scheduled shows everything that's coming up, soonest first.", do: async (h) => { await h.hover(tab(h, "Scheduled")); await h.wait(300); await h.hover(h.page.locator("main").getByText("New on the menu this week")); } },
    { say: "Each post shows its time, its text, and every account it goes to. A post with a first comment shows that too.", do: async (h) => { await h.tour([h.page.getByText("LinkedIn · Bloom Studio: scheduled").first(), h.page.getByText("First comment:").first()], 900); } },
    { say: "Changed your mind about a post? Press Cancel, and it won't go out.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: "Cancel" }).first()); } },
    { say: "Sent and failed shows what already went out. If a post failed on a network, it's marked in amber, with what the network said, in plain words.", do: async (h) => { await h.click(tab(h, "Sent and failed")); await h.wait(900); await h.hover(h.page.locator("main").getByText("Weekend special").first()); await h.wait(300); await h.hover(h.page.locator("main").getByText(/sign-in has expired/).first()); } },
    { say: "Here, the Facebook sign-in expired. Reconnect the account in Settings, then come back and press Retry. It only sends to the accounts that failed, so nobody sees the post twice.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: "Retry", exact: true }).first()); } },
    { say: "You'll also get an alert when a post fails, here in Alerts and by email, so nothing slips through.", do: async (h) => { await h.click(h.page.locator("aside.side nav").getByRole("button", { name: /^Engage/ })); await h.wait(400); await h.click(h.page.locator("aside.side nav").getByRole("link", { name: /^Alerts/ })); await h.wait(1500); await h.hover(h.page.locator("main").getByText("A post couldn't go out").first()); } },
  ],
};
