"use client";
// Connect a Telegram channel or group. There's no sign-in: the person makes Ralvana's bot an admin of
// the chat and posts a one-time code there; the bot sees it, checks it may post, links the chat and
// deletes the code message. This panel shows the steps and checks every few seconds until it's done.
import { useEffect, useRef, useState } from "react";
import { startTelegramConnect, telegramCodeState, type SocialAccount, type TelegramCode } from "@/lib/social";

export function TelegramConnect({ workspaceId, onDone, onClose }: { workspaceId: string; onDone: (a: SocialAccount) => void; onClose: () => void }) {
  const [code, setCode] = useState<TelegramCode | null>(null);
  const [problem, setProblem] = useState("");
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const [copied, setCopied] = useState(false);
  const done = useRef(false);

  const start = async () => {
    setError(""); setProblem(""); setExpired(false); setCode(null);
    try { setCode(await startTelegramConnect(workspaceId)); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { start(); }, [workspaceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Check every 3 seconds while the code is waiting.
  useEffect(() => {
    if (!code || expired) return;
    const t = setInterval(async () => {
      try {
        const s = await telegramCodeState(workspaceId, code.code);
        if (s.state === "connected" && s.account && !done.current) { done.current = true; clearInterval(t); onDone(s.account); }
        else if (s.state === "expired") { setExpired(true); clearInterval(t); }
        else setProblem(s.error);
      } catch { /* try again on the next tick */ }
    }, 3000);
    return () => clearInterval(t);
  }, [code, expired, workspaceId, onDone]);

  const copy = async () => {
    if (!code) return;
    try { await navigator.clipboard.writeText(code.code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* select it by hand */ }
  };

  return (
    <div className="card stack" style={{ gap: 10, maxWidth: 560 }} role="region" aria-label="Connect Telegram">
      <b>Connect a Telegram channel or group</b>
      {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
      {code && (
        <>
          <ol className="stack" style={{ gap: 6, margin: 0, paddingLeft: 20 }}>
            <li>In Telegram, open your channel or group → <b>Administrators</b> → <b>Add admin</b>, search for <a href={`https://t.me/${code.bot}`} target="_blank" rel="noreferrer">@{code.bot}</a> and add it. For a channel, keep <b>Post messages</b> on.</li>
            <li>
              Post this code in the channel or group:
              <span className="row" style={{ gap: 8, marginTop: 6 }}>
                <code style={{ fontSize: 18, padding: "6px 10px", border: "2px solid var(--line)", userSelect: "all" }}>{code.code}</code>
                <button type="button" className="btn sm" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
              </span>
            </li>
            <li>That&apos;s it. The bot connects the chat and deletes the code message. This page updates by itself.</li>
          </ol>
          {problem
            ? <p className="error" role="alert" style={{ margin: 0 }}>{problem}</p>
            : !expired && <p className="muted" role="status" style={{ margin: 0, fontSize: 13 }}>Waiting for the code… It works for 15 minutes.</p>}
          {expired && <p className="error" role="alert" style={{ margin: 0 }}>This code ran out. Get a new one and post that instead.</p>}
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Ralvana only reads the code. The bot posts what you schedule and nothing else. Videos can be up to 50 MB.</p>
        </>
      )}
      {!code && !error && <p className="muted" style={{ margin: 0 }}>Getting a code…</p>}
      <div className="row">
        {(expired || error) && <button type="button" className="btn primary" onClick={start}>Get a new code</button>}
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
