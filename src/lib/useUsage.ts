"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Currency } from "./money";
import type { BillLine, Unit } from "./types";

export type Usage = {
  kind: "workspace" | "contract"; period: string; currency: Currency; lines: BillLine[]; totalMinor: number;
  allowance?: Record<Unit, number>; ref?: string; usageMinor?: number; commitMonthlyMinor?: number;
  cap?: { capMinor: number | null; warnPct: number; state: string; paymentMode: string; creditBalanceMinor: number; availableMinor?: number; limitKind?: "credit" | "cap"; asYouGo?: boolean; paidMinor?: number; waivedMinor?: number; unchargedMinor?: number };
};

export function useUsage(workspaceId: string | undefined) {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => { if (workspaceId) api<Usage>(`/workspaces/${workspaceId}/usage`).then(setUsage).catch((e) => setError(e.message)); }, [workspaceId]);
  useEffect(() => { load(); }, [load]);
  return { usage, error, reload: load };
}
