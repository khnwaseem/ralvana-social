// Client for ralvana-backend. NEXT_PUBLIC_API_URL is the API host (https://api.ralvana.com in
// production). Requests carry the session cookie.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
export const API_BASE = `${API_URL}/api/v1`;

export class ApiError extends Error {
  constructor(message: string, public status: number, public code = "") { super(message); }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    credentials: "include",
    headers: init.body ? { "Content-Type": "application/json" } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: init.signal,
  });
  const data = await res.json().catch(() => ({}));
  // Blocked while signed in (admin → Blocked accounts): the account context reloads and shows the blocked screen.
  if (!res.ok && data.code === "account_blocked" && typeof window !== "undefined") window.dispatchEvent(new Event("account-blocked"));
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status, data.code ?? "");
  return data as T;
}
