"use client";
// Client reports: a branded PDF of one portfolio's (or every account's) numbers for a date range,
// built by ralvana-backend from the same data as Analytics. Preview it here, download it, or email
// it to the client with a short note (replies come back to whoever sent it). Owners and admins set
// the agency name, logo and accent colour once for every report.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { API_BASE, ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePortfolios } from "@/lib/portfolios";
import { canManage, canPost } from "@/lib/social";

type Brand = { name: string; logo: string | null; color: string; poweredBy: boolean; updatedAt: string | null };
type Send = { id: string; client: string; from: string; to: string; recipients: { email: string; status: string }[]; byName: string; at: string };
type Preset = "last-month" | "this-month" | "7" | "30" | "90" | "custom";

const PRESETS: { id: Preset; label: string }[] = [
  { id: "last-month", label: "Last month" }, { id: "this-month", label: "This month" },
  { id: "7", label: "7 days" }, { id: "30", label: "30 days" }, { id: "90", label: "90 days" }, { id: "custom", label: "Custom" },
];
const SWATCHES = [{ c: "#3B5BFD", n: "Ralvana blue" }, { c: "#14B8A6", n: "Teal" }, { c: "#F5A524", n: "Amber" }, { c: "#0F1B3D", n: "Midnight" }];
const MAX_DAYS = 92;
const LOGO_MAX = 300 * 1024;

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return "UTC"; } };

function rangeFor(p: Preset): { from: string; to: string } {
  const now = new Date();
  if (p === "last-month") return { from: ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)), to: ymd(new Date(now.getFullYear(), now.getMonth(), 0)) };
  if (p === "this-month") return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(now) };
  const days = Number(p) || 30;
  return { from: ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1))), to: ymd(now) };
}
const spanDays = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5) + 1;

/** Fetches the PDF as a Blob (the API answers errors as JSON). */
async function fetchPdf(path: string) {
  const res = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new ApiError(d.error ?? `Couldn't make the report (${res.status})`, res.status, d.code ?? ""); }
  const name = /filename\*=UTF-8''([^;]+)/.exec(res.headers.get("content-disposition") ?? "")?.[1];
  return { blob: await res.blob(), name: name ? decodeURIComponent(name) : "report.pdf" };
}

/** A PNG or JPEG up to 300 KB as a data URL. Bigger images (or other types) are redrawn smaller as PNG, then JPEG. */
async function logoDataUrl(file: File): Promise<string> {
  const read = (f: Blob) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => bad(new Error("Couldn't read that file.")); r.readAsDataURL(f); });
  if ((file.type === "image/png" || file.type === "image/jpeg") && file.size <= LOGO_MAX) return read(file);
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error("That file isn't an image we can read. Use a PNG or JPEG.")); i.src = url; });
    const scale = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const png = c.toDataURL("image/png");
    if (png.length * 0.75 <= LOGO_MAX) return png;
    const jpg = c.toDataURL("image/jpeg", 0.85);
    if (jpg.length * 0.75 <= LOGO_MAX) return jpg;
    throw new Error("That logo is too big. Try a smaller PNG or JPEG, up to 300 KB.");
  } finally { URL.revokeObjectURL(url); }
}

