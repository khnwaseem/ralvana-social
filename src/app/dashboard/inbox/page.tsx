"use client";
// Inbox: comments and replies from every connected account in one place. Pick a comment to see it
// with the conversation around it, answer it as the account it came to (AI suggestions when they're
// switched on), or mark it done. Ralvana reads new comments when the page opens (each account at most
// every few minutes) and on Refresh. Accounts whose network doesn't share comments, or hasn't given
// Ralvana permission yet, are listed with the reason. Reading is open to everyone in the workspace;
// answering and marking done need an editor seat.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { PlatformLogo } from "@/components/PlatformLogo";
import { AiReplyButton } from "@/components/AiTools";
import { PortfolioNote } from "@/components/PortfolioSwitch";
import { useAuth } from "@/lib/auth";
import { usePortfolios } from "@/lib/portfolios";
import { NETWORK_LABEL, canPost, fmtWhen, textLength, type Network } from "@/lib/social";
import { REPLY_MAX, getInbox, replyInbox, setInboxState, syncInbox, type Inbox, type InboxAccount, type InboxItem } from "@/lib/inbox";

type Filter = "open" | "done" | "all";
const FILTERS: [Filter, string][] = [["open", "To answer"], ["done", "Done"], ["all", "All"]];

function ago(iso: string | null) {
  if (!iso) return "";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

const STATUS_LABEL: Record<InboxAccount["status"], string> = {
  ok: "Reading comments", waiting: "Not read yet", permission: "Waiting for permission", reconnect: "Reconnect needed", error: "Couldn't read", not_available: "No comments from this network",
};

function AccountStatus({ accounts }: { accounts: InboxAccount[] }) {
  const notes = accounts.filter((a) => a.status !== "ok" || a.message);
  const reading = accounts.filter((a) => a.status === "ok").length;
  if (!accounts.length) return null;
  return (
    <details className="card flat inbox-accts">
      <summary><b>{reading} of {accounts.length} account{accounts.length === 1 ? "" : "s"} in the Inbox</b>{notes.length ? <span className="muted">{" "}· {notes.length} with a note</span> : null}</summary>
      <ul>
        {accounts.map((a) => (
          <li key={a.accountId}>
            <PlatformLogo id={a.network} size={22} />
            <span className="stack" style={{ gap: 2, minWidth: 0 }}>
              <span><b>{a.name}</b> <span className={`badge${a.status === "ok" ? " teal" : a.status === "not_available" ? "" : " amber"}`}>{STATUS_LABEL[a.status]}</span>{a.lastAt ? <span className="muted" style={{ fontSize: 13 }}> · checked {ago(a.lastAt)}</span> : null}</span>
              {a.message && <span className="muted" style={{ fontSize: 13.5 }}>{a.message}</span>}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Who({ i, size = 36 }: { i: InboxItem; size?: number }) {
  return (
    <span className="inbox-who">
      <span className="inbox-av"><Avatar src={i.author.picture} name={i.author.name || "?"} size={size} /><span className="inbox-net"><PlatformLogo id={i.network} size={16} /></span></span>
    </span>
  );
}

function ListItem({ i, active, onPick }: { i: InboxItem; active: boolean; onPick: () => void }) {
  return (
    <li>
      <button type="button" className={`inbox-row${active ? " on" : ""}${i.state === "open" ? " open" : ""}`} aria-current={active ? "true" : undefined} onClick={onPick}>
        <Who i={i} />
        <span className="inbox-main">
          <span className="inbox-line"><b className="inbox-name">{i.mine ? `You · ${i.author.name || i.author.handle}` : i.author.name || i.author.handle}</b><span className="muted inbox-time">{ago(i.at)}</span></span>
          <span className="inbox-text">{i.text || <i className="muted">No text</i>}</span>
          {i.postText && <span className="muted inbox-on">On: {i.postText}</span>}
        </span>
        {i.state === "open" && <span className="inbox-dot" aria-label="Waiting for an answer" />}
      </button>
    </li>
  );
}

function Bubble({ i, accountName, focus = false }: { i: InboxItem; accountName: string; focus?: boolean }) {
  return (
    <div className={`inbox-msg${i.mine ? " mine" : ""}${focus ? " focus" : ""}`}>
      <span className="row" style={{ gap: 8, fontSize: 13.5 }}>
        {!i.mine && <Avatar src={i.author.picture} name={i.author.name || "?"} size={24} />}
        <b>{i.mine ? `You · ${accountName}` : i.author.name}</b>
        {!i.mine && i.author.handle && i.author.handle !== i.author.name && (i.author.url ? <a className="link muted" href={i.author.url} target="_blank" rel="noopener noreferrer">{i.author.handle}</a> : <span className="muted">{i.author.handle}</span>)}
        {i.at && <span className="muted mono" style={{ fontSize: 12 }}>{fmtWhen(i.at)}</span>}
        {i.hidden && <span className="badge">Hidden</span>}
        {i.mine && i.repliedByName && <span className="muted" style={{ fontSize: 12.5 }}>sent by {i.repliedByName}</span>}
      </span>
      <p style={{ margin: "6px 0 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{i.text || <i className="muted">No text</i>}</p>
    </div>
  );
}

function Detail({ i, all, accounts, workspaceId, canEdit, onChanged, onBack }: {
  i: InboxItem; all: InboxItem[]; accounts: InboxAccount[]; workspaceId: string; canEdit: boolean; onChanged: (items: InboxItem[], msg?: string) => void; onBack: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { setText(""); setError(""); }, [i.id]);
  const acct = accounts.find((a) => a.accountId === i.accountId);
  const accountName = acct?.name ?? NETWORK_LABEL[i.network];
  const same = all.filter((x) => x.accountId === i.accountId);
  const parent = i.parentId ? same.find((x) => x.commentId === i.parentId) : undefined;
  const under = same.filter((x) => x.parentId === i.commentId).sort((a, b) => (a.at < b.at ? -1 : 1));
  const max = REPLY_MAX[i.network] ?? 2000;
  const len = textLength(text, i.network as Network);
  const over = len > max;
  const open = i.url || i.postUrl;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("send"); setError("");
    try { const r = await replyInbox(workspaceId, i.id, text.trim()); setText(""); onChanged([r.item, r.reply], `Reply sent on ${NETWORK_LABEL[i.network]}.`); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  };
  const mark = async (state: "open" | "done") => {
    setBusy(state); setError("");
    try { onChanged((await setInboxState(workspaceId, [i.id], state)).items); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(""); }
  };

  return (
    <section className="card stack inbox-detail" aria-label="Comment">
      <button type="button" className="btn sm inbox-back" onClick={onBack}>← All comments</button>
      <div className="row between" style={{ gap: 10 }}>
        <span className="row" style={{ gap: 8 }}><PlatformLogo id={i.network} size={24} /><b>{accountName}</b><span className="muted">{NETWORK_LABEL[i.network]}</span></span>
        {i.state === "open" ? <span className="badge amber">To answer</span> : <span className="badge teal">Done{i.doneByName ? ` · ${i.doneByName}` : ""}</span>}
      </div>
      {i.postText && (
        <div className="inbox-post">
          <span className="label">Your post</span>
          <span className="inbox-post-text">{i.postText}</span>
          {i.postUrl && <a className="link" style={{ fontSize: 13 }} href={i.postUrl} target="_blank" rel="noopener noreferrer">Open post ↗</a>}
        </div>
      )}
      <div className="stack" style={{ gap: 8 }}>
        {parent && <Bubble i={parent} accountName={accountName} />}
        <div style={{ paddingLeft: parent ? 18 : 0 }} className="stack">
          <Bubble i={i} accountName={accountName} focus />
          {under.map((r) => <div key={r.id} style={{ paddingLeft: 18 }}><Bubble i={r} accountName={accountName} /></div>)}
        </div>
      </div>
      {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
      {canEdit && i.canReply && (
        <form className="stack" style={{ gap: 8 }} onSubmit={send}>
          <label className="field" style={{ margin: 0 }}>Reply as {accountName}
            <textarea ref={box} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Answer ${i.author.name || "them"}`} />
            <small className={over ? "error" : "muted"}>{len.toLocaleString()} / {max.toLocaleString()}{over ? ` · Too long for ${NETWORK_LABEL[i.network]}.` : " · Everyone who can see the post can see your reply."}</small>
          </label>
          <AiReplyButton workspaceId={workspaceId} comment={[i.postText ? `(On our post: "${i.postText.slice(0, 300)}")` : "", i.text].filter(Boolean).join("\n")} network={i.network} onUse={(t) => { setText(t); box.current?.focus(); }} />
          <span className="row">
            <button className="btn sm primary" disabled={!text.trim() || over || busy === "send"}>{busy === "send" ? "Sending…" : "Send reply"}</button>
            {i.state === "open"
              ? <button type="button" className="btn sm" disabled={!!busy} onClick={() => mark("done")}>{busy === "done" ? "Saving…" : "Mark done"}</button>
              : <button type="button" className="btn sm" disabled={!!busy} onClick={() => mark("open")}>{busy === "open" ? "Saving…" : "Move back to To answer"}</button>}
            {open && <a className="link" style={{ fontSize: 14 }} href={open} target="_blank" rel="noopener noreferrer">Open on {NETWORK_LABEL[i.network]} ↗</a>}
          </span>
        </form>
      )}
      {(!canEdit || !i.canReply) && (
        <div className="stack" style={{ gap: 8 }}>
          {!i.canReply && <p className="notice" style={{ margin: 0 }}>{acct?.message || `Answering on ${NETWORK_LABEL[i.network]} from Ralvana isn't possible yet.`}</p>}
          {!canEdit && <p className="muted" style={{ margin: 0 }}>Your role can read the Inbox. Owners, admins and editors answer comments.</p>}
          <span className="row">
            {canEdit && (i.state === "open"
              ? <button type="button" className="btn sm" disabled={!!busy} onClick={() => mark("done")}>Mark done</button>
              : <button type="button" className="btn sm" disabled={!!busy} onClick={() => mark("open")}>Move back to To answer</button>)}
            {open && <a className="btn sm" href={open} target="_blank" rel="noopener noreferrer">Open on {NETWORK_LABEL[i.network]} ↗</a>}
          </span>
        </div>
      )}
    </section>
  );
}

export default function InboxPage() {
  const { current } = useAuth();
  const w = current!;
  const { selected } = usePortfolios();
  const portfolioId = selected?.id ?? "";
  const canEdit = canPost(w.role);
  const [data, setData] = useState<Inbox | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [filter, setFilter] = useState<Filter>("open");
  const [network, setNetwork] = useState<"" | Network>("");
  const [account, setAccount] = useState("");
  const [pick, setPick] = useState("");

  const sync = useCallback(async (force: boolean) => {
    setSyncing(true); setError("");
    try { setData(await syncInbox(w.id, portfolioId, force)); }
    catch (e) { setError((e as Error).message); }
    finally { setSyncing(false); }
  }, [w.id, portfolioId]);

  useEffect(() => {
    let live = true;
    setData(null); setPick("");
    // What's stored shows at once; then new comments are read from the networks.
    getInbox(w.id, portfolioId).then((d) => { if (live) setData(d); }).catch((e) => live && setError((e as Error).message)).finally(() => { if (live) sync(false); });
    return () => { live = false; };
  }, [w.id, portfolioId, sync]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 4000); return () => clearTimeout(t); }, [msg]);

  const theirs = useMemo(() => (data?.items ?? []).filter((i) => !i.mine), [data]);
  // "All" also lists the account's own replies (for example a test reply you made yourself); the other tabs are other people's.
  const shown = useMemo(() => (filter === "all" ? data?.items ?? [] : theirs).filter((i) => (filter === "all" || i.state === filter) && (!network || i.network === network) && (!account || i.accountId === account)), [data, theirs, filter, network, account]);
  const networks = useMemo(() => [...new Set((data?.accounts ?? []).filter((a) => a.status !== "not_available").map((a) => a.network))], [data]);
  const readable = (data?.accounts ?? []).filter((a) => a.status !== "not_available");
  const chosen = shown.find((i) => i.id === pick) ?? null;
  const counts = { open: theirs.filter((i) => i.state === "open").length, done: theirs.filter((i) => i.state === "done").length, all: data?.items.length ?? 0 };

  const changed = (list: InboxItem[], note?: string) => {
    setData((d) => {
      if (!d) return d;
      const byId = new Map(d.items.map((x) => [x.id, x]));
      for (const x of list) byId.set(x.id, x);
      const items = [...byId.values()].sort((a, b) => (a.at < b.at ? 1 : -1));
      return { ...d, items, open: items.filter((x) => x.state === "open" && !x.mine).length };
    });
    if (note) setMsg(note);
    // Answered or marked done from "To answer": move on to the next comment waiting.
    const doneNow = list.find((x) => x.id === pick && x.state === "done");
    if (doneNow && filter === "open") {
      const idx = shown.findIndex((x) => x.id === pick);
      const next = shown.filter((x) => x.id !== pick)[Math.max(0, idx)] ?? null;
      setPick(next?.id ?? "");
    }
    window.dispatchEvent(new Event("inbox-changed"));
  };
  const allDone = async () => {
    const ids = shown.filter((i) => i.state === "open").map((i) => i.id);
    if (!ids.length || !window.confirm(`Mark ${ids.length} comment${ids.length === 1 ? "" : "s"} as done without answering?`)) return;
    try { changed((await setInboxState(w.id, ids.slice(0, 200), "done")).items, `${Math.min(ids.length, 200)} marked done.`); setPick(""); }
    catch (e) { setError((e as Error).message); }
  };

  const lastAt = (data?.accounts ?? []).map((a) => a.lastAt).filter(Boolean).sort().pop() ?? null;

  return (
    <>
      <div className="page-h">
        <div className="stack" style={{ gap: 4 }}>
          <h1>Inbox</h1>
          <p className="muted" style={{ margin: 0 }}>Comments and replies from your accounts, on posts from the last {data?.days ?? 30} days.</p>
        </div>
        <span className="row" style={{ gap: 10 }}>
          <span className="muted" style={{ fontSize: 13 }} aria-live="polite">{syncing ? "Checking for new comments…" : lastAt ? `Checked ${ago(lastAt)}` : ""}</span>
          <button type="button" className="btn sm" disabled={syncing} onClick={() => sync(true)}>{syncing ? "Refreshing…" : "Refresh"}</button>
        </span>
      </div>
      <PortfolioNote what="comments" />
      {error && <p className="error" role="alert">{error}</p>}
      {msg && <p className="notice ok" role="status">{msg}</p>}
      {data && <AccountStatus accounts={data.accounts} />}

      {data && !data.accounts.length ? (
        <div className="card stack">
          <h2>Connect an account first</h2>
          <p className="muted" style={{ margin: 0 }}>Comments on your posts land here once an account is connected.</p>
          <div><Link className="btn primary" href="/dashboard/settings#accounts">Connect an account</Link></div>
        </div>
      ) : data && !readable.length ? (
        <div className="card stack">
          <h2>None of these accounts share comments yet</h2>
          <p className="muted" style={{ margin: 0 }}>Bluesky, Mastodon, Threads, YouTube and LinkedIn Pages work in the Inbox today. Facebook and Instagram follow once Meta approves comment access. Open the list above to see each account&apos;s reason.</p>
        </div>
      ) : (
        <>
          <div className="row between" style={{ gap: 10 }}>
            <div className="seg" role="group" aria-label="Show">
              {FILTERS.map(([k, label]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => { setFilter(k); setPick(""); }}>{label} ({counts[k]})</button>)}
            </div>
            <span className="row" style={{ gap: 8 }}>
              <select className="input inbox-filter" aria-label="Network" value={network} onChange={(e) => { setNetwork(e.target.value as Network | ""); setAccount(""); setPick(""); }}>
                <option value="">Every network</option>
                {networks.map((n) => <option key={n} value={n}>{NETWORK_LABEL[n]}</option>)}
              </select>
              <select className="input inbox-filter" aria-label="Account" value={account} onChange={(e) => { setAccount(e.target.value); setPick(""); }}>
                <option value="">Every account</option>
                {readable.filter((a) => !network || a.network === network).map((a) => <option key={a.accountId} value={a.accountId}>{a.name} ({NETWORK_LABEL[a.network]})</option>)}
              </select>
              {canEdit && filter !== "done" && shown.some((i) => i.state === "open") && <button type="button" className="btn sm" onClick={allDone}>Mark all shown done</button>}
            </span>
          </div>

          <div className={`inbox-grid${chosen ? " has-pick" : ""}`}>
            <div className="card flat inbox-list">
              {!data ? <p className="muted" style={{ margin: 16 }}>Loading comments…</p>
                : !shown.length ? (
                  <div className="stack" style={{ padding: 20, gap: 6 }}>
                    <b>{filter === "open" ? (syncing ? "Checking for new comments…" : "Nothing to answer. Nice work.") : "No comments here yet."}</b>
                    <span className="muted" style={{ fontSize: 14 }}>Comments on posts from the last {data.days} days show up here, whether you posted through Ralvana or in the app. Replies you write yourself are under All.</span>
                  </div>
                ) : (
                  <ul>{shown.map((i) => <ListItem key={i.id} i={i} active={chosen?.id === i.id} onPick={() => setPick(i.id)} />)}</ul>
                )}
            </div>
            {chosen ? (
              <Detail i={chosen} all={data?.items ?? []} accounts={data?.accounts ?? []} workspaceId={w.id} canEdit={canEdit} onChanged={changed} onBack={() => setPick("")} />
            ) : (
              <div className="card flat inbox-empty muted">{shown.length ? "Pick a comment to read the conversation and answer it." : ""}</div>
            )}
          </div>
        </>
      )}
    </>
  );
}
