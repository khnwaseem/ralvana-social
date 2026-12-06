const { site } = require("./_site");
const base = site("/dashboard/reports");
// Tracked links are made by eSkillsfy's link service, which the demo can't reach, so its answers are
// played here: the link is "made" in the browser, with a few clicks to show.
async function signIn(ctx) {
  await base.signIn(ctx);
  const made = [];
  await ctx.route(/\/api\/v1\/social\/[^/]+\/links(\/quote)?(\?.*)?$/, async (r) => {
    const req = r.request(); const quote = req.url().includes("/links/quote");
    if (req.method() === "GET") { const res = await r.fetch(); const j = await res.json(); j.prices = { ...j.prices, ready: true }; j.links = [...made, ...(j.links ?? [])]; return r.fulfill({ response: res, json: j }); }
    const body = JSON.parse(req.postData() || "{}"); const url = body.urls?.[0] ?? "";
    const prices = { ready: true, currency: "INR", linkMinor: 100, clickMinor: 5, linkRate: 1, clickRate: 0.05 };
    if (quote) return r.fulfill({ json: { ...prices, links: [{ url, host: new globalThis.URL(url).host, inputs: [url], existing: null }], newCount: 1, addMinor: 100, allowed: true } });
    const link = { code: "xmas24", shortUrl: "https://qrfy.cc/xmas24", url, host: new globalThis.URL(url).host, title: body.title ?? "", status: "active", clicks: 0, missed: 0, postIds: [], accountIds: [], createdAt: new Date().toISOString(), createdByName: "Aisha Khan", chargedMinor: 100, syncedAt: null };
    made.unshift(link);
    return r.fulfill({ json: { links: [link], failed: [], created: 1, chargedMinor: 100, currency: "INR" } });
  });
}
module.exports = {
  ...base, signIn,
  slug: "social-reports", order: 16, category: "Results",
  title: "Client reports and tracked links",
  summary: "Send each client a branded PDF report, and make tracked links to see how many people click from your posts.",
  steps: ["Reports → pick a client and a period", "Preview, download, or email the PDF to the client", "Add your logo and colour under Branding", "Links → make a tracked link and put it in your posts"],
  ready: (p) => p.getByRole("heading", { name: "Make a report" }).waitFor(),
  scenes: [
    { say: "Client reports turn your analytics into a clean PDF you can send to a client, with your own name and logo on it.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Make a report" })); } },
    { say: "Pick the client, and the period, such as last month.", do: async (h) => { await h.select(h.page.getByLabel("Client"), { index: 3 }); await h.wait(400); await h.click(h.page.getByRole("button", { name: "Last month" })); await h.wait(500); } },
    { say: "Then preview it, download the PDF, or email it straight to the client.", do: async (h) => { await h.tour([h.page.getByRole("button", { name: "Preview" }), h.page.getByRole("button", { name: "Download PDF" }), h.page.getByRole("button", { name: "Email to client" })], 800); } },
    { say: "Under Branding, put your agency's name and logo on every report, and pick a colour.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Branding" })); await h.wait(300); await h.click(h.page.getByRole("button", { name: "Teal" })); await h.wait(500); } },
    { say: "To see how many people click through from your posts, use Links. Paste the page you want to send people to, give it a name, and press Make link.", do: async (h) => {
      await h.go("/dashboard/links");
      await h.type(h.page.getByPlaceholder("https://yourshop.com/diwali-sale"), "https://sunrisebakery.in/order", 35);
      await h.type(h.page.getByPlaceholder("Diwali sale"), "Christmas pre-orders", 40);
      await h.click(h.page.getByRole("button", { name: "Make link" })); await h.wait(1500);
    } },
    { say: "Use the short link in your posts. Every click is counted here, and in Analytics, so you know which posts bring people to your site.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Your tracked links" })); await h.scroll(250, 700); } },
  ],
};
