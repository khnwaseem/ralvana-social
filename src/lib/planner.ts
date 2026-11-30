// AI month planner: drafts the AI wrote for a month (see app/dashboard/planner). Drafts aren't posts:
// they never go out and cost nothing until someone schedules them (here, on the Calendar, or in
// Compose for posts that need a picture). The API is in ralvana-backend services/planner.js.
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { saveDraft, composeUrl } from "./calendar";
import type { Network, Post } from "./social";

export type PlanDraft = {
  id: string; planId: string; month: string; scheduledAt: string; title: string; format: string; imageIdea: string; pillar: string;
  /** The main text, and a different one for some networks (where it differs). */
  text: string; texts: Partial<Record<Network, string>>;
  accounts: { id: string; network: Network; name: string; active: boolean }[];
  /** Networks that need a picture or video, so the draft is finished in Compose. */
  needsMedia: Network[];
  lengths: Partial<Record<Network, { length: number; limit: number }>>;
  updatedAt: string; updatedByName: string; versions: number;
};
export type Brief = { about: string; audience: string; goals: string; notes: string; tone: string; language: string; hashtags: boolean; emojis: boolean };
export type PlannerState = {
  months: string[]; maxPerWeek: number; counts: Record<string, number>;
  last: { brief: Brief; accountIds: string[]; perWeek: number; month: string; createdAt: string; createdByName: string } | null;
};
export type ScheduleResult = { results: { id: string; ok: boolean; error?: string; code?: string; post?: { id: string; status: string; scheduledAt: string } }[]; scheduled: number; failed: number };

export const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata"; } catch { return "Asia/Kolkata"; } };
/** "December 2026" from "2026-12". */
export const monthLabel = (m: string) => { const [y, mo] = m.split("-").map(Number); return new Date(y, mo - 1, 1).toLocaleString(undefined, { month: "long", year: "numeric" }); };
/** The text a draft has for one network. */
export const draftText = (d: Pick<PlanDraft, "text" | "texts">, n: Network) => d.texts[n] ?? d.text;
export const draftNetworks = (d: PlanDraft) => [...new Set(d.accounts.map((a) => a.network))];

/** Drafts between two moments (the Calendar) or in a month (the Planner). */
export function useDrafts(workspaceId?: string, q?: { from?: string; to?: string; month?: string; portfolioId?: string }) {
  const [drafts, setDrafts] = useState<PlanDraft[] | null>(null);
  const [error, setError] = useState("");
  const from = q?.from, to = q?.to, month = q?.month, portfolioId = q?.portfolioId;
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    const p = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}), ...(month ? { month } : {}), ...(portfolioId ? { portfolioId } : {}) });
    try { setDrafts((await api<{ drafts: PlanDraft[] }>(`/social/${workspaceId}/plans/drafts?${p}`)).drafts); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId, from, to, month, portfolioId]);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    window.addEventListener(DRAFTS_CHANGED, reload);
    return () => window.removeEventListener(DRAFTS_CHANGED, reload);
  }, [reload]);
  return { drafts, error, reload, setDrafts };
}
/** Any page showing drafts reloads them after a change elsewhere. */
export const DRAFTS_CHANGED = "plan-drafts-changed";
export const draftsChanged = () => window.dispatchEvent(new Event(DRAFTS_CHANGED));

export const patchDraft = (ws: string, id: string, body: Partial<Pick<PlanDraft, "title" | "text" | "texts" | "scheduledAt">> & { accountIds?: string[] }) =>
  api<{ draft: PlanDraft }>(`/social/${ws}/plans/drafts/${id}`, { method: "PATCH", body }).then((r) => r.draft);
export const scheduleDrafts = (ws: string, ids: string[], approveNow = false) => api<ScheduleResult>(`/social/${ws}/plans/schedule`, { body: { ids, ...(approveNow ? { approveNow } : {}) } });
export const discardDrafts = (ws: string, body: { ids: string[] } | { month: string }) => api<{ discarded: number }>(`/social/${ws}/plans/discard`, { body });

/** Finishes a draft in Compose (to add a picture or a network's options); Compose removes the draft once it's posted. */
export function openInCompose(d: PlanDraft) {
  saveDraft({ text: d.text, accountIds: d.accounts.filter((a) => a.active).map((a) => a.id), at: d.scheduledAt, plan: { id: d.id, texts: d.texts, title: d.title, imageIdea: d.imageIdea } });
  window.location.assign(composeUrl(undefined, undefined, true));
}

/**
 * A draft dressed as a post, so the Calendar lays it out with the posts (status "draft"). Its id is
 * "draft:<id>", so it never clashes with a post.
 */
export const asPost = (d: PlanDraft): Post => ({
  id: `draft:${d.id}`, text: d.title || d.text, texts: d.texts, mediaIds: [], mediaUrls: [], scheduledAt: d.scheduledAt, status: "draft",
  targets: d.accounts.map((a) => ({ accountId: a.id, network: a.network, name: a.name, status: "draft", url: "", error: "", publishedAt: null })),
  createdAt: d.updatedAt, createdByName: "AI month planner",
});
export const isDraftId = (id: string) => id.startsWith("draft:");
export const draftIdOf = (id: string) => id.slice(6);
