const { site } = require("./_site");
// A day's cell in the month view, d days from today (its label is in the browser's own date format).
const cell = async (h, d) => { const label = await h.page.evaluate((o) => { const t = new Date(); t.setDate(t.getDate() + o); return t.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }); }, d); return h.page.locator(`[role=gridcell][aria-label^="${label}:"]`); };
const chip = (h, text) => h.page.locator(".cal .chip", { hasText: text }).first();
module.exports = {
  ...site("/dashboard/calendar"),
  slug: "social-calendar", order: 9, category: "Plan",
  title: "Plan your month on the calendar",
  summary: "See every post by month, week or day, drag a post to a new day, add a post straight on a date, and get ideas from special days.",
  steps: ["Switch between Month, Week and Day", "Click a post to see it, edit it or change its time", "Drag a scheduled post to another day", "Click + on a day for a quick post", "Turn on Special days for holidays and post ideas"],
  ready: (p) => p.locator(".cal .chip").first().waitFor(),
  scenes: [
    { say: "The calendar shows everything you've posted and everything that's coming up. Each colour tells you a post's status: published, scheduled, waiting for approval, or failed.", do: async (h) => { await h.tour([chip(h, "Five design tips"), chip(h, "cardamom buns"), chip(h, "Holiday hours"), chip(h, "Weekend special")], 800); } },
    { say: "Click any post to open it. You can see where it's going, edit the text, or change the time.", do: async (h) => { await h.click(chip(h, "cardamom buns")); await h.wait(2200); await h.page.keyboard.press("Escape"); await h.wait(300); } },
    { say: "Plans change? Just drag a scheduled post to another day. It keeps the same time, and you can undo it if you change your mind.", do: async (h) => { await h.drag(chip(h, "cardamom buns"), await cell(h, 4)); await h.wait(800); } },
    { say: "To add a post on a certain day, hover over the day and click the plus. Write the post, pick the accounts, and schedule it, without leaving the calendar.", do: async (h) => {
      const c = await cell(h, 5); await h.hover(c); await h.click(c.getByRole("button", { name: /^New post on/ })); await h.wait(600);
      await h.type(h.page.getByPlaceholder("What do you want to share?"), "Weekend brunch is back! Fresh pastries from 9 AM.", 30); await h.wait(600);
      await h.click(h.page.getByRole("dialog").getByRole("button", { name: /^Close/ }));
    } },
    { say: "Special days shows holidays, festivals and awareness days. Click one for ideas of what to post. You choose which countries and kinds of day you want to see.", do: async (h) => {
      await h.click(h.page.locator(".sd-chip").first()); await h.wait(2500); await h.page.keyboard.press("Escape"); await h.wait(300);
      await h.hover(h.page.getByRole("button", { name: "Choose countries and kinds of day" }));
    } },
    { say: "Switch to Week to see each day by the hour, or Day for one busy day. Use the arrows to move between weeks or months, and Today to come back.", do: async (h) => {
      const v = h.page.getByRole("group", { name: "View" });
      await h.click(v.getByRole("button", { name: "Week" })); await h.wait(1500);
      await h.click(h.page.getByRole("button", { name: "Next week" })); await h.wait(900);
      await h.click(h.page.getByRole("button", { name: "Today", exact: true }).first()); await h.wait(700);
      await h.click(v.getByRole("button", { name: "Month" })); await h.wait(500);
    } },
  ],
};