function BrandCard({ workspaceId, brand, onSaved, manager }: { workspaceId: string; brand: Brand; onSaved: (b: Brand) => void; manager: boolean }) {
  const [d, setD] = useState(brand);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { setD(brand); }, [brand]);
  const dirty = d.name !== brand.name || d.logo !== brand.logo || d.color !== brand.color || d.poweredBy !== brand.poweredBy;
  const pick = async (f?: File) => {
    if (!f) return;
    setMsg(null);
    try { setD({ ...d, logo: await logoDataUrl(f) }); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const b = (await api<{ brand: Brand }>(`/social/${workspaceId}/reports/brand`, { method: "PUT", body: { name: d.name.trim(), logo: d.logo, color: d.color, poweredBy: d.poweredBy } })).brand;
      onSaved(b); setMsg({ ok: true, text: "Saved. Every new report uses it." });
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); }
    finally { setBusy(false); }
  };
  if (!manager) {
    return (
      <section className="card stack" aria-label="Report branding">
        <h2>Branding</h2>
        <div className="row" style={{ gap: 14 }}>
          {brand.logo && <img src={brand.logo} alt="" style={{ maxHeight: 44, maxWidth: 150 }} />}
          <b>{brand.name}</b><span className="rp-swatch" style={{ background: brand.color }} aria-label={`Accent ${brand.color}`} />
        </div>
        <p className="muted" style={{ fontSize: 14, margin: 0 }}>The workspace owner or an admin can change the name, logo and colour.</p>
      </section>
    );
  }
  return (
    <form className="card stack" aria-label="Report branding" onSubmit={save}>
      <h2>Branding</h2>
      <p className="muted" style={{ fontSize: 14, margin: 0 }}>Your agency&apos;s name, logo and colour go on every report. Set them once.</p>
      <label className="field">
        <span className="label">Name on reports</span>
        <input value={d.name} maxLength={80} required placeholder="Your agency or business name" onChange={(e) => setD({ ...d, name: e.target.value })} />
      </label>
      <div className="stack" style={{ gap: 8 }}>
        <span className="label">Logo</span>
        <div className="row" style={{ gap: 12 }}>
          <div className="rp-logo">{d.logo ? <img src={d.logo} alt="Your logo" /> : <span className="muted" style={{ fontSize: 13 }}>No logo</span>}</div>
          <label className="btn sm">
            {d.logo ? "Change logo" : "Upload logo"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {d.logo && <button type="button" className="btn sm" onClick={() => setD({ ...d, logo: null })}>Remove</button>}
        </div>
        <small className="muted">PNG or JPEG, up to 300 KB. A wide logo on a white or clear background looks best. Bigger images are made smaller for you.</small>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        <span className="label">Accent colour</span>
        <div className="row" style={{ gap: 8 }}>
          {SWATCHES.map((s) => (
            <button key={s.c} type="button" className="rp-swatch btn-swatch" style={{ background: s.c }} aria-pressed={d.color.toUpperCase() === s.c} title={s.n} onClick={() => setD({ ...d, color: s.c })}><span className="sr-only">{s.n}</span></button>
          ))}
          <label className="row" style={{ gap: 6, fontSize: 14 }}>
            <input type="color" value={d.color} onChange={(e) => setD({ ...d, color: e.target.value.toUpperCase() })} aria-label="Pick your own colour" />
            <span className="mono">{d.color}</span>
          </label>
        </div>
      </div>
      <label className="switch-row" style={{ fontSize: 14 }}>
        <input type="checkbox" checked={d.poweredBy} onChange={(e) => setD({ ...d, poweredBy: e.target.checked })} />
        <span>Show &ldquo;Made with Ralvana Social&rdquo; in the footer</span>
      </label>
      {msg && <p className={msg.ok ? "notice ok" : "error"} role={msg.ok ? "status" : "alert"} style={{ margin: 0 }}>{msg.text}</p>}
      <div className="row"><button className="btn primary" disabled={busy || !dirty || !d.name.trim()}>{busy ? "Saving…" : "Save branding"}</button></div>
    </form>
  );
}

