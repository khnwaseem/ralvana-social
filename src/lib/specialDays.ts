// Holidays, festivals and special days on the Calendar (free). The workspace picks the countries and
// kinds of day it wants (shared by the team); each person can show or hide them on the Calendar.
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

export type Category = "holiday" | "festival" | "awareness" | "shopping" | "fun";
export type SpecialDay = {
  id: string; date: string; name: string; category: Category; countries: string[];
  blurb: string; ideas: string[]; tags: string; approx: boolean;
};
export type DayPrefs = { countries: string[]; categories: Category[]; chosen: boolean };
export type SpecialDaysView = { days: SpecialDay[]; prefs: DayPrefs; countries: Record<string, string>; categories: Record<Category, string> };

export const CATEGORY_ICON: Record<Category, string> = { holiday: "🏛", festival: "✨", awareness: "🎗", shopping: "🛍", fun: "🎈" };
export const CATEGORY_SHORT: Record<Category, string> = { holiday: "Public holiday", festival: "Festival", awareness: "Awareness day", shopping: "Shopping day", fun: "Fun day" };

/** A country's flag from its ISO code (🌍 for worldwide). */
export const flag = (code: string) => (code === "*" ? "🌍" : String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)));

const SHOW_KEY = "ralvana_cal_days";
export function useShowDays() {
  const [show, setShow] = useState(true);
  useEffect(() => { try { if (localStorage.getItem(SHOW_KEY) === "0") setShow(false); } catch { /* ignore */ } }, []);
  const toggle = () => setShow((v) => { try { localStorage.setItem(SHOW_KEY, v ? "0" : "1"); } catch { /* ignore */ } return !v; });
  return [show, toggle] as const;
}

const memo = new Map<string, Promise<SpecialDaysView>>();
export const forgetDays = () => memo.clear();

/** Days from `from` to `to` (YYYY-MM-DD) for the workspace's countries and kinds of day. */
export function useSpecialDays(workspaceId: string | undefined, from: string, to: string, on = true) {
  const [data, setData] = useState<SpecialDaysView | null>(null);
  const [error, setError] = useState("");
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!workspaceId || !on) return;
    const key = `${workspaceId}|${from}|${to}`;
    if (!memo.has(key)) {
      const p = api<SpecialDaysView>(`/social/${workspaceId}/special-days?${new URLSearchParams({ from, to })}`);
      memo.set(key, p); p.catch(() => memo.delete(key));
    }
    let live = true;
    memo.get(key)!.then((d) => { if (live) { setData(d); setError(""); } }).catch((e) => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [workspaceId, from, to, on, nonce]);
  const reload = useCallback(() => { memo.clear(); setNonce((n) => n + 1); }, []);
  return { data, error, reload };
}

export async function saveDayPrefs(workspaceId: string, prefs: { countries: string[]; categories: Category[] }) {
  const r = await api<{ prefs: DayPrefs }>(`/social/${workspaceId}/special-days/prefs`, { method: "PUT", body: prefs });
  memo.clear();
  return r.prefs;
}

/** The text to start a post with from an idea: the idea is a brief, so it goes in with the day's hashtags. */
export const ideaDraft = (day: SpecialDay, idea: string) => `${idea}\n\n${day.tags}`;
/** What to ask the AI for, for a day and one of its ideas. */
export const aiBriefFor = (day: SpecialDay, idea?: string) =>
  `A post for ${day.name} (${new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}). ${day.blurb}${idea ? ` Idea: ${idea}` : ""} Use hashtags like ${day.tags}.`.replace(/\s+/g, " ").trim();
