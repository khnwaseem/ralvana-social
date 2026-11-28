"use client";
// White by default. The choice is kept in a cookie on .ralvana.com, so it carries across
// ralvana.com, social.ralvana.com and admin.ralvana.com.
import { useEffect, useState } from "react";

import { THEME_COOKIE as COOKIE } from "@/lib/theme";

function save(theme: "light" | "dark") {
  const domain = location.hostname.endsWith("ralvana.com") ? "; domain=.ralvana.com" : "";
  document.cookie = `${COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax${domain}${location.protocol === "https:" ? "; secure" : ""}`;
}

export function ThemeToggle({ className = "theme-btn" }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const flip = () => {
    const next = !dark;
    setDark(next);
    if (next) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
    save(next ? "dark" : "light");
  };
  return (
    <button type="button" className={className} onClick={flip} aria-label={dark ? "Switch to white background" : "Switch to dark background"} title={dark ? "White background" : "Dark background"}>
      {dark ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" /></svg>
      )}
    </button>
  );
}
