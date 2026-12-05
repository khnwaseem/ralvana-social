"use client";
// What a blocked account sees on every dashboard page (admin → Blocked accounts): the notice and the
// Contact us chat, where they can send a few messages while blocked (the chat says how many are
// left). Everything else is refused by the API too, not only hidden here.
import { Suspense } from "react";
import { useRouter } from "next/navigation";
import { Mark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SupportChat } from "@/components/SupportChat";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function BlockedScreen() {
  const { user, refresh } = useAuth();
  const router = useRouter();
  const signOut = async () => { await api("/auth/logout", { body: {} }).catch(() => {}); await refresh(); router.replace("/"); };
  return (
    <div className="wrap stack" style={{ gap: 22, paddingTop: 28, paddingBottom: 48 }}>
      <header className="row between" style={{ gap: 12 }}>
        <span className="brand" style={{ fontWeight: 700 }}><Mark /> Social</span>
        <div className="row" style={{ gap: 8 }}>
          <span className="muted" style={{ fontSize: 13 }}>{user?.email}</span>
          <ThemeToggle />
          <button className="btn sm" onClick={signOut}>Sign out</button>
        </div>
      </header>
      <section className="card stack" role="alert" style={{ gap: 10, borderColor: "var(--danger)" }}>
        <span className="label">Account blocked</span>
        <h1 style={{ fontSize: "clamp(24px, 4vw, 34px)" }}>Your account has been blocked as suspicious.</h1>
        <p style={{ margin: 0, maxWidth: "62ch" }}>Please contact us to unblock it. Until then you can&apos;t use the dashboard, and nothing is posted from your workspaces. Send us a message below and we&apos;ll answer here and by email.</p>
      </section>
      <div className="stack" style={{ gap: 6 }}>
        <span className="label">Help</span>
        <h2>Contact us</h2>
      </div>
      <Suspense><SupportChat product="social" /></Suspense>
    </div>
  );
}
