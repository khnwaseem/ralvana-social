// Bulk upload from a CSV file (Compose → Bulk upload). The file is read here, in the browser; the
// API checks each row and prices the batch (ralvana-backend services/bulk.js).
//
// Columns (header row first, any order, any case): date, time, accounts, text, image, first_comment.
//   date      YYYY-MM-DD (also DD/MM/YYYY), in the person's own time zone
//   time      24-hour HH:MM (also 9:30 AM)
//   accounts  one or more, separated by ";": facebook:@handle, linkedin:Name, or just the name
//   text      the post
//   image     optional: the name of an image file chosen alongside the CSV
//   template  optional: a post template's name (Post templates). The row's text goes in its {text},
//             and the template's accounts and image are used when the row has none
//   fill      optional: the template's other blanks, like "Product=Plum cake; Price=₹450"
//   first_comment  optional: posted as the first comment (a reply on Threads, Bluesky, Mastodon, X)
import { api } from "./api";
import type { Network, Post, SocialAccount } from "./social";

export const BULK_MAX_ROWS = 200;
/** Networks a CSV row can't post to (each needs a choice per post), with the reason. */
export const NOT_IN_BULK: Partial<Record<Network, string>> = {
  youtube: "needs a video",
  pinterest: "needs a board for each Pin",
  tiktok: "asks who can see each post",
};

export type BulkRow = { line: number; date: string; time: string; accounts: string; text: string; image: string; firstComment?: string; imageId?: string; template?: string; fill?: string };
export type CheckedRow = {
  line: number; ok: boolean; errors: string[]; at: string | null; text: string; image: string; firstComment?: string; template?: string; imageFromTemplate?: boolean;
  accounts: { id: string; name: string; network: Network }[]; costMinor?: number | null; free?: number; approval?: boolean;
};
export type BulkTotals = {
  rows: number; ok: number; failed: number; targets: number; free: number; waitForApproval: number;
  currency: string; costMinor: number; balanceMinor: number; shortMinor: number; allowed: boolean; code: string; reason: string; contract: boolean;
};
export type BulkCheck = { rows: CheckedRow[]; totals: BulkTotals };
export type BulkResult = { bulkId: string; posts: { line: number; post: Post }[]; failed: { line: number; error: string }[] };

const HEADERS: Record<string, keyof Omit<BulkRow, "line" | "imageId">> = {
  date: "date", day: "date", time: "time", accounts: "accounts", account: "accounts", channels: "accounts", text: "text", caption: "text", post: "text", image: "image", photo: "image", "image file": "image",
  template: "template", "post template": "template", fill: "fill", blanks: "fill",
  first_comment: "firstComment", "first comment": "firstComment", firstcomment: "firstComment", comment: "firstComment",
};

/** Splits CSV text into records (quoted fields, "" escapes, CRLF, a BOM). Each record has the line it starts on. */
export function parseCsv(src: string): { cells: string[]; line: number }[] {
  const s = src.replace(/^﻿/, "");
  // Excel in some countries saves with ";" between fields: go by the header line.
  const head = s.slice(0, s.search(/\r?\n|$/));
  const sep = (head.match(/;/g)?.length ?? 0) > (head.match(/,/g)?.length ?? 0) ? ";" : head.includes("\t") && !head.includes(",") ? "\t" : ",";
  const out: { cells: string[]; line: number }[] = [];
  let cells: string[] = [], cell = "", quoted = false, line = 1, start = 1;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else { if (ch === "\n") line++; cell += ch; }
      continue;
    }
    if (ch === '"' && cell === "") quoted = true;
    else if (ch === sep) { cells.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      cells.push(cell); out.push({ cells, line: start });
      cells = []; cell = ""; line++; start = line;
    } else cell += ch;
  }
  if (cell !== "" || cells.length) { cells.push(cell); out.push({ cells, line: start }); }
  return out.filter((r) => r.cells.some((c) => c.trim() !== ""));
}

/** The CSV's rows as posts → { rows } or { error } (missing columns, too many rows). */
export function readBulkCsv(src: string): { rows: BulkRow[]; error?: undefined } | { rows?: undefined; error: string } {
  const recs = parseCsv(src);
  if (!recs.length) return { error: "The file is empty." };
  const cols = recs[0].cells.map((h) => HEADERS[h.trim().toLowerCase()] ?? null);
  const missing = (["date", "time", "accounts", "text"] as const).filter((c) => !cols.includes(c));
  if (missing.length) return { error: `The first row must name the columns. Missing: ${missing.join(", ")}. Start from the template.` };
  const rows = recs.slice(1).map(({ cells, line }) => {
    const r: BulkRow = { line, date: "", time: "", accounts: "", text: "", image: "" };
    cols.forEach((c, i) => { if (c) r[c] = (cells[i] ?? "").replace(/\r\n?/g, "\n").trim(); });
    return r;
  });
  if (!rows.length) return { error: "The file has no posts in it. Add a row for each post under the header row." };
  if (rows.length > BULK_MAX_ROWS) return { error: `Up to ${BULK_MAX_ROWS} posts at a time. This file has ${rows.length}; split it into smaller files.` };
  return { rows };
}

/** How the template (and the API) names an account: facebook:@handle, or facebook:Name. */
export const accountRef = (a: Pick<SocialAccount, "network" | "username" | "name">) => `${a.network}:${a.username ? `@${a.username.replace(/^@/, "")}` : a.name}`;

const csvCell = (v: string) => (/[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** A template CSV with three example rows for this workspace's own accounts. */
export function templateCsv(accounts: SocialAccount[]): string {
  const ok = accounts.filter((a) => a.status === "active" && !NOT_IN_BULK[a.network]);
  const one = ok[0] ? accountRef(ok[0]) : "facebook:Your Page";
  const two = ok.length > 1 ? `${accountRef(ok[0])}; ${accountRef(ok[1])}` : one;
  const day = (n: number) => ymd(new Date(Date.now() + n * 864e5));
  const rows = [
    ["date", "time", "accounts", "text", "image", "first_comment"],
    [day(1), "09:30", one, "Good morning! Our new menu is out today.", "", ""],
    [day(2), "18:00", two, "Three tips for a better week:\n1. Plan on Sunday\n2. Batch your posts\n3. Rest", "", ""],
    [day(3), "12:15", one, "Lunch special: 20% off until 3 PM. Show this post at the counter.", "", "#lunch #specials"],
  ];
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export const checkBulk = (workspaceId: string, body: { rows: BulkRow[]; timeZone: string; approveNow?: boolean }) =>
  api<BulkCheck>(`/social/${workspaceId}/posts/bulk/check`, { body });
export const scheduleBulk = (workspaceId: string, body: { rows: BulkRow[]; timeZone: string; approveNow?: boolean }) =>
  api<BulkResult>(`/social/${workspaceId}/posts/bulk`, { body });
export const cancelBulk = (workspaceId: string, bulkId: string) =>
  api<{ cancelled: number; kept: number }>(`/social/${workspaceId}/posts/bulk/${encodeURIComponent(bulkId)}`, { method: "DELETE" });
