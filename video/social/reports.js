const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/reports"),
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
