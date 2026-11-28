"use client";
// Enterprise enquiry → POST /enterprise/requests. It lands in the admin panel's sales pipeline.
import { useState } from "react";
import { api } from "@/lib/api";

export function SalesForm({ source, product = "social" }: { source: string; product?: string }) {
  const [f, setF] = useState({ company: "", contactName: "", contactEmail: "", size: "", needs: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setState("sending");
    try { await api("/enterprise/requests", { body: { ...f, source, product } }); setState("sent"); }
    catch (err) { setError((err as Error).message); setState("idle"); }
  };
  if (state === "sent") return <p className="notice ok" role="status">Thanks. We&apos;ve got your request and will email {f.contactEmail} within one working day.</p>;
  return (
    <form className="card stack" onSubmit={submit} style={{ gap: 16 }}>
      <div className="grid">
        <label className="field">Company<input required value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></label>
        <label className="field">Your name<input required autoComplete="name" value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} /></label>
        <label className="field">Work email<input required type="email" autoComplete="email" value={f.contactEmail} onChange={(e) => setF({ ...f, contactEmail: e.target.value })} /></label>
        <label className="field">Team size<select value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })}><option value="">Choose</option>{["1-49", "50-199", "200-999", "1000+"].map((s) => <option key={s}>{s}</option>)}</select></label>
      </div>
      <label className="field">What do you need?<textarea placeholder="Brands, regions, number of accounts, SSO, invoicing…" value={f.needs} onChange={(e) => setF({ ...f, needs: e.target.value })} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div><button className="btn primary" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send to sales →"}</button></div>
    </form>
  );
}
