// The bell: in-app alerts for the signed-in person (newest 50, kept 90 days), and which alerts
// they want by email or in the app.
"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Network } from "@/lib/social";

export type AlertItem = { account: string; network: Network; reason?: string; fix?: string; url?: string };
export type Alert = {
  id: string; topic: string; kind: string; workspaceId: string; title: string; body: string; items: AlertItem[];
  link: string; postId: string; createdAt: string; read: boolean;
};
export type Topic = { key: string; label: string; hint: string };
export type Prefs = Record<string, { email: boolean; inApp: boolean }>;

const listeners = new Set<() => void>();
/** Tell every bell on the page to look again (after marking read, or a retry). */
export const refreshAlerts = () => listeners.forEach((f) => f());

/** The bell's entries for this workspace, re-checked every minute and when the tab comes back. */
export function useAlerts(workspaceId?: string) {
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const r = await api<{ notifications: Alert[]; unread: number }>(`/notifications${workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : ""}`);
      setAlerts(r.notifications); setUnread(r.unread); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [workspaceId]);
  useEffect(() => {
    load();
    listeners.add(load);
    const t = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, 60_000);
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { listeners.delete(load); window.clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [load]);
  return { alerts, unread, error, reload: load };
}

export async function markRead(ids?: string[], workspaceId?: string) {
  await api(`/notifications/read${workspaceId ? `?workspaceId=${encodeURIComponent(workspaceId)}` : ""}`, { body: ids ? { ids } : { all: true } });
  refreshAlerts();
}

export const retryPost = (workspaceId: string, postId: string) => api<{ post: { status: string } }>(`/social/${workspaceId}/posts/${postId}/retry`, { body: {} });

export const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};
