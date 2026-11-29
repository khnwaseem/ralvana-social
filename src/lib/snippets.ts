"use client";
// Saved captions and hashtag groups (ralvana-backend /social/:id/snippets). Free. Everyone in the
// workspace sees them; owners, admins and editors save, change and use them. One kept for a
// portfolio is offered only while that client is picked (in the sidebar, or one of its accounts in
// the post).
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Portfolio } from "./portfolios";

export type SnippetKind = "caption" | "hashtags";
export type Snippet = {
  id: string; kind: SnippetKind; name: string; text: string; tags?: string[];
  portfolioId: string | null; uses: number; lastUsedAt: string | null;
  createdAt: string; createdByName: string; updatedAt: string;
};
export const SNIPPET_NAME_MAX = 60;
export const SNIPPET_TEXT_MAX = 2200;
export const MAX_TAGS = 30;
export const KIND_LABEL: Record<SnippetKind, string> = { caption: "Saved caption", hashtags: "Hashtag group" };

/** Snippets change in one place (the Library or a picker): every open list reloads. */
const EVENT = "snippets-changed";
const changed = () => window.dispatchEvent(new Event(EVENT));

export function useSnippets(workspaceId?: string) {
  const [snippets, setSnippets] = useState<Snippet[] | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    try { setSnippets((await api<{ snippets: Snippet[] }>(`/social/${workspaceId}/snippets`)).snippets); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId]);
  useEffect(() => {
    reload();
    window.addEventListener(EVENT, reload);
    return () => window.removeEventListener(EVENT, reload);
  }, [reload]);

  const base = `/social/${workspaceId}/snippets`;
  const create = useCallback(async (body: { kind: SnippetKind; name: string; text: string; portfolioId?: string | null }) => {
    const s = (await api<{ snippet: Snippet }>(base, { body })).snippet;
    changed();
    return s;
  }, [base]);
  const update = useCallback(async (id: string, body: { name?: string; text?: string; portfolioId?: string | null }) => {
    const s = (await api<{ snippet: Snippet }>(`${base}/${encodeURIComponent(id)}`, { method: "PATCH", body })).snippet;
    changed();
    return s;
  }, [base]);
  const remove = useCallback(async (id: string) => {
    await api(`${base}/${encodeURIComponent(id)}`, { method: "DELETE" });
    changed();
  }, [base]);
  /** Counts a use (favourites come first next time). Never blocks the insert. */
  const markUsed = useCallback((id: string) => { api(`${base}/${encodeURIComponent(id)}/use`, { body: {} }).catch(() => {}); }, [base]);
  return { snippets, error, reload, create, update, remove, markUsed };
}

/** Hashtags in a text, as written ("#Bakery"), without repeats. */
export function hashtagsIn(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of text.matchAll(/#([\p{L}\p{N}_]+)/gu)) {
    const k = m[1].toLowerCase();
    if (!seen.has(k)) { seen.add(k); out.push(`#${m[1]}`); }
  }
  return out;
}

/** Same tidy-up the API does, so the form shows what will be saved. */
export function tidyTags(raw: string): string[] {
  const parts = raw.includes(",") || raw.includes("\n")
    ? raw.split(/[,\n]+/).flatMap((p) => (p.includes("#") ? p.split("#") : [p]))
    : raw.split(/[\s#]+/);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const w = p.replace(/[^\p{L}\p{N}_]/gu, "");
    if (!w || seen.has(w.toLowerCase())) continue;
    seen.add(w.toLowerCase());
    out.push(`#${w}`);
  }
  return out;
}

/**
 * Puts a snippet into a post's text. A caption goes where the cursor is when it's inside the text,
 * else at the end on a new paragraph. Hashtags always go at the end, skipping any the post already has.
 * Returns the new text, where the cursor goes, and how many hashtags were already there.
 */
export function insertSnippet(text: string, s: Snippet, cursor?: { start: number; end: number } | null) {
  if (s.kind === "hashtags") {
    const have = new Set(hashtagsIn(text).map((t) => t.toLowerCase()));
    const add = (s.tags ?? s.text.split(/\s+/)).filter((t) => t && !have.has(t.toLowerCase()));
    if (!add.length) return { text, caret: text.length, skipped: (s.tags ?? []).length };
    const body = text.replace(/\s+$/, "");
    const next = `${body}${body ? "\n\n" : ""}${add.join(" ")}`;
    return { text: next, caret: next.length, skipped: (s.tags ?? []).length - add.length };
  }
  if (cursor && cursor.start < text.replace(/\s+$/, "").length && text.trim()) {
    const before = text.slice(0, cursor.start);
    const after = text.slice(cursor.end);
    const lead = before && !/\s$/.test(before) ? " " : "";
    const trail = after && !/^\s/.test(after) ? " " : "";
    return { text: `${before}${lead}${s.text}${trail}${after}`, caret: before.length + lead.length + s.text.length, skipped: 0 };
  }
  const body = text.replace(/\s+$/, "");
  const next = `${body}${body ? "\n\n" : ""}${s.text}`;
  return { text: next, caret: next.length, skipped: 0 };
}

/**
 * Which snippets fit this post: the whole workspace's, plus those kept for the sidebar's portfolio
 * or a portfolio holding one of the picked accounts. Client ones come first.
 */
export function snippetsFor(all: Snippet[], portfolios: Portfolio[] | null | undefined, opts: { selectedId?: string; accountIds?: string[] }) {
  const ids = new Set(opts.accountIds ?? []);
  const fit = new Set((portfolios ?? []).filter((p) => p.id === opts.selectedId || p.accountIds.some((a) => ids.has(a))).map((p) => p.id));
  const ok = all.filter((s) => !s.portfolioId || fit.has(s.portfolioId));
  return [...ok.filter((s) => s.portfolioId), ...ok.filter((s) => !s.portfolioId)];
}
