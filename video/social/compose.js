const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/compose"),
  slug: "social-compose", order: 4, category: "Create",
  title: "Write and schedule a post",
  summary: "Pick the accounts, write once, add an image and hashtags, check the preview, and schedule it for a good time.",
  steps: ["Click a portfolio, or tick accounts one by one", "Write your text; use Saved captions and Hashtag groups", "Add images from your computer or the media library", "Choose Post now, or Schedule and pick a time (★ marks your best times)"],
  ready: (p) => p.getByRole("heading", { name: "Compose" }).waitFor(),
  scenes: [
    { say: "Here's how to write a post and schedule it. Open Compose from the menu, or press New post on any page.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Compose" })); } },
    { say: "First, choose where it goes. Click a portfolio to pick all of that client's accounts at once. Here we'll pick Bloom Studio, which posts to LinkedIn, X and Bluesky.", do: async (h) => { await h.click(h.page.getByRole("button", { name: /^Bloom Studio \(3\)/ })); await h.wait(500); } },
    { say: "You can also tick accounts one by one, filter by network, or search for a page by name.", do: async (h) => { await h.tour([h.page.getByRole("button", { name: /^LinkedIn \(1\)/ }), h.page.getByPlaceholder("Search Pages and accounts")], 800); } },
    { say: "Now write your post. The count under the box tells you how many characters you have left on each network.", do: async (h) => {
      await h.type(h.page.getByPlaceholder("What do you want to say?"), "We just finished a brand refresh for a neighbourhood café. New colours, new menu boards, same great coffee. Swipe to see the before and after.", 22);
    } },
    { say: "Saved captions and hashtag groups save you typing. Open Hashtag groups and pick one, and it's added to the end of your post.", do: async (h) => {
      await h.click(h.page.getByRole("button", { name: /Hashtag groups/ })); await h.wait(700);
      await h.click(h.page.locator(".snip-item").first()); await h.wait(500);
    } },
    { say: "Add an image from your computer, or from your media library, where your team's images are kept.", do: async (h) => {
      await h.click(h.page.getByRole("button", { name: "From library" }).last()); await h.wait(900);
      await h.click(h.page.getByRole("dialog").getByRole("button", { name: /Brand launch/ }).first()); await h.wait(1200);
    } },
    { say: "On the right, the preview shows how the post will look. Check it before you send.", do: async (h) => { await h.hover(h.page.locator("aside[aria-label=Preview]")); } },
    { say: "Last, choose when. Post now sends it straight away. Schedule lets you pick a date and time. The starred times below are when your followers are most active, so just click one.", do: async (h) => {
      await h.scroll(700, 900);
      await h.click(h.page.getByRole("group", { name: "When" }).getByRole("button", { name: "Schedule" }));
      await h.wait(400); await h.click(h.page.getByRole("group", { name: "Best times to post" }).getByRole("button").first());
    } },
    { say: "Press Schedule. Your post is now on the calendar and in the queue, and it goes out on its own at that time. If anything goes wrong, you'll get an alert.", do: async (h) => {
      await h.click(h.page.getByRole("button", { name: /^Schedule for 3 accounts/ })); await h.wait(1800);
    } },
  ],
};
