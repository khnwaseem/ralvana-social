"use client";
// Bulk upload: schedule many posts at once from a CSV file. Download the template (it names this
// workspace's own accounts), fill it in Excel or Google Sheets, choose it here with any images it
// names, check it (each row's problems, what the batch costs, the wallet), then schedule. Nothing is
// saved until "Schedule"; the whole upload can be cancelled afterwards with one button.
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  BULK_MAX_ROWS, NOT_IN_BULK, accountRef, cancelBulk, checkBulk, readBulkCsv, scheduleBulk, templateCsv,
  type BulkCheck, type BulkResult, type BulkRow,
} from "@/lib/bulk";
import { money, type Currency } from "@/lib/money";
import { NETWORK_LABEL, canPost, toPostJpeg, uploadImage, useAccounts } from "@/lib/social";
import { askRecharge } from "@/lib/wallet";

const timeZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");

export default function BulkUpload() {
  const { current, user } = useAuth();
  const w = current!;
  const { accounts } = useAccounts(w.id);
  const usable = useMemo(() => (accounts ?? []).filter((a) => a.status === "active" && !NOT_IN_BULK[a.network]), [accounts]);
  const manager = w.role === "owner" || w.role === "admin";
  const cur = w.currency as Currency;

  const csvInput = useRef<HTMLInputElement>(null);
  const [csvName, setCsvName] = useState("");
  const [rows, setRows] = useState<BulkRow[] | null>(null);
  const [images, setImages] = useState<File[]>([]);
  // Images already uploaded, by file name (lower case), so checking again doesn't upload them twice.
  const uploaded = useRef(new Map<string, string>());
  const [check, setCheck] = useState<BulkCheck | null>(null);
  const [approveNow, setApproveNow] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<BulkResult | null>(null);
  const [undone, setUndone] = useState<{ cancelled: number; kept: number } | null>(null);

  if (!user?.emailVerified) return <><div className="page-h"><h1>Bulk upload</h1></div><NeedsVerifiedEmail what="schedule posts" /></>;
  if (!canPost(w.role)) return <><div className="page-h"><h1>Bulk upload</h1></div><p className="notice">You are a {w.role}. Ask an admin for an editor seat to create posts.</p></>;

  const download = () => {
    const blob = new Blob([templateCsv(accounts ?? [])], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "ralvana-bulk-posts.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const chooseCsv = async (f: File | undefined) => {
    setError(""); setCheck(null); setRows(null); setCsvName(f?.name ?? "");
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { setError("That file is over 2 MB. Split it into smaller files."); return; }
    const r = readBulkCsv(await f.text());
    if (r.error !== undefined) { setError(r.error); return; }
    setRows(r.rows);
    await runCheck(r.rows, images);
  };

  /** Uploads the images the rows name (once each), then asks the API to check every row. */
  const runCheck = async (list: BulkRow[], files: File[], approve = approveNow) => {
    setError(""); setCheck(null);
    try {
      const byName = new Map(files.map((f) => [f.name.toLowerCase(), f]));
      const wanted = [...new Set(list.map((r) => r.image.toLowerCase()).filter((n) => n && byName.has(n) && !uploaded.current.has(n)))];
      for (const [i, n] of wanted.entries()) {
        setBusy(`Uploading images (${i + 1} of ${wanted.length})…`);
        uploaded.current.set(n, await uploadImage(w.id, await toPostJpeg(byName.get(n)!)));
      }
      setBusy("Checking each post…");
      const withIds = list.map((r) => ({ ...r, imageId: r.image ? uploaded.current.get(r.image.toLowerCase()) : undefined }));
      setRows(withIds);
      setCheck(await checkBulk(w.id, { rows: withIds, timeZone: timeZone(), approveNow: approve }));
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(""); }
  };

  const good = check ? rows?.filter((r) => check.rows.find((c) => c.line === r.line)?.ok) ?? [] : [];
  const t = check?.totals;

  const schedule = async () => {
    if (!good.length) return;
    setError(""); setBusy(`Scheduling ${good.length} post${good.length === 1 ? "" : "s"}…`);
    try {
      setDone(await scheduleBulk(w.id, { rows: good, timeZone: timeZone(), approveNow }));
    } catch (e) {
      setError((e as Error).message);
      // Something changed since the check (the wallet, an account): check again so each row shows why.
      if (e instanceof ApiError && rows) await runCheck(rows, images);
    } finally { setBusy(""); }
  };

  const undo = async () => {
    if (!done) return;
    setBusy("Cancelling…");
    try { setUndone(await cancelBulk(w.id, done.bulkId)); } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  };

  const startOver = () => {
    setDone(null); setUndone(null); setCheck(null); setRows(null); setCsvName(""); setImages([]); setError("");
    if (csvInput.current) csvInput.current.value = "";
  };

  if (done) {
    const waiting = done.posts.filter((p) => p.post.status === "pending_approval").length;
    return (
      <>
        <div className="page-h"><h1>Bulk upload</h1></div>
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          {undone ? (
            <p className="notice" role="status">Cancelled {undone.cancelled} post{undone.cancelled === 1 ? "" : "s"} from this upload.{undone.kept ? ` ${undone.kept} had already gone out.` : ""}</p>
          ) : (
            <p className="notice ok" role="status">
              <b>Scheduled {done.posts.length} post{done.posts.length === 1 ? "" : "s"}.</b> Ralvana publishes each one at its time, and takes its cost from the wallet when it goes out.
              {waiting > 0 && ` ${waiting} wait${waiting === 1 ? "s" : ""} for approval first.`}
            </p>
          )}
          {done.failed.length > 0 && (
            <div className="notice bad"><b>{done.failed.length} row{done.failed.length === 1 ? " wasn't" : "s weren't"} scheduled:</b>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{done.failed.map((f) => <li key={f.line}>Row {f.line}: {f.error}</li>)}</ul>
            </div>
          )}
          <div className="row">
            <Link className="btn primary" href="/dashboard/calendar">See them in the Calendar</Link>
            <Link className="btn" href="/dashboard/queue">Queue</Link>
            <button className="btn" onClick={startOver}>Upload another file</button>
            {!undone && <button className="btn danger" disabled={!!busy} onClick={undo}>{busy || "Cancel this upload"}</button>}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="page-h"><h1>Bulk upload</h1><Link className="btn" href="/dashboard/compose">← Compose</Link></div>
      <p className="muted" style={{ maxWidth: 720 }}>Schedule up to {BULK_MAX_ROWS} posts at once from a spreadsheet. Fill in the template in Excel or Google Sheets, save it as CSV, and choose it below. Nothing is scheduled until you check the preview and press Schedule.</p>

      <div className="card stack">
        <h2>1. Get the template</h2>
        <p className="muted" style={{ margin: 0 }}>One row per post. <b>date</b> as YYYY-MM-DD (or DD/MM/YYYY), <b>time</b> as 24-hour HH:MM, both in your time zone ({timeZone()}). <b>accounts</b>: one or more, separated by <code>;</code>. <b>text</b>: the post. <b>image</b> (optional): the name of an image file you choose with the CSV. <b>first_comment</b> (optional): hashtags or a link posted as the first comment right after the post, where the network allows it.
          {" "}Add a <b>template</b> column to use one of your <Link className="link" href="/dashboard/templates">post templates</Link>: the row&apos;s text goes in its <code>{"{text}"}</code>, a <b>fill</b> column fills other blanks (<code>Product=Plum cake; Price=₹450</code>), and the template&apos;s accounts and image are used when the row leaves them empty.</p>
        <div className="row"><button className="btn" onClick={download}>Download the template (CSV)</button></div>
        {usable.length > 0 && (
          <details>
            <summary className="link" style={{ cursor: "pointer" }}>How to write each of your accounts</summary>
            <div className="table-box" style={{ marginTop: 8 }}>
              <table className="t"><thead><tr><th>Account</th><th>Write</th></tr></thead>
                <tbody>{usable.map((a) => <tr key={a.id}><td>{a.name} <span className="muted">· {NETWORK_LABEL[a.network]}</span></td><td><code>{accountRef(a)}</code></td></tr>)}</tbody>
              </table>
            </div>
          </details>
        )}
        {(accounts ?? []).some((a) => NOT_IN_BULK[a.network]) && (
          <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
            Not in bulk uploads: {Object.entries(NOT_IN_BULK).filter(([n]) => (accounts ?? []).some((a) => a.network === n)).map(([n, why]) => `${NETWORK_LABEL[n as keyof typeof NETWORK_LABEL]} (${why})`).join(", ")}. Schedule those in Compose.
          </p>
        )}
      </div>

      <div className="card stack">
        <h2>2. Choose your file</h2>
        <div className="grid">
          <label className="field">CSV file
            <input ref={csvInput} type="file" accept=".csv,text/csv" onChange={(e) => chooseCsv(e.target.files?.[0])} disabled={!!busy} />
          </label>
          <label className="field">Images named in the file (optional)
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!!busy}
              onChange={(e) => { const f = [...(e.target.files ?? [])]; setImages(f); if (rows) runCheck(rows, f); }} />
          </label>
        </div>
        {images.length > 0 && <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>{images.length} image{images.length === 1 ? "" : "s"} chosen.</p>}
        {busy && <p className="muted" role="status" style={{ margin: 0 }}>{busy}</p>}
        {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
      </div>

      {check && t && (
        <div className="card stack">
          <div className="row between"><h2>3. Check and schedule</h2><span className="muted">{csvName}</span></div>
          <div className="row" style={{ gap: 8 }}>
            <span className="badge teal">{t.ok} ready</span>
            {t.failed > 0 && <span className="badge amber">{t.failed} with problems</span>}
            {t.free > 0 && <span className="badge">{t.free} free post{t.free === 1 ? "" : "s"}</span>}
            {t.waitForApproval > 0 && <span className="badge">{t.waitForApproval} will wait for approval</span>}
          </div>

          <div className="table-box">
            <table className="t">
              <thead><tr><th>Row</th><th>When</th><th>Accounts</th><th>Post</th><th style={{ textAlign: "right" }}>Cost</th></tr></thead>
              <tbody>
                {check.rows.map((r) => (
                  <tr key={r.line} style={r.ok ? undefined : { background: "var(--amber-soft)" }}>
                    <td className="mono">{r.line}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{when(r.at)}</td>
                    <td>{r.accounts.map((a) => <div key={a.id}>{a.name} <span className="muted">· {NETWORK_LABEL[a.network]}</span></div>)}</td>
                    <td style={{ minWidth: 220 }}>
                      <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.text.length >= 280 ? `${r.text}…` : r.text}</div>
                      {r.template && <div style={{ marginTop: 4 }}><span className="badge blue">Template: {r.template}</span></div>}
                      {r.image ? <div className="muted" style={{ fontSize: 13 }}>Image: {r.image}</div> : r.imageFromTemplate ? <div className="muted" style={{ fontSize: 13 }}>Image from the template</div> : null}
                      {r.firstComment && <div className="muted" style={{ fontSize: 13, overflowWrap: "anywhere" }}>First comment: {r.firstComment}</div>}
                      {r.errors.map((e, i) => <div key={i} className="error" style={{ fontSize: 13.5 }}>{e}</div>)}
                      {r.ok && r.approval && <div className="muted" style={{ fontSize: 13 }}>Waits for approval</div>}
                    </td>
                    <td className="mono" style={{ textAlign: "right", whiteSpace: "nowrap" }}>{r.ok ? (r.costMinor == null ? "—" : r.costMinor === 0 ? "Free" : money(r.costMinor, cur)) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {t.failed > 0 && <p className="notice" style={{ margin: 0 }}>Fix the rows marked above in your file and choose it again, or schedule only the {t.ok} ready post{t.ok === 1 ? "" : "s"}. Row numbers are the lines in your file.</p>}

          {t.ok > 0 && (
            <div className="stack" style={{ gap: 6 }}>
              <div className="row between"><span>Cost of the {t.ok} post{t.ok === 1 ? "" : "s"}{t.contract ? " (your Enterprise contract)" : ""}</span><b className="mono">{t.costMinor === 0 ? "Free" : money(t.costMinor, cur)}</b></div>
              {!t.contract && <div className="row between muted"><span>Wallet balance available</span><span className="mono">{money(t.balanceMinor, cur)}</span></div>}
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>Each post is charged from the wallet when it goes out. The batch must fit in the wallet now, so every post has the money it needs.</p>
            </div>
          )}

          {t.ok > 0 && !t.allowed && (
            <p className="notice bad" role="alert" style={{ margin: 0 }}>
              {t.reason}{t.shortMinor > 0 && <> You need {money(t.shortMinor, cur)} more.</>}{" "}
              {manager ? <Link className="link" href="/dashboard/settings#wallet" onClick={askRecharge}>Recharge now</Link> : "Ask the owner or an admin to recharge."}
              {" "}<button className="btn sm" disabled={!!busy} onClick={() => rows && runCheck(rows, images)}>Check again</button>
            </p>
          )}

          {manager && t.waitForApproval > 0 && (
            <label className="row" style={{ gap: 8 }}>
              <input type="checkbox" checked={approveNow} onChange={(e) => { setApproveNow(e.target.checked); if (rows) runCheck(rows, images, e.target.checked); }} />
              Approve these posts myself as I schedule them
            </label>
          )}

          <div className="row">
            <button className="btn primary" disabled={!!busy || !t.ok || !t.allowed} onClick={schedule}>
              {busy && busy.startsWith("Scheduling") ? busy : `Schedule ${t.ok} post${t.ok === 1 ? "" : "s"}${t.failed ? " (skip the rest)" : ""}${t.costMinor > 0 ? ` · ${money(t.costMinor, cur)}` : ""}`}
            </button>
            <button className="btn" disabled={!!busy} onClick={startOver}>Start over</button>
          </div>
        </div>
      )}
    </>
  );
}
