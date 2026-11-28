"use client";
// Sign-in lives on ralvana.com. This page only forwards there (keeping ?next=), for old links.
import { useEffect } from "react";
import { accountUrl } from "@/lib/site";

export default function LoginRedirect() {
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    window.location.replace(accountUrl("login", p.get("next") ?? "/dashboard"));
  }, []);
  return <p className="muted">Taking you to Ralvana sign-in…</p>;
}
