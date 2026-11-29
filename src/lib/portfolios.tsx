"use client";
// Portfolios: named groups of connected accounts, usually one client or brand (ralvana-backend
// /social/:id/portfolios). The chosen portfolio is shared by Calendar, Queue, Analytics and
// Compose, and remembered in this browser for each workspace.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api";

export type PortfolioColor = "blue" | "teal" | "amber" | "midnight";
export type Portfolio = { id: string; name: string; color: PortfolioColor; accountIds: string[]; createdAt: string; updatedAt: string };
export const PORTFOLIO_COLORS: PortfolioColor[] = ["blue", "teal", "amber", "midnight"];
export const COLOR_LABEL: Record<PortfolioColor, string> = { blue: "Blue", teal: "Teal", amber: "Amber", midnight: "Midnight" };
export const PORTFOLIO_NAME_MAX = 60;

type Ctx = {
  portfolios: Portfolio[] | null;
  error: string;
  /** The chosen portfolio, or null for every account. */
  selected: Portfolio | null;
  select: (id: string) => void;
  reload: () => Promise<void>;
  create: (body: { name: string; color?: PortfolioColor; accountIds?: string[] }) => Promise<Portfolio>;
  update: (id: string, body: { name?: string; color?: PortfolioColor; accountIds?: string[] }) => Promise<Portfolio>;
  remove: (id: string) => Promise<void>;
};
const PortfolioCtx = createContext<Ctx | null>(null);
const keyFor = (workspaceId: string) => `ralvana-social-portfolio:${workspaceId}`;

export function PortfolioProvider({ workspaceId, children }: { workspaceId?: string; children: React.ReactNode }) {
  const [portfolios, setPortfolios] = useState<Portfolio[] | null>(null);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState("");

  const reload = useCallback(async () => {
    if (!workspaceId) return;
    try { setPortfolios((await api<{ portfolios: Portfolio[] }>(`/social/${workspaceId}/portfolios`)).portfolios); setError(""); }
    catch (e) { setError((e as Error).message); }
  }, [workspaceId]);

  useEffect(() => {
    setPortfolios(null);
    let saved = ""; try { saved = workspaceId ? localStorage.getItem(keyFor(workspaceId)) ?? "" : ""; } catch { /* private mode */ }
    setSelectedId(saved);
    reload();
  }, [workspaceId, reload]);

  const select = useCallback((id: string) => {
    setSelectedId(id);
    try { if (workspaceId) { if (id) localStorage.setItem(keyFor(workspaceId), id); else localStorage.removeItem(keyFor(workspaceId)); } } catch { /* ignore */ }
  }, [workspaceId]);

  const create: Ctx["create"] = useCallback(async (body) => {
    const p = (await api<{ portfolio: Portfolio }>(`/social/${workspaceId}/portfolios`, { body })).portfolio;
    await reload();
    return p;
  }, [workspaceId, reload]);
  const update: Ctx["update"] = useCallback(async (id, body) => {
    const p = (await api<{ portfolio: Portfolio }>(`/social/${workspaceId}/portfolios/${encodeURIComponent(id)}`, { method: "PATCH", body })).portfolio;
    await reload();
    return p;
  }, [workspaceId, reload]);
  const remove: Ctx["remove"] = useCallback(async (id) => {
    await api(`/social/${workspaceId}/portfolios/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (id === selectedId) select("");
    await reload();
  }, [workspaceId, reload, selectedId, select]);

  // A portfolio deleted elsewhere (another tab or teammate) quietly falls back to every account.
  const selected = useMemo(() => portfolios?.find((p) => p.id === selectedId) ?? null, [portfolios, selectedId]);
  const value = useMemo(() => ({ portfolios, error, selected, select, reload, create, update, remove }), [portfolios, error, selected, select, reload, create, update, remove]);
  return <PortfolioCtx.Provider value={value}>{children}</PortfolioCtx.Provider>;
}

export function usePortfolios() {
  const v = useContext(PortfolioCtx);
  if (!v) throw new Error("usePortfolios outside PortfolioProvider");
  return v;
}

/** The small colour square shown next to a portfolio's name. */
export function Swatch({ color, size = 12 }: { color: PortfolioColor; size?: number }) {
  return <span className={`swatch sw-${color}`} style={{ width: size, height: size }} aria-hidden="true" />;
}
