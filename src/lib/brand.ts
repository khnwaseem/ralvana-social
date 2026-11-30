"use client";
// Brand kits and post templates (ralvana-backend routes/brand.js). Free.
// A brand kit is the workspace's (and optionally each portfolio's) name, logos, colours, fonts,
// default hashtags, call to action, sign-off and links. A portfolio's kit uses the workspace's for
// anything it leaves empty. Logos are media library images.
// A post template is text with placeholders ({brand}, {cta}, {hashtags}… from the kit) and blanks
// ({text}, {Product}…) filled in when it's used, plus the accounts and image it usually has.
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Portfolio } from "./portfolios";

export type KitLogo = { id: string; label: string; url: string; width: number; height: number };
export type KitColor = { hex: string; name: string };
export type KitLink = { label: string; url: string };
export type Kit = {
  portfolioId: string | null; name: string; logos: KitLogo[]; colors: KitColor[]; fonts: { heading: string; body: string };
  hashtags: string; cta: string; signature: string; website: string; links: KitLink[]; notes: string;
  updatedAt: string | null; updatedByName: string; inherited?: string[];
};
export type Kits = { workspace: Kit; portfolios: Record<string, { own: Kit; effective: Kit }> };
export type KitBody = Partial<Omit<Kit, "logos" | "portfolioId" | "updatedAt" | "updatedByName" | "inherited">> & { logos?: { id: string; label: string }[] };
export type Placeholder = { key: string; label: string };
export type Blank = { key: string; label: string };
export type Template = {
  id: string; name: string; portfolioId: string | null; text: string; accountIds: string[];
  imageId: string | null; image: { id: string; name: string; url: string; width: number; height: number } | null;
  useLogo: boolean; needsImage: boolean; blanks: Blank[]; placeholders: string[];
  uses: number; lastUsedAt: string | null; createdAt: string; createdByName: string; updatedAt: string;
};
export type TemplateBody = { name?: string; text?: string; portfolioId?: string | null; accountIds?: string[]; imageId?: string | null; useLogo?: boolean; needsImage?: boolean };
export type Rendered = { text: string; missing: string[]; accountIds: string[]; imageId: string | null; needsImage: boolean; portfolioId: string | null; logoMissing: boolean };

export const KIT_PLACEHOLDERS: Placeholder[] = [
  { key: "brand", label: "Brand name" }, { key: "website", label: "Website" }, { key: "link", label: "First link" },
  { key: "cta", label: "Call to action" }, { key: "signature", label: "Sign-off" }, { key: "hashtags", label: "Default hashtags" },
];
export const KIT_LIMITS = { name: 80, logos: 6, colors: 12, links: 6, cta: 300, signature: 500, notes: 1000, templateName: 60, templateText: 5000 };

/** Kits and templates change in one place: every open list reloads. */
const KITS = "brand-kits-changed", TPLS = "templates-changed";
const fire = (e: string) => window.dispatchEvent(new Event(e));

export function useBrandKits(workspaceId?: string) {
  const [kits, setKits] = useState<Kits | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    try { setKits((await api<{ kits: Kits }>(`/social/${workspaceId}/brand`)).kits); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId]);
  useEffect(() => {
    reload();
    window.addEventListener(KITS, reload);
    return () => window.removeEventListener(KITS, reload);
  }, [reload]);
  const save = useCallback(async (portfolioId: string | null, body: KitBody) => {
    const k = (await api<{ kit: Kit }>(`/social/${workspaceId}/brand${portfolioId ? `?portfolioId=${encodeURIComponent(portfolioId)}` : ""}`, { method: "PUT", body })).kit;
    fire(KITS);
    return k;
  }, [workspaceId]);
  const reset = useCallback(async (portfolioId: string) => {
    await api(`/social/${workspaceId}/brand/${encodeURIComponent(portfolioId)}`, { method: "DELETE" });
    fire(KITS);
  }, [workspaceId]);
  return { kits, error, reload, save, reset };
}

export function useTemplates(workspaceId?: string) {
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [limits, setLimits] = useState<{ max: number; used: number } | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!workspaceId) return;
    try {
      const r = await api<{ templates: Template[]; limits: { max: number; used: number } }>(`/social/${workspaceId}/templates`);
      setTemplates(r.templates); setLimits(r.limits); setError("");
    } catch (e) { setError((e as Error).message); }
  }, [workspaceId]);
  useEffect(() => {
    reload();
    window.addEventListener(TPLS, reload);
    return () => window.removeEventListener(TPLS, reload);
  }, [reload]);
  const base = `/social/${workspaceId}/templates`;
  const create = useCallback(async (body: TemplateBody) => { const t = (await api<{ template: Template }>(base, { body })).template; fire(TPLS); return t; }, [base]);
  const update = useCallback(async (id: string, body: TemplateBody) => { const t = (await api<{ template: Template }>(`${base}/${encodeURIComponent(id)}`, { method: "PATCH", body })).template; fire(TPLS); return t; }, [base]);
  const remove = useCallback(async (id: string) => { await api(`${base}/${encodeURIComponent(id)}`, { method: "DELETE" }); fire(TPLS); }, [base]);
  const duplicate = useCallback(async (id: string) => { const t = (await api<{ template: Template }>(`${base}/${encodeURIComponent(id)}/duplicate`, { body: {} })).template; fire(TPLS); return t; }, [base]);
  /** The post a template makes (counts a use). */
  const render = useCallback(async (id: string, body: { portfolioId?: string | null; accountIds?: string[]; values?: Record<string, string> }) => {
    const r = await api<Rendered>(`${base}/${encodeURIComponent(id)}/use`, { body });
    fire(TPLS);
    return r;
  }, [base]);
  return { templates, limits, error, reload, create, update, remove, duplicate, render };
}

/** What a template's text looks like with this kit (nothing saved). */
export const previewTemplate = (workspaceId: string, body: { text: string; portfolioId?: string | null; values?: Record<string, string> }) =>
  api<{ text: string; missing: string[] }>(`/social/${workspaceId}/templates/preview`, { body });

/** Blanks in a template text, like the API works them out (for the editor, before saving). */
export function blanksIn(text: string): Blank[] {
  const kit = new Set(KIT_PLACEHOLDERS.map((p) => p.key));
  const seen = new Set<string>();
  const out: Blank[] = [];
  for (const m of text.matchAll(/\{([^{}\n]{1,40})\}/g)) {
    const label = m[1].trim(), key = label.toLowerCase().replace(/\s+/g, " ");
    if (!key || kit.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push({ key, label: key === "text" ? "Main text" : label });
  }
  return out.sort((a, b) => (a.key === "text" ? -1 : b.key === "text" ? 1 : 0));
}

/**
 * Templates that fit this post: the workspace's, plus those for the sidebar's portfolio or a
 * portfolio holding one of the picked accounts. Client ones first.
 */
export function templatesFor(all: Template[], portfolios: Portfolio[] | null | undefined, opts: { selectedId?: string; accountIds?: string[] }) {
  const ids = new Set(opts.accountIds ?? []);
  const fit = new Set((portfolios ?? []).filter((p) => p.id === opts.selectedId || p.accountIds.some((a) => ids.has(a))).map((p) => p.id));
  const ok = all.filter((t) => !t.portfolioId || fit.has(t.portfolioId));
  return [...ok.filter((t) => t.portfolioId), ...ok.filter((t) => !t.portfolioId)];
}

/** Readable text colour (black or white) on a background colour. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#0B1020" : "#FFFFFF";
}
