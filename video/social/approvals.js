const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/approvals"),
  slug: "social-approvals", order: 12, category: "Plan",
  title: "Approve posts before they go out",
  summary: "Make posts wait for approval, for the whole workspace, one client or one teammate, then approve them or ask for changes.",
  steps: ["Turn approval on in Settings, for one client in Portfolios, or for one teammate in Team", "Posts that need approval wait in Approvals", "Approve to schedule it, or Request changes with a comment", "The author gets an alert either way"],
  ready: (p) => p.getByRole("heading", { name: "Approvals" }).waitFor(),
  scenes: [
    { say: "Approvals let someone check a post before it goes out. Posts here won't be published until they're approved.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: /Waiting for approval/ })); } },
    { say: "This one was written by Rohan, a junior teammate. You can see the post, when it's meant to go out, and every account it goes to.", do: async (h) => { await h.tour([h.page.getByText("Holiday hours").first(), h.page.getByText("sent by").first(), h.page.getByText("Pinterest · Sunrise Bakery").first()], 900); } },
    { say: "If something needs fixing, write a comment and press Request changes. Rohan gets an alert with your note.", do: async (h) => { await h.type(h.page.getByPlaceholder(/Comment/), "Please add that we're closed on Christmas Day.", 35); await h.hover(h.page.getByRole("button", { name: "Request changes" })); } },
    { say: "If it looks good, press Approve. The post is scheduled, and goes out at its time.", do: async (h) => { await h.page.getByPlaceholder(/Comment/).fill(""); await h.click(h.page.getByRole("button", { name: "Approve", exact: true })); await h.wait(1500); } },
    { say: "Who needs approval is up to you. In Settings, you can make every post wait. In Portfolios, turn it on for one client, and even share a review link so the client can approve posts without an account.", do: async (h) => {
      await h.go("/dashboard/portfolios"); await h.hover(h.page.getByText("Posts need approval").first()); await h.wait(500); await h.hover(h.page.getByRole("button", { name: "Share a review link with the client" }).first());
    } },
    { say: "And in Settings, under Team, you can make one person's posts need approval, while everyone else posts freely.", do: async (h) => { await h.go("/dashboard/settings"); await h.hover(h.page.getByRole("heading", { name: /^Team/ })); await h.wait(300); await h.hover(h.page.getByText("Posts need approval").first()); } },
  ],
};
