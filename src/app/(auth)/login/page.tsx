"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { safeNext } from "@/lib/site";


function Login() {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const { refresh } = useAuth();
  const [f, setF] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setBusy(true);
    try { await api("/auth/login", { body: f }); await refresh(); router.replace(next); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  };
  return (
    <form className="card stack" onSubmit={submit} style={{ gap: 16, padding: 28 }}>
      <span className="kicker">Welcome back</span>
      <h1 style={{ fontSize: 34, textTransform: "uppercase", fontStretch: "125%" }}>Sign in</h1>
      <p className="muted" style={{ fontSize: 14 }}>Use your Ralvana account. It works for every Ralvana product.</p>
      <label className="field">Email<input required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label className="field">Password<input required type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary lg" disabled={busy}>{busy ? "Signing in…" : "Sign in →"}</button>
      <p style={{ fontSize: 14 }}>New here? <Link className="link" href={`/signup${next !== "/dashboard" ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></p>
    </form>
  );
}
export default function LoginPage() { return <Suspense><Login /></Suspense>; }
