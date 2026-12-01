// Cleans a WordPress post's HTML before it goes on the page (dangerouslySetInnerHTML). The blog is a
// separate system (blog.ralvana.com, its own hosting, logins and plugins): if it were ever broken
// into, a <script> or onerror= in a post would otherwise run on this site, where the visitor's
// Ralvana sign-in works. Only ordinary article markup is kept (same rules as eSkillsfy's sites).
import sanitizeHtml from "sanitize-html";
import { SITE_URL } from "./site";

const VIDEO_HOSTS = ["www.youtube.com", "youtube.com", "www.youtube-nocookie.com", "player.vimeo.com"];
const COLOR = [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s,.%]+\)$/i, /^[a-z]+$/i];
const SELF = new RegExp(`^(https?:)?//(social\\.ralvana\\.com|${SITE_URL.replace(/^https?:\/\//, "").replace(/[.:]/g, "\\$&")})(?=/|$)`, "i");

export function cleanWpHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "figure", "figcaption", "picture", "source", "video", "iframe", "h2", "del", "ins", "mark", "details", "summary"],
    allowedAttributes: {
      "*": ["id", "class", "title", "lang", "dir"],
      a: ["href", "name", "target", "rel"],
      img: ["src", "srcset", "sizes", "alt", "width", "height", "loading", "decoding"],
      source: ["src", "srcset", "type", "media", "sizes"],
      video: ["src", "poster", "controls", "width", "height", "preload", "muted", "loop", "playsinline"],
      iframe: ["src", "width", "height", "allow", "allowfullscreen", "loading", "referrerpolicy", "frameborder"],
      td: ["colspan", "rowspan"], th: ["colspan", "rowspan", "scope"], ol: ["start", "reversed", "type"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedIframeHostnames: VIDEO_HOSTS,
    allowedStyles: { "*": { "text-align": [/^(left|right|center|justify)$/], color: COLOR, "background-color": COLOR } },
    transformTags: {
      // An H1 in the text would be a second one on the page.
      h1: "h2",
      // Links to this site become relative; links that leave it can't reach back into the page.
      a: (tag, attribs) => {
        const href = (attribs.href ?? "").replace(SELF, "") || (SELF.test(attribs.href ?? "") ? "/" : attribs.href ?? "");
        const out = href.startsWith("/") ? { href } : { ...attribs, href, rel: "noopener nofollow", ...(attribs.target === "_blank" ? { target: "_blank" } : {}) };
        return { tagName: tag, attribs: { ...out, ...(attribs.name ? { name: attribs.name } : {}) } };
      },
    },
  });
}
