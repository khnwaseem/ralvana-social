const { site } = require("./_site");
module.exports = {
  ...site("/dashboard/brand"),
  slug: "social-brand-templates", order: 7, category: "Create",
  title: "Brand kit and post templates",
  summary: "Save each brand's logo, colours, links and words once, then use post templates that fill them in for you.",
  steps: ["Brand kit: name, links, logos, colours, fonts and words, for the workspace or each client", "Post templates use blanks like {brand}, {cta} and {hashtags}", "Add your own blanks, like {Item}, to fill in each time", "In Compose, press Start from a template"],
  ready: (p) => p.getByRole("heading", { name: "Name and links" }).waitFor(),
  scenes: [
    { say: "The brand kit keeps everything about a brand in one place: its name and website, logos, colours, fonts, and the words you always use.", do: async (h) => { await h.tour([h.page.getByRole("heading", { name: "Name and links" }), h.page.getByRole("heading", { name: "Logos" }), h.page.getByRole("heading", { name: "Colours" })], 800); } },
    { say: "Each client can have their own kit. Pick the client at the top. Sunrise Bakery has its own logo, colours, and call to action.", do: async (h) => { await h.click(h.page.getByRole("tab", { name: /^Sunrise Bakery/ })); await h.wait(1200); await h.scroll(500, 1200); } },
    { say: "Under Words, the call to action, sign-off and default hashtags fill the blanks in your templates. Notes for the team is a good place for the brand's tone of voice.", do: async (h) => { await h.hover(h.page.getByRole("heading", { name: "Words" })); await h.wait(300); await h.hover(h.page.getByText("Notes for the team").first()); } },
    { say: "Now, post templates. A template is a post with blanks. Blanks like brand, call to action and hashtags fill in from the brand kit. Your own blanks, like Item, you fill in each time.", do: async (h) => { await h.go("/dashboard/templates"); await h.hover(h.page.getByRole("heading", { name: "New on the menu" })); await h.wait(500); await h.hover(h.page.getByRole("heading", { name: "Weekend offer" })); } },
    { say: "Press New template, give it a name, and write the text. Click a chip to add a blank from the brand kit.", do: async (h) => {
      await h.click(h.page.getByRole("button", { name: "New template" })); await h.wait(500);
      await h.type(h.page.getByPlaceholder("e.g. New product"), "Customer review", 45); await h.wait(400);
      await h.hover(h.page.getByRole("group", { name: "Add from the brand kit" })); await h.wait(1200);
      await h.click(h.page.getByRole("button", { name: "Cancel" }).first());
    } },
    { say: "To use one, press Use in a post. Compose opens with the template filled in, and asks only for the blanks that are left.", do: async (h) => { await h.click(h.page.getByRole("region", { name: "New on the menu" }).getByRole("button", { name: "Use in a post" })); await h.wait(2500); } },
  ],
};
