// Ralvana Social, Reviews and Listen share this dashboard, and each workspace switches them on or off
// (Settings → Products; backend services/apps.js). The menu shows only what belongs to the products
// that are on. Home, Portfolios, Usage & billing, Settings, Refer & earn, Alerts and the guide are
// shared by all of them.
import { api } from "./api";
import type { Workspace } from "./types";

export type AppKey = "social" | "reviews" | "listen";
export type AppInfo = { key: AppKey; label: string; short: string; live: boolean; line: string; on: boolean };

/** Where each product starts in the dashboard. */
export const APP_HOME: Record<AppKey, string> = { social: "/dashboard/calendar", reviews: "/dashboard/reviews", listen: "/dashboard/mentions" };

/** The products on in a workspace (an older one, from before products, has Social and Reviews). */
export const appsOf = (w: Workspace | null | undefined): string[] => (w?.apps?.length ? w.apps : ["social", "reviews"]);
export const appOn = (w: Workspace | null | undefined, key: AppKey) => appsOf(w).includes(key);

// Menu pages every product uses; everything else is Social's unless listed under another product.
const SHARED = ["/dashboard", "/dashboard/portfolios", "/dashboard/billing", "/dashboard/settings", "/dashboard/referrals", "/dashboard/guide", "/dashboard/alerts", "/dashboard/support"];
const OWNED: Record<string, AppKey> = { "/dashboard/reviews": "reviews", "/dashboard/mentions": "listen" };
/** The product a dashboard page belongs to, or null when every product uses it. */
export function appOfHref(href: string): AppKey | null {
  if (SHARED.includes(href)) return null;
  const hit = Object.keys(OWNED).find((h) => href === h || href.startsWith(h + "/"));
  return hit ? OWNED[hit] : "social";
}

export const listApps = (workspaceId: string) => api<{ apps: AppInfo[] }>(`/workspaces/${workspaceId}/apps`).then((r) => r.apps);
export const saveApps = (workspaceId: string, apps: string[]) => api<{ apps: AppInfo[]; released?: { requeued: number; failed: number } }>(`/workspaces/${workspaceId}/apps`, { method: "PUT", body: { apps } });
export const turnOnApp = (workspaceId: string, key: AppKey) => api<{ apps: AppInfo[]; released?: { requeued: number; failed: number } }>(`/workspaces/${workspaceId}/apps/${key}`, { body: {} });
