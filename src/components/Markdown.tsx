// Renders a blog article's Markdown (the small subset the API allows: ## and ### headings,
// paragraphs, - and 1. lists, > quotes, **bold**, *italic* and [links](/path)) as React elements.
// No HTML is ever passed through, so nothing in an article can inject markup.
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

/** Heading id from its text, for the table of contents. */
export const headingId = (t: string) => t.toLowerCase().replace(/[*_[\]()]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[1] !== undefined) {
      const href = m[2];
      out.push(href.startsWith("/") ? <Link key={k} className="link" href={href}>{inline(m[1], i)}</Link> : <a key={k} className="link" href={href} rel="nofollow noopener">{inline(m[1], i)}</a>);
    } else if (m[3] !== undefined) out.push(<strong key={k}>{inline(m[3], i)}</strong>);
    else out.push(<em key={k}>{inline(m[4] ?? m[5], i)}</em>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export type Heading = { level: 2 | 3; text: string; id: string };

/** The ## and ### headings, in order. */
export function headingsOf(md: string): Heading[] {
  return md.split("\n").map((l) => /^(#{2,3})\s+(.+)$/.exec(l.trim())).filter(Boolean).map((m) => ({ level: m![1].length as 2 | 3, text: m![2].replace(/[*_]/g, ""), id: headingId(m![2]) }));
}

export function Markdown({ source }: { source: string }) {
  const blocks: ReactNode[] = [];
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  let i = 0, n = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      const Tag = h[1].length === 2 ? "h2" : "h3";
      blocks.push(<Tag key={n++} id={headingId(h[2])}>{inline(h[2])}</Tag>);
      i++; continue;
    }
    if (/^[-*]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
      const ordered = /^\d/.test(line);
      const items: string[] = [];
      while (i < lines.length && (ordered ? /^\d+[.)]\s+/ : /^[-*]\s+/).test(lines[i].trim())) { items.push(lines[i].trim().replace(/^([-*]|\d+[.)])\s+/, "")); i++; }
      const L = ordered ? "ol" : "ul";
      blocks.push(<L key={n++}>{items.map((t, j) => <li key={j}>{inline(t, j)}</li>)}</L>);
      continue;
    }
    if (line.startsWith(">")) {
      const q: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { q.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      blocks.push(<blockquote key={n++}>{q.filter(Boolean).map((t, j) => <p key={j}>{inline(t, j)}</p>)}</blockquote>);
      continue;
    }
    const p: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,3}\s|[-*]\s|\d+[.)]\s|>)/.test(lines[i].trim())) { p.push(lines[i].trim()); i++; }
    blocks.push(<p key={n++}>{p.map((t, j) => <Fragment key={j}>{j > 0 && " "}{inline(t, j)}</Fragment>)}</p>);
  }
  return <div className="prose">{blocks}</div>;
}