export default function ReportsPage() {
  const { current, user } = useAuth();
  const w = current!;
  const { portfolios, selected } = usePortfolios();
  const [portfolioId, setPortfolioId] = useState(selected?.id ?? "");
  useEffect(() => { setPortfolioId(selected?.id ?? ""); }, [selected?.id]);
  const [preset, setPreset] = useState<Preset>("last-month");
  const [custom, setCustom] = useState(() => rangeFor("30"));
  const range = preset === "custom" ? custom : rangeFor(preset);
  const [brand, setBrand] = useState<Brand | null>(null);
  const [sends, setSends] = useState<Send[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "preview" | "download" | "email">("");
  const [preview, setPreview] = useState<{ url: string; key: string } | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [sentMsg, setSentMsg] = useState("");

  const today = ymd(new Date());
  const rangeError = !range.from || !range.to ? "Pick a start and end date."
    : range.to > today ? "The report can't end after today."
    : range.from > range.to ? "The start date must be on or before the end date."
    : spanDays(range.from, range.to) > MAX_DAYS ? `A report can cover up to ${MAX_DAYS} days.` : "";
  const query = `from=${range.from}&to=${range.to}&tz=${encodeURIComponent(tz())}${portfolioId ? `&portfolioId=${encodeURIComponent(portfolioId)}` : ""}`;
  const client = portfolios?.find((p) => p.id === portfolioId)?.name ?? w.name;

  const loadSends = useCallback(async () => {
    try { setSends((await api<{ sends: Send[] }>(`/social/${w.id}/reports/sent`)).sends); } catch { setSends([]); }
  }, [w.id]);
  useEffect(() => {
    setBrand(null);
    api<{ brand: Brand }>(`/social/${w.id}/reports/brand`).then((r) => setBrand(r.brand)).catch((e) => setError((e as Error).message));
    loadSends();
  }, [w.id, loadSends]);
  // Frees the old preview when a new one replaces it.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
  const stale = preview && preview.key !== `${query}|${brand?.updatedAt ?? ""}`;

  const run = async (what: "preview" | "download") => {
    setBusy(what); setError(""); setSentMsg("");
    try {
      const { blob, name } = await fetchPdf(`/social/${w.id}/reports/pdf?${query}`);
      const url = URL.createObjectURL(blob);
      if (what === "preview") setPreview({ url, key: `${query}|${brand?.updatedAt ?? ""}` });
      else { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10_000); }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(""); }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("email"); setError(""); setSentMsg("");
    try {
      const recipients = to.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
      const r = (await api<{ send: Send }>(`/social/${w.id}/reports/email`, { body: { from: range.from, to: range.to, tz: tz(), portfolioId: portfolioId || undefined, recipients, message } })).send;
      const failed = r.recipients.filter((x) => x.status !== "sent");
      setSentMsg(failed.length ? `Sent to ${r.recipients.length - failed.length} of ${r.recipients.length}. Couldn't send to ${failed.map((x) => x.email).join(", ")}.` : `Sent the ${r.client} report to ${r.recipients.map((x) => x.email).join(", ")}.`);
      setEmailOpen(false); setMessage("");
      loadSends();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  };

  const recipientsOk = useMemo(() => { const list = to.split(/[,;\s]+/).filter(Boolean); return list.length > 0 && list.length <= 5 && list.every((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)); }, [to]);
  const sender = canPost(w.role);

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 6 }}><span className="label">{w.name}</span><h1>Client reports</h1></div>
        <Link className="btn sm" href="/dashboard/analytics">Open Analytics</Link>
      </div>
      <p className="muted" style={{ maxWidth: "68ch" }}>
        A PDF of followers, posts, engagement and top posts for a client and a date range, with your logo on it. Download it, or email it to the client from here. Reports are free.
      </p>

      <div className="rp-grid">
        <section className="card stack" aria-label="Make a report">
          <h2>Make a report</h2>
          <label className="field" style={{ margin: 0 }}>
            <span className="label">Client</span>
            <select value={portfolioId} onChange={(e) => setPortfolioId(e.target.value)}>
              <option value="">All accounts ({w.name})</option>
              {(portfolios ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.accountIds.length} account{p.accountIds.length === 1 ? "" : "s"})</option>)}
            </select>
            {portfolios && !portfolios.length && <small>Make a <Link href="/dashboard/portfolios">portfolio</Link> for each client to report on just their accounts.</small>}
          </label>
          <div className="stack" style={{ gap: 6 }}>
            <span className="label">Period</span>
            <div className="seg" role="group" aria-label="Period" style={{ margin: 0 }}>
              {PRESETS.map((p) => <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => { if (p.id === "custom") setCustom(range); setPreset(p.id); }}>{p.label}</button>)}
            </div>
            {preset === "custom" ? (
              <div className="row" style={{ gap: 10 }}>
                <label className="field" style={{ margin: 0 }}><span className="label">From</span><input type="date" value={custom.from} max={today} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
                <label className="field" style={{ margin: 0 }}><span className="label">To</span><input type="date" value={custom.to} max={today} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
              </div>
            ) : <span className="muted" style={{ fontSize: 14 }}>{fmt(range.from)} to {fmt(range.to)}</span>}
            {rangeError ? <span className="error" role="alert" style={{ fontSize: 13 }}>{rangeError} Reports go back up to a year.</span> : null}
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn primary" disabled={!!busy || !!rangeError} onClick={() => run("download")}>{busy === "download" ? "Making PDF…" : "Download PDF"}</button>
            <button className="btn" disabled={!!busy || !!rangeError} onClick={() => run("preview")}>{busy === "preview" ? "Loading…" : preview && !stale ? "Refresh preview" : "Preview"}</button>
            {sender && <button className="btn" disabled={!!busy || !!rangeError} aria-expanded={emailOpen} onClick={() => { setEmailOpen((o) => !o); setSentMsg(""); }}>Email to client</button>}
          </div>
          {emailOpen && (
            user?.emailVerified === false ? <p className="notice" role="status">Confirm your email address first, then you can email reports.</p> : (
              <form className="stack rp-email" onSubmit={send}>
                <label className="field" style={{ margin: 0 }}>
                  <span className="label">Send to</span>
                  <input type="text" inputMode="email" autoComplete="off" value={to} onChange={(e) => setTo(e.target.value)} placeholder="client@example.com, manager@example.com" />
                  <small>Up to 5 addresses, separated by commas. Replies come back to you at {user?.email}.</small>
                </label>
                <label className="field" style={{ margin: 0 }}>
                  <span className="label">Note (optional)</span>
                  <textarea value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} placeholder={`Hi, here's the ${client} report. Happy to go through it on our next call.`} />
                </label>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn primary" disabled={!!busy || !recipientsOk}>{busy === "email" ? "Sending…" : `Send ${client} report`}</button>
                  <button type="button" className="btn" onClick={() => setEmailOpen(false)}>Cancel</button>
                </div>
              </form>
            )
          )}
          {sentMsg && <p className="notice ok" role="status" style={{ margin: 0 }}>{sentMsg}</p>}
          {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
        </section>

        {brand ? <BrandCard workspaceId={w.id} brand={brand} onSaved={setBrand} manager={canManage(w.role)} /> : <section className="card"><p className="muted">Loading…</p></section>}
      </div>

      {preview && (
        <section className="card stack" aria-label="Report preview">
          <div className="row between">
            <h2>Preview</h2>
            {stale && <span className="badge amber">Changed since this preview</span>}
          </div>
          <iframe className="rp-preview" src={preview.url} title={`Report preview for ${client}`} />
          <small className="muted">No preview on your phone? Use Download PDF instead.</small>
        </section>
      )}

      <section className="card stack" aria-label="Recently sent">
        <h2>Recently sent</h2>
        {!sends ? <p className="muted">Loading…</p> : !sends.length ? <p className="muted" style={{ margin: 0 }}>No reports emailed yet.</p> : (
          <div className="table-box">
            <table className="t">
              <thead><tr><th>Client</th><th>Period</th><th>Sent to</th><th>By</th><th>When</th></tr></thead>
              <tbody>
                {sends.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.client}</b></td>
                    <td>{fmt(s.from)} to {fmt(s.to)}</td>
                    <td>{s.recipients.map((r) => <span key={r.email} style={{ display: "block" }}>{r.email}{r.status !== "sent" && <span className="badge amber" style={{ marginLeft: 6 }}>Not sent</span>}</span>)}</td>
                    <td>{s.byName}</td>
                    <td>{new Date(s.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
