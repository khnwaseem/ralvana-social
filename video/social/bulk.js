const { site } = require("./_site");
const fs = require("node:fs");
const path = require("node:path");
// The CSV a person would fill in: three posts over the coming days, one with an image.
function csv() {
  const d = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
  const rows = [
    ["date", "time", "accounts", "text", "image"],
    [d(3), "09:00", "facebook:Sunrise Bakery;instagram:@sunrisebakery", "Plum cake season is here. Order yours for Christmas!", "croissant.jpg"],
    [d(4), "18:30", "instagram:@coastfitness;tiktok:@coastfit", "New evening class: HIIT on the beach, Thursdays at 6:30.", "bootcamp.jpg"],
    [d(5), "11:00", "linkedin:Bloom Studio;bluesky:@bloomstudio.bsky.social", "We're hiring a junior designer. Know someone great? Send them our way.", ""],
    [d(6), "10:00", "facebook:Sunrise Bakery", "Open on Sunday from 8 AM to 2 PM.", ""],
  ];
  const f = "/tmp/social-posts.csv";
  fs.writeFileSync(f, rows.map((r) => r.map((c) => (/[",;]/.test(c) ? `"${c}"` : c)).join(",")).join("\n"));
  return f;
}
module.exports = {
  ...site("/dashboard/compose/bulk"),
  slug: "social-bulk", order: 5, category: "Create",
  title: "Schedule many posts from a spreadsheet",
  summary: "Plan a month of posts in Excel or Google Sheets, upload the CSV with its images, check every row and its cost, then schedule them all at once.",
  steps: ["Download the template (it lists your own accounts)", "One row per post: date, time, accounts, text, image", "Choose the CSV, and the images it names", "Check the rows and the cost, then press Schedule"],
  ready: (p) => p.getByRole("heading", { name: "1. Get the template" }).waitFor(),
  scenes: [
    { say: "Bulk upload lets you schedule up to hundreds of posts at once, from a spreadsheet.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Bulk upload" })); } },
    { say: "Start by downloading the template. Open it in Excel or Google Sheets. Each row is one post: the date, the time, the accounts, the text, and an image if you want one.", do: async (h) => { await h.hover(h.page.getByRole("button", { name: "Download the template (CSV)" })); await h.wait(400); await h.click(h.page.getByText("How to write each of your accounts")); await h.wait(1200); } },
    { say: "This list shows exactly how to write each of your accounts. Separate several accounts with a semicolon.", do: async (h) => { await h.glide(700, 600, 1200); } },
    { say: "Save the sheet as a CSV, and choose it here. If your rows name images, choose those images too.", do: async (h) => {
      const f = h.page.getByLabel("CSV file"); await h.hover(f); await f.setInputFiles(csv()); await h.wait(800);
      const img = h.page.getByLabel(/Images named in the file/); await h.hover(img);
      await img.setInputFiles(["croissant.jpg", "bootcamp.jpg"].map((x) => path.join(__dirname, "../images", x))); await h.wait(1500);
    } },
    { say: "Ralvana checks every row before anything is scheduled. You see when each post goes out, where it goes, and what it costs. Any row with a problem is marked, with what to fix.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "3. Check and schedule" })); await h.wait(300); await h.scroll(400, 1200); } },
    { say: "When it all looks right, press Schedule. Every post goes on your calendar. And if you change your mind, you can cancel the whole upload with one button.", do: async (h) => { await h.click(h.page.getByRole("button", { name: /^Schedule/ }).last()); await h.wait(2000); } },
  ],
};
