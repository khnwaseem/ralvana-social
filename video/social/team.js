const { site } = require("./_site");
const team = (h) => h.page.getByRole("heading", { name: /^Team/ });
module.exports = {
  ...site("/dashboard/settings"),
  slug: "social-team", order: 17, category: "Account",
  title: "Invite your team",
  summary: "Add teammates with the right role, limit them to some clients, and make a junior's posts need approval. Seats are free.",
  steps: ["Settings → Team → Add someone", "Pick a role: admin, editor, approver or viewer", "Choose which clients they work on", "Tick Posts need approval for anyone whose posts should be checked"],
  ready: async (p) => { await p.getByRole("heading", { name: /^Team/ }).scrollIntoViewIfNeeded(); },
  scenes: [
    { say: "You can bring your whole team into Ralvana Social. Open Settings and scroll to Team.", do: async (h) => { await h.hover(team(h)); } },
    { say: "Everyone's listed with their role. Admins can do everything. Editors write and schedule posts. Approvers check posts, and viewers can only look.", do: async (h) => { await h.tour([h.page.getByLabel("Role for Rohan Mehta"), h.page.getByLabel("Role for Meera Shah"), h.page.getByLabel("Role for dev@coastfitness.test")], 900); } },
    { say: "For an agency, you can limit someone to certain clients. Priya is a freelancer who only works on Coast Fitness, so she only sees those accounts.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: /Clients Priya Nair works on/ })); } },
    { say: "Tick Posts need approval for someone new, and their posts wait for you to check them first.", do: async (h) => { await h.hover(h.page.getByText("Posts need approval").first()); } },
    { say: "To add someone, type their email, choose a role and the clients they work on, and press Add or invite. If they don't have a Ralvana account yet, they get an invitation by email.", do: async (h) => {
      await h.type(h.page.getByLabel("Email", { exact: true }), "sara@bloomstudio.test", 45);
      await h.select(h.page.getByLabel("Role", { exact: true }), "editor");
      await h.click(h.page.getByRole("button", { name: "Add or invite" })); await h.wait(1800);
    } },
    { say: "Team seats are free, so add as many people as you need.", do: async (h) => { await h.hover(team(h)); } },
  ],
};
