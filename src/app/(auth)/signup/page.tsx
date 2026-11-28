"use client";
// One Ralvana account for every product. Signing up here also makes a Ralvana Social workspace,
// Personal or Business. (Enterprise starts with sales and a contract, not a sign-up.)
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CURRENCY_CODES, CURRENCIES, type Currency } from "@/lib/money";

function Signup() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useAuth();
  const [f, setF] = useState({
    name: "", email: "", password: "", workspaceName: "",
    accountType: params.get("type") === "personal" ? "personal" : params.get("type") === "business" ? "business" : "personal",
    currency: (CURRENCY_CODES as string[]).includes(params.get("currency") ?? "") ? (params.get("currency") as Currency) : ("" as Currency | ""),
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (f.currency) return;
    api<{ currency: Currency }>("/pricing/geo").then((r) => setF((x) => (x.currency ? x : { ...x, currency: r.currency }))).catch(() => setF((x) => ({ ...x, currency: x.currency || "USD" })));
  }, [f.currency]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const r = await api<{ joinedContract?: string }>("/auth/signup", { body: { ...f, product: "social" } });
      await refresh();
      router.replace(r.joinedContract ? "/dashboard?joined=1" : "/dashboard?welcome=1");
    } catch (err) { setError((err as Error).message); setBusy(false); }
  };

  return (
    <form className="card stack" onSubmit={submit} style={{ gap: 16, padding: 28 }}>
      <span className="kicker">Start free</span>
      <h1 style={{ fontSize: 34, textTransform: "uppercase", fontStretch: "125%" }}>Create your account</h1>
      <div className="seg" role="group" aria-label="Account type">
        {(["personal", "business"] as const).map((t) => <button type="button" key={t} aria-pressed={f.accountType === t} onClick={() => setF({ ...f, accountType: t })}>{t === "personal" ? "Personal" : "Business"}</button>)}
      </div>
      <p className="muted" style={{ fontSize: 13 }}>{f.accountType === "personal" ? "For creators and individuals. You can switch to Business later." : "For companies and agencies: team seats, approvals and tax invoices."} Need Enterprise? <Link className="link" href="/pricing#talk">Talk to sales</Link>.</p>
      <label className="field">Your name<input required autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="field">Email<input required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label className="field">Password<input required type="password" minLength={8} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /><small>At least 8 characters.</small></label>
      {f.accountType === "business" && <label className="field">Company or brand name<input value={f.workspaceName} onChange={(e) => setF({ ...f, workspaceName: e.target.value })} /></label>}
      <label className="field">Currency
        <select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value as Currency })}>
          {!f.currency && <option value="">Finding your currency…</option>}
          {CURRENCY_CODES.map((c) => <option key={c} value={c}>{c} · {CURRENCIES[c].name}</option>)}
        </select>
        <small>We suggest it from where you are. It is fixed after your first payment.</small>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary lg" disabled={busy || !f.currency}>{busy ? "Creating…" : "Create account →"}</button>
      <p style={{ fontSize: 14 }}>Already have a Ralvana account? <Link className="link" href="/login">Sign in</Link></p>
    </form>
  );
}
export default function SignupPage() { return <Suspense><Signup /></Suspense>; }
