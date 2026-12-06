"use client";
// Ralvana Social, Reviews and Listen in one workspace (lib/apps.ts):
//   <ProductSwitch />  in the side menu: the products that are on, and a link to add the others
//   <ProductCards />   on Home: each product, its first page, or a button to turn it on
//   <ProductSettings /> Settings → Products: switches (owners and admins), with what stops first
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { APP_HOME, appOfHref, appsOf, listApps, saveApps, turnOnApp, type AppInfo, type AppKey } from "@/lib/apps";
import { InlineMsg } from "@/components/InlineMsg";

const ICON: Record<AppKey, string> = {
  social: "M3 5h18v16H3zM3 10h18M8 3v4M16 3v4",
  reviews: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  listen: "M4 12a8 8 0 0 1 16 0M7 12a5 5 0 0 1 10 0M12 13v8",
};
const Icon = ({ k, size = 18 }: { k: AppKey; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[k]} /></svg>;
// What stops when a product is switched off (shown before it happens).
const STOPS: Record<AppKey, string> = {
  social: "Scheduled posts don't go out (they wait, and posts whose time passes are marked failed). RSS feeds, evergreen, smart reposts and competitor tracking pause.",
  reviews: "The Reviews page leaves the menu. Your connected locations stay connected.",
  listen: "Topics stop searching and mention alerts stop.",
};

/** The products in this workspace (with which are live), loaded once per workspace. */
function useApps() {
  const { current } = useAuth();
  const [apps, setApps] = useState<AppInfo[] | null>(null);
  const load = useCallback(() => { if (current?.id) listApps(current.id).then(setApps).catch(() => setApps(null)); }, [current?.id]);
  useEffect(() => { load(); }, [load, current?.apps?.join(",")]);
  return { apps, reload: load };
}

export function ProductSwitch() {
  const { current } = useAuth();
  const path = usePathname();
  const on = appsOf(current) as AppKey[];
  const here = appOfHref(path);
  const manager = current?.role === "owner" || current?.role === "admin";
  return (
    <div className="product-switch" aria-label="Ralvana products">
      {on.map((k) => (
        <Link key={k} href={APP_HOME[k]} aria-current={here === k ? "true" : undefined}><Icon k={k} size={16} />{k === "social" ? "Social" : k === "reviews" ? "Reviews" : "Listen"}</Link>
      ))}
      {manager && on.length < 3 && <Link href="/dashboard/settings#products" className="add" aria-label="Add a Ralvana product">+</Link>}
    </div>
  );
}

export function ProductCards() {
  const { current, refresh } = useAuth();
  const { apps, reload } = useApps();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const manager = current?.role === "owner" || current?.role === "admin";
  if (!apps || !current) return null;
  const turnOn = async (a: AppInfo) => {
    setMsg(null);
    try { await turnOnApp(current.id, a.key); await refresh(); reload(); setMsg({ ok: true, text: `${a.label} is on. It's in the menu now.` }); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  };
  return (
    <section className="home-sec" aria-labelledby="h-products">
      <div className="row between"><h2 id="h-products" className="home-h">Your Ralvana products</h2>{manager && <Link className="link" href="/dashboard/settings#products">Manage →</Link>}</div>
      <div className="product-cards">
        {apps.map((a) => (
          <article key={a.key} className={`card product-card${a.on ? " on" : ""}`}>
            <div className="row" style={{ gap: 10 }}><span className={`product-ico ${a.key}`}><Icon k={a.key} size={20} /></span><b>{a.label}</b>
              <span className={`badge${a.on ? " teal" : ""}`} style={{ marginLeft: "auto" }}>{!a.live ? "On the way" : a.on ? "On" : "Off"}</span></div>
            <p className="muted" style={{ margin: 0 }}>{a.line}</p>
            {a.on ? <Link className="btn sm" href={APP_HOME[a.key]}>Open {a.short}</Link>
              : !a.live ? <span className="muted" style={{ fontSize: 13 }}>Coming soon to your workspace.</span>
              : manager ? <button type="button" className="btn sm primary" onClick={() => turnOn(a)}>Turn on {a.short}</button>
              : <span className="muted" style={{ fontSize: 13 }}>Ask an owner or admin to turn it on.</span>}
          </article>
        ))}
      </div>
      <InlineMsg msg={msg} />
    </section>
  );
}

export function ProductSettings() {
  const { current, refresh } = useAuth();
  const { apps, reload } = useApps();
  const [confirm, setConfirm] = useState<AppKey | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const manager = current?.role === "owner" || current?.role === "admin";
  if (!current) return null;
  const onKeys = (apps ?? []).filter((a) => a.on).map((a) => a.key);
  const save = async (next: AppKey[], text: string) => {
    setMsg(null);
    try {
      const r = await saveApps(current.id, next);
      await refresh(); reload(); setConfirm(null);
      const rel = r.released;
      setMsg({ ok: true, text: rel && (rel.requeued || rel.failed) ? `${text} ${rel.requeued} waiting post${rel.requeued === 1 ? "" : "s"} went back on the queue${rel.failed ? `, and ${rel.failed} whose time had passed ${rel.failed === 1 ? "is" : "are"} marked failed (use Retry in the Queue)` : ""}.` : text });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  };
  return (
    <section id="products" className="card stack">
      <h2>Products</h2>
      <p className="muted">Choose which Ralvana products this workspace uses. Each has its own menu; your connected accounts, team, clients and wallet are shared. You pay only for what you use.</p>
      {!apps ? <p className="muted">Loading…</p> : (
        <ul className="product-rows">
          {apps.map((a) => {
            const only = a.on && onKeys.length === 1;
            return (
              <li key={a.key} className={a.on ? "on" : ""}>
                <span className={`product-ico ${a.key}`}><Icon k={a.key} size={20} /></span>
                <div className="stack" style={{ gap: 2, minWidth: 0, flex: 1 }}>
                  <b>{a.label} <span className={`badge${a.on ? " teal" : ""}`}>{!a.live ? "On the way" : a.on ? "On" : "Off"}</span></b>
                  <span className="muted">{a.line}</span>
                </div>
                {a.live && (
                  <button type="button" role="switch" aria-checked={a.on} aria-label={a.label} className={`switch${a.on ? " on" : ""}`} disabled={!manager || only}
                    title={only ? "At least one product stays on." : undefined}
                    onClick={() => (a.on ? setConfirm(a.key) : save([...onKeys, a.key], `${a.label} is on.`))}><span /></button>
                )}
                {confirm === a.key && (
                  <div className="notice product-confirm">
                    <b>Switch off {a.label}?</b>
                    <p style={{ margin: "6px 0" }}>{STOPS[a.key]} Nothing new is charged for it from today. Everything is kept, so switching it back on carries on where it stopped.</p>
                    <div className="row" style={{ gap: 8 }}>
                      <button type="button" className="btn sm" onClick={() => setConfirm(null)}>Keep it on</button>
                      <button type="button" className="btn sm dark" onClick={() => save(onKeys.filter((k) => k !== a.key), `${a.label} is off.`)}>Switch off</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!manager && <p className="muted" style={{ fontSize: 13 }}>Only the owner or an admin can change this.</p>}
      {onKeys.length === 1 && manager && <p className="muted" style={{ fontSize: 13 }}>At least one product stays on, so switch another on before switching this one off.</p>}
      <InlineMsg msg={msg} />
    </section>
  );
}
