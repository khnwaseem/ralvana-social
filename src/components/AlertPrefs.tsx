"use client";
// Your alerts: for each topic, by email and/or in the app (Alerts in the menu). Personal, so every
// member chooses their own, whatever their role.
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { browserTimeZone, sendWeeklySummaryNow, type Prefs, type Topic } from "@/lib/notifications";
import { InlineMsg } from "@/components/InlineMsg";

export function AlertPrefs() {
  const { user, current } = useAuth();
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [tz, setTz] = useState("");
  const [sending, setSending] = useState(false);
  const [weekMsg, setWeekMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [prefs, setPrefs] = useState<Prefs>({});
  const [msg, setMsg] = useState<{ ok: boolean; text: string; key?: string } | null>(null);

  useEffect(() => {
    api<{ notifications: Prefs; topics: Topic[]; timeZone: string }>("/auth/me/notifications")
      .then((r) => { setPrefs(r.notifications); setTopics(r.topics); setTz(r.timeZone); })
      .catch((e) => setMsg({ ok: false, text: (e as Error).message }));
  }, []);

  const toggle = async (key: string, channel: "email" | "inApp", on: boolean) => {
    const before = prefs;
    setPrefs({ ...prefs, [key]: { ...prefs[key], [channel]: on } });
    setMsg(null);
    try {
      const r = await api<{ notifications: Prefs }>("/auth/me/notifications", { method: "PUT", body: { [key]: { [channel]: on } } });
      setPrefs(r.notifications);
      setMsg({ ok: true, text: `Saved: ${topics?.find((x) => x.key === key)?.label ?? "alert"} ${channel === "email" ? "by email" : "in the app"} is ${on ? "on" : "off"}.`, key });
    } catch (e) { setPrefs(before); setMsg({ ok: false, text: (e as Error).message, key }); }
  };

  const sendNow = async () => {
    if (!current) return;
    setSending(true); setWeekMsg(null);
    try {
      const r = await sendWeeklySummaryNow(current.id);
      setWeekMsg(r.status === "sent"
        ? { ok: true, text: `Sent to ${r.email}.${r.quiet ? " Nothing happened last week and nothing is scheduled, so on Mondays this workspace is skipped until there is." : ""}` }
        : { ok: false, text: "The email couldn't be sent right now. Try again in a few minutes." });
    } catch (e) { setWeekMsg({ ok: false, text: (e as Error).message }); }
    setSending(false);
  };
  const zone = tz || browserTimeZone() || "Asia/Kolkata";

  return (
    <section id="alerts" className="card stack" style={{ marginTop: 24 }}>
      <h2>Your alerts</h2>
      <p className="muted" style={{ fontSize: 13 }}>
        Choose what you hear about, and where. Emails go to <b>{user?.email}</b> from no-reply@ralvana.com. In-app alerts appear under <Link className="link" href="/dashboard/alerts">Alerts</Link>.
        These are just for you: each team member picks their own.
      </p>
      {!msg?.key && <InlineMsg msg={msg} />}
      {!topics ? <p className="muted">Loading…</p> : (
        <div style={{ overflowX: "auto" }}>
          <table className="t prefs">
            <thead><tr><th scope="col">Tell me when</th><th scope="col">Email</th><th scope="col">In the app</th></tr></thead>
            <tbody>
              {topics.map((t) => (
                <tr key={t.key}>
                  <td><b>{t.label}</b><br /><span className="muted" style={{ fontSize: 13 }}>{t.hint}</span></td>
                  {(["email", "inApp"] as const).map((c) => (
                    <td key={c}>
                      {(t.channels ?? ["email", "inApp"]).includes(c)
                        ? <input type="checkbox" aria-label={`${t.label}: ${c === "email" ? "email" : "in the app"}`} checked={!!prefs[t.key]?.[c]} onChange={(e) => toggle(t.key, c, e.target.checked)} />
                        : <span className="muted" title="Email only" aria-label="Email only">–</span>}
                    </td>
                  ))}
                </tr>
              )).flatMap((row, i) => (msg?.key && msg.key === topics[i].key ? [row, <tr key={`${topics[i].key}-msg`}><td colSpan={3}><InlineMsg msg={msg} /></td></tr>] : [row]))}
            </tbody>
          </table>
        </div>
      )}
      <div className="stack" style={{ gap: 8 }}>
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>
          The weekly summary is free. It arrives on Mondays after 8 am ({zone} time) for each workspace you&apos;re in, and skips weeks with nothing to report.
        </p>
        <div><button className="btn sm" disabled={sending || !current} onClick={sendNow}>{sending ? "Sending…" : "Email me this week's summary now"}</button></div>
        <InlineMsg msg={weekMsg} />
      </div>
      <p className="muted" style={{ fontSize: 13 }}>Sign-in, security and payment receipts always come by email. Alerts for a post go to the person who made it; account and billing alerts go to the workspace&apos;s owner and admins.</p>
    </section>
  );
}
