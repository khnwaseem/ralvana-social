"use client";
// Sign-up lives on ralvana.com. This page forwards there with the chosen type and currency.
import { useEffect } from "react";
import { accountUrl } from "@/lib/site";

export default function SignupRedirect() {
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const extra: Record<string, string> = {};
    for (const k of ["type", "currency"]) { const v = p.get(k); if (v) extra[k] = v; }
    window.location.replace(accountUrl("signup", "/dashboard", extra));
  }, []);
  return <p className="muted">Taking you to Ralvana sign-up…</p>;
}
