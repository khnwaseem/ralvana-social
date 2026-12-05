"use client";
// The signed-in Ralvana account (one account for every Ralvana product) and the chosen workspace.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";
import type { User, Workspace } from "./types";

type Auth = {
  user: User | null | undefined; // undefined while loading
  workspaces: Workspace[];
  current: Workspace | null;
  choose: (id: string) => void;
  refresh: () => Promise<void>;
};
const Ctx = createContext<Auth | null>(null);
const KEY = "ralvana-social-workspace";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentId, setCurrentId] = useState<string>("");

  const refresh = useCallback(async () => {
    try {
      const r = await api<{ user: User | null; workspaces?: Workspace[] }>("/auth/me");
      const social = (r.workspaces ?? []).filter((w) => w.product === "social");
      setUser(r.user); setWorkspaces(social);
      let saved = ""; try { saved = localStorage.getItem(KEY) ?? ""; } catch { /* private mode */ }
      setCurrentId((id) => (social.some((w) => w.id === (id || saved)) ? id || saved : social[0]?.id ?? ""));
    } catch { setUser(null); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { window.addEventListener("account-blocked", refresh); return () => window.removeEventListener("account-blocked", refresh); }, [refresh]);

  const choose = (id: string) => { setCurrentId(id); try { localStorage.setItem(KEY, id); } catch { /* ignore */ } };
  const current = workspaces.find((w) => w.id === currentId) ?? null;
  return <Ctx.Provider value={{ user, workspaces, current, choose, refresh }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
