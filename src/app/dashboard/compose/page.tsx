"use client";
// Compose: write once, pick Pages, Instagram, LinkedIn, YouTube and Pinterest accounts, add an image (or
// a video for YouTube and Pinterest), post now or schedule. Nothing is picked at first. A video goes to
// YouTube channels and Pinterest only; YouTube adds a title, privacy, "made for kids", Short, and an
// optional thumbnail. Pinterest needs a board per account, with an optional Pin title, link and alt text.
// TikTok takes a video or a photo, posted directly or sent as a draft (see components/TikTokSettings).
// Bluesky takes up to 300 characters with one image or one video (up to 100 MB), with optional alt text.
// X takes up to 280 characters as X counts them, with one image (optional alt text) or one video. X
// charges per post (more with a link), so the price is shown and X posts are paid from the wallet.
// Threads takes up to 500 characters (an emoji counts as 4), images or one video up to 5 minutes, with
// who can reply, a topic tag, alt text and, on text posts, a link preview.
// Carousels: up to 20 images in one post, in the order shown (drag or use the arrows). Each network
// gets as many as it takes (lib/social IMAGE_LIMITS: Instagram and Facebook 10, X 4…); networks that
// show one image get the first. Too many for a ticked network is flagged before posting. LinkedIn can
// also take a PDF document instead (LinkedIn only). A carousel has its own price (carousel_post).
// Google Business Profile takes up to 1,500 characters and one photo (no video): an update, an event or
// an offer, with a button (see components/GbpSettings). Only verified locations can be picked.
// Telegram takes 4,096 characters (1,024 with an image or video) and videos up to 50 MB; Mastodon takes
// what each account's server allows (500 on most), Tumblr text in paragraphs with tags. Their own
// settings are in components/MoreNetworkSettings.
// Instagram and Facebook: a feed post, a Story or a Reel (components/MetaKindSettings). Adding a video
// makes them Reels; Stories show no text; an Instagram Reel's cover is the image, or a frame.
import Link from "next/link";
import { sizeText, videoPrice, videoSummary } from "@/lib/video";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccountPicker } from "@/components/AccountPicker";
import { approvalFor, usePortfolios } from "@/lib/portfolios";
import { ApprovalNotice } from "@/components/ApprovalBox";
import { mediaPreview, takeDraft } from "@/lib/calendar";
import { NeedsVerifiedEmail } from "@/components/VerifyEmail";
import { WalletNudge } from "@/components/WalletBanner";
import { GbpSettings, GBP_START, gbpBody, gbpProblem } from "@/components/GbpSettings";
import { MastodonSettings, SnapchatSettings, TelegramSettings, TumblrSettings, tumblrTags } from "@/components/MoreNetworkSettings";
import { MetaKindSettings, metaProblems } from "@/components/MetaKindSettings";
import { TikTokSettings, tiktokDeclaration, tiktokProblem, type CreatorState } from "@/components/TikTokSettings";
import { Avatar } from "@/components/Avatar";
import { BestTimes } from "@/components/BestTimes";
import { AiCaption } from "@/components/AiCaption";
import { TrackLinks } from "@/components/TrackLinks";
import { SnippetPicker } from "@/components/SnippetPicker";
import { TemplatePicker } from "@/components/TemplatePicker";
import type { Rendered } from "@/lib/brand";
import { FirstCommentField, firstCommentAccounts } from "@/components/FirstComment";
import { SampleHelp } from "@/components/SamplePosts";
import { AiAltButton, AiImageButton, ComposeAiTools } from "@/components/AiTools";
import { LibraryPicker } from "@/components/library/LibraryPicker";
import { CarouselPreview, DocumentPreview, MediaStrip, type StripImage } from "@/components/MediaStrip";
import { LazyImageEditor } from "@/components/editor/LazyImageEditor";
import { suggestShape } from "@/lib/imageEditor";
import { forPost, playUrl, saveToLibrary, type LibraryItem } from "@/lib/library";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money, type Currency } from "@/lib/money";
import {
  BLUESKY_ALT_MAX, BLUESKY_VIDEO_MAX, THREADS_ALT_MAX, THREADS_REPLY_LABEL, THREADS_TOPIC_MAX, THREADS_VIDEO_MAX, type ThreadsReplyControl, X_ALT_MAX, X_VIDEO_MAX, xHasLink, NETWORK_LABEL, PIN_TITLE_MAX, textLength, tiktokCreator, STATUS_LABEL, TEXT_LIMIT as LIMIT, VIDEO_NETWORKS, YT_TITLE_MAX, canPost, reviewsMine, createBoard, listBoards, probeVideo, toPostJpeg, toThumbnailJpeg,
  firstCommentProblem, FIRST_COMMENT_AS_REPLY, uploadImage, uploadVideo, useAccounts, usePrices, type Board, type Network, type Post, type Privacy, type TikTokOptions, type XPrice, type GbpOptions,
  META_KIND_LABEL, netLabel, toStoryJpeg, type MetaKind, type MetaOptions,
  CAROUSEL_WORD, DOC_TITLE_MAX, IMAGE_LIMITS, MAX_IMAGES, imageLimit, uploadDocument,
  MASTODON_VIDEO_MAX, TELEGRAM_CAPTION_MAX, TELEGRAM_VIDEO_MAX, TUMBLR_TAGS_MAX, TUMBLR_VIDEO_MAX, SNAPCHAT_VIDEO_MAX, snapchatTextProblem, type SnapchatOptions, type MastodonOptions, type SocialAccount, type TelegramOptions, type TumblrOptions,
} from "@/lib/social";

type Video = { id: string; name: string; bytes: number; preview: string; width: number; height: number; seconds: number; library?: boolean };
/** A library video's file name for the format checks below (library names have no extension). */
const VIDEO_EXT: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-matroska": "mkv", "video/x-msvideo": "avi", "video/mpeg": "mpg", "video/3gpp": "3gp" };
const libVideoName = (it: LibraryItem) => (/\.[a-z0-9]{2,4}$/i.test(it.name) ? it.name : `${it.name}.${VIDEO_EXT[it.type] ?? "mp4"}`);
/** Pinterest takes MP4 and MOV videos. */
const pinterestVideo = (name: string) => /\.(mp4|m4v|mov)$/i.test(name);
/** TikTok takes MP4, MOV and WebM videos. */
const tiktokVideo = (name: string) => /\.(mp4|m4v|mov|webm)$/i.test(name);
/** Bluesky takes MP4, MOV, WebM and MPEG videos. */
const blueskyVideo = (name: string) => /\.(mp4|m4v|mov|webm|mpe?g)$/i.test(name);
/** X takes MP4 and MOV videos. */
const xVideo = (name: string) => /\.(mp4|m4v|mov)$/i.test(name);
/** Threads takes MP4 and MOV videos. */
const threadsVideo = (name: string) => /\.(mp4|m4v|mov)$/i.test(name);
/** Telegram plays MP4 and MOV; Mastodon takes MP4, MOV and WebM; Tumblr MP4 and MOV. */
const telegramVideo = (name: string) => /\.(mp4|m4v|mov)$/i.test(name);
const mastodonVideo = (name: string) => /\.(mp4|m4v|mov|webm)$/i.test(name);
const tumblrVideo = (name: string) => /\.(mp4|m4v|mov)$/i.test(name);
/** Snapchat takes MP4 videos only. */
const snapchatVideo = (name: string) => /\.(mp4|m4v)$/i.test(name);
const TT_START: TikTokOptions = { mode: "direct", title: "", privacy: {}, allowComment: false, allowDuet: false, allowStitch: false, commercial: false, brandOrganic: false, brandedContent: false };
const NEW_BOARD = "__new";
type MetaNet = "instagram" | "facebook";
const META_START: Record<MetaNet, MetaOptions> = { instagram: { kind: "feed" }, facebook: { kind: "feed" } };
const fmtSize = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1024 ** 2))} MB`);
const fmtLength = (s: number) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "");

/** "2026-11-28T18:30" for <input type="datetime-local">, in the browser's time zone. */
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export default function Compose() {
  const { current, user } = useAuth();
  const w = current!;
  const router = useRouter();
  const { accounts, available } = useAccounts(w.id);
  const active = useMemo(() => (accounts ?? []).filter((a) => a.status === "active" && (a.network !== "gbp" || a.canPost !== false)), [accounts]);
  const [chosen, setChosen] = useState<string[]>([]);
  const { portfolios, selected: pf } = usePortfolios();
  const [pfNote, setPfNote] = useState("");
  const [approveNow, setApproveNow] = useState(false);
  // Start with a portfolio's accounts ticked: the one in the link (?portfolio=, from Portfolios), else the one chosen in the sidebar.
  const [prefilled, setPrefilled] = useState(false);
  useEffect(() => {
    if (prefilled || !accounts || !portfolios) return;
    setPrefilled(true);
    // From the Calendar: a time (?at=), and a draft started there (?draft=1) with its text, accounts and image.
    const q = new URLSearchParams(window.location.search);
    const at = new Date(q.get("at") ?? "");
    if (!Number.isNaN(at.getTime()) && at.getTime() > Date.now()) { setWhen("later"); setAt(localInput(at)); }
    const draft = q.get("draft") ? takeDraft() : null;
    if (draft) {
      setText(draft.text ?? "");
      if (draft.feedItem) setFeedItem(draft.feedItem);
      if (draft.aiBrief) setAiBrief(draft.aiBrief);
      if (draft.plan) { setPlanDraft(draft.plan); setTexts(draft.plan.texts ?? {}); }
      const draftImages = draft.imageIds?.length ? draft.imageIds : draft.imageId ? [draft.imageId] : [];
      if (draftImages.length) setImages(draftImages.map((id) => ({ id, preview: mediaPreview(id) })));
      if (draft.at && !q.get("at")) { const d = new Date(draft.at); if (d.getTime() > Date.now()) { setWhen("later"); setAt(localInput(d)); } }
      const ids = (draft.accountIds ?? []).filter((id) => active.some((a) => a.id === id));
      if (ids.length) { setChosen(ids); return; }
    }
    const fromLink = new URLSearchParams(window.location.search).get("portfolio");
    const p = portfolios.find((x) => x.id === fromLink) ?? pf;
    if (!p) return;
    const ids = p.accountIds.filter((id) => active.some((a) => a.id === id));
    if (ids.length) { setChosen(ids); setPfNote(`Picked the ${ids.length} account${ids.length === 1 ? "" : "s"} in ${p.name}. Untick any you want to skip.`); }
  }, [prefilled, accounts, portfolios, pf, active]);
  // From the Media library page: ?library=<id> starts the post with that image or video.
  const [libFromLink, setLibFromLink] = useState(false);
  useEffect(() => {
    if (libFromLink || !accounts || !active.length || !user?.emailVerified || !canPost(w.role)) return;
    setLibFromLink(true);
    const id = new URLSearchParams(window.location.search).get("library");
    if (!id) return;
    api<{ item: LibraryItem }>(`/social/${w.id}/library/${encodeURIComponent(id)}`).then((r) => pickLibraryItem(r.item)).catch((e) => setError((e as Error).message));
  }, [accounts, active, libFromLink]); // eslint-disable-line react-hooks/exhaustive-deps
  const [text, setText] = useState("");
  // From Templates: ?template=<id> opens that template's form above the text.
  const [tplFromLink] = useState(() => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("template")));
  // A template was used: its text, and its accounts and image when the post has none yet.
  async function applyTemplate(r: Rendered) {
    setText(r.text);
    const ids = r.accountIds.filter((id) => active.some((a) => a.id === id));
    if (!chosen.length && ids.length) setChosen(ids);
    if (r.imageId && !image && !video) {
      try { await pickLibraryItem((await api<{ item: LibraryItem }>(`/social/${w.id}/library/${encodeURIComponent(r.imageId)}`)).item); }
      catch (e) { setError((e as Error).message); }
    }
  }
  // The feed article this post is made from (Feeds → Write post), if any.
  const [feedItem, setFeedItem] = useState<{ id: string; title: string } | null>(null);
  // From a special day on the Calendar: "Write with AI" opens with a brief about the day.
  const [aiBrief, setAiBrief] = useState("");
  // The AI month planner draft this post is finished from, if any (removed once posted).
  const [planDraft, setPlanDraft] = useState<{ id: string; title: string; imageIdea: string } | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  // A different text for some networks (from the AI's per-network versions), { network: text }.
  const [texts, setTexts] = useState<Partial<Record<Network, string>>>({});
  const [firstComment, setFirstComment] = useState("");
  // The post's images, in order (2 or more make a carousel). With a video or for YouTube, one: the cover or thumbnail.
  const [images, setImages] = useState<StripImage[]>([]);
  const image = images[0] ?? null;
  const setImage = (x: StripImage | null) => setImages(x ? [x] : []);
  // A PDF for a LinkedIn document post, and its title.
  const [doc, setDoc] = useState<{ id: string; name: string; bytes: number } | null>(null);
  const [docTitle, setDocTitle] = useState("");
  const [docUploading, setDocUploading] = useState(false);
  const [mediaNote, setMediaNote] = useState("");
  // Media library: which picker is open, a note while a library image is prepared, "saved" notes.
  const [libPick, setLibPick] = useState<"image" | "video" | null>(null);
  const [libBusy, setLibBusy] = useState("");
  const [libNote, setLibNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false); // the image editor is open on the post's image
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState(() => localInput(new Date(Date.now() + 60 * 60_000)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needMoney, setNeedMoney] = useState(false);
  const [done, setDone] = useState<Post | null>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [privacy, setPrivacy] = useState<Privacy>("public");
  const [kids, setKids] = useState(false);
  const [short, setShort] = useState(false);
  const [dropped, setDropped] = useState("");
  // Pinterest: boards per account (null while loading, string on error), the chosen board, the new-board name.
  const [boards, setBoards] = useState<Record<string, Board[] | string | null>>({});
  const [board, setBoard] = useState<Record<string, string>>({});
  const [newBoard, setNewBoard] = useState<Record<string, string>>({});
  const [pinTitle, setPinTitle] = useState("");
  const [pinLink, setPinLink] = useState("");
  const [pinAlt, setPinAlt] = useState("");
  // TikTok: each account's current posting options (read fresh whenever it's ticked), and the choices.
  const [creators, setCreators] = useState<Record<string, CreatorState>>({});
  const [tt, setTt] = useState<TikTokOptions>(TT_START);
  const [bsAlt, setBsAlt] = useState("");
  const [xAlt, setXAlt] = useState("");
  // Threads: who can reply, topic, alt text, link preview (text posts).
  const [thReply, setThReply] = useState<ThreadsReplyControl>("everyone");
  const [thTopic, setThTopic] = useState("");
  const [thAlt, setThAlt] = useState("");
  const [thLink, setThLink] = useState("");
  const [gb, setGb] = useState<GbpOptions>(GBP_START);
  const [tg, setTg] = useState<TelegramOptions>({});
  const [ma, setMa] = useState<MastodonOptions>({});
  const [tu, setTu] = useState<TumblrOptions>({});
  const [tuTags, setTuTags] = useState("");
  const [sc, setSc] = useState<SnapchatOptions>({});
  // Instagram and Facebook: post, Story or Reel (and an Instagram Reel's feed and cover choices).
  const [meta, setMeta] = useState<Record<MetaNet, MetaOptions>>(META_START);
  // A video makes a feed post a Reel; without one a Reel goes back to a post.
  const videoKinds = (on: boolean) => setMeta((m) => Object.fromEntries((Object.keys(m) as MetaNet[]).map((n) => [n, on && m[n].kind === "feed" ? { ...m[n], kind: "reel" } : !on && m[n].kind === "reel" ? { ...m[n], kind: "feed" } : m[n]])) as Record<MetaNet, MetaOptions>);
  // What each platform costs this workspace, live from the price book (shown under the accounts).
  const { prices } = usePrices(w.id);
  // X: what a post costs here (read once an X account is ticked).
  const [xPrice, setXPrice] = useState<XPrice | null>(null);
  const xTicked = useMemo(() => (accounts ?? []).some((a) => a.network === "x" && chosen.includes(a.id)), [accounts, chosen]);
  useEffect(() => {
    if (!xTicked || xPrice) return;
    api<XPrice>(`/social/${w.id}/x-price`).then(setXPrice).catch(() => null);
  }, [xTicked, xPrice, w.id]);

  // Load the boards of each Pinterest account as soon as it's ticked (once).
  const pinIds = useMemo(() => (accounts ?? []).filter((a) => a.network === "pinterest" && chosen.includes(a.id)).map((a) => a.id), [accounts, chosen]);
  useEffect(() => {
    for (const id of pinIds) {
      if (id in boards) continue;
      setBoards((b) => ({ ...b, [id]: null }));
      listBoards(w.id, id)
        .then((list) => {
          setBoards((b) => ({ ...b, [id]: list }));
          setBoard((c) => (c[id] ? c : { ...c, [id]: list[0]?.id ?? NEW_BOARD }));
        })
        .catch((e) => setBoards((b) => ({ ...b, [id]: (e as Error).message })));
    }
  }, [pinIds, boards, w.id]);

  // TikTok asks apps to read the creator's settings each time the post page shows them: on every tick.
  const ttIds = useMemo(() => (accounts ?? []).filter((a) => a.network === "tiktok" && chosen.includes(a.id)).map((a) => a.id), [accounts, chosen]);
  useEffect(() => {
    for (const id of ttIds) {
      if (id in creators) continue;
      setCreators((c) => ({ ...c, [id]: null }));
      tiktokCreator(w.id, id)
        .then((r) => setCreators((c) => ({ ...c, [id]: r.creator })))
        .catch((e) => setCreators((c) => ({ ...c, [id]: (e as Error).message })));
    }
    // Unticked: forget it, so ticking again reads it fresh.
    const gone = Object.keys(creators).filter((id) => !ttIds.includes(id) && creators[id] !== null);
    if (gone.length) setCreators((c) => Object.fromEntries(Object.entries(c).filter(([id]) => !gone.includes(id))));
  }, [ttIds, creators, w.id]);

  useEffect(() => () => { if (video) URL.revokeObjectURL(video.preview); }, [video]);

  if (!user?.emailVerified) return <><div className="page-h"><h1>Compose</h1></div><NeedsVerifiedEmail what="write and publish posts" /></>;
  if (!canPost(w.role)) return <><div className="page-h"><h1>Compose</h1></div><p className="notice">You are a {w.role}. Ask an admin for an editor seat to create posts.</p></>;
  if (accounts && !active.length) {
    return (
      <>
        <div className="page-h"><h1>Compose</h1></div>
        <div className="card stack" style={{ alignItems: "flex-start" }}>
          <h2>Connect an account first</h2>
          <p className="muted">Connect a Facebook Page, an Instagram Business account, your LinkedIn profile, a YouTube channel, Pinterest, Bluesky, X, Threads, a Telegram channel, Mastodon or Tumblr, then come back to write your first post.</p>
          <Link className="btn primary" href="/dashboard/settings#accounts">Connect accounts</Link>
        </div>
      </>
    );
  }

  // With a video, only YouTube channels, Pinterest, Bluesky and (once switched on) TikTok accounts can be picked.
  // TikTok and Bluesky are only mentioned when they can be connected on this server.
  const videoNets = [...(available?.meta ? ["Facebook and Instagram (as Reels or Stories)"] : []), "YouTube", "Pinterest", ...(available?.tiktok ? ["TikTok"] : []), ...(available?.bluesky ? ["Bluesky"] : []), ...(available?.x ? ["X"] : []), ...(available?.threads ? ["Threads"] : []), ...(available?.telegram ? ["Telegram"] : []), ...(available?.mastodon ? ["Mastodon"] : []), ...(available?.tumblr ? ["Tumblr"] : []), ...(available?.snapchat ? ["Snapchat"] : [])];
  const videoTo = `${videoNets.slice(0, -1).join(", ")} and ${videoNets.at(-1)}`;
  const pickable = video ? active.filter((a) => VIDEO_NETWORKS.includes(a.network)) : active;
  const picked = pickable.filter((a) => chosen.includes(a.id));
  const pickedIds = picked.map((a) => a.id);
  // Needs approval (the workspace, or a portfolio of a chosen account, asks for it): it waits for an approver.
  const need = approvalFor(w.approvalRequired, portfolios, picked.map((a) => a.id), reviewsMine(w));
  const waits = need.needed && !approveNow;
  const hasYT = picked.some((a) => a.network === "youtube");
  const pins = picked.filter((a) => a.network === "pinterest");
  const hasPin = pins.length > 0;
  const toks = picked.filter((a) => a.network === "tiktok");
  const hasTT = toks.length > 0;
  const needsTTMedia = hasTT && !image && !video;
  const hasBS = picked.some((a) => a.network === "bluesky");
  const badBSVideo = hasBS && !!video && !blueskyVideo(video.name);
  const bigBSVideo = hasBS && !!video && video.bytes > BLUESKY_VIDEO_MAX;
  const longBSVideo = hasBS && !!video && video.seconds > 180;
  const badTTVideo = hasTT && !!video && !tiktokVideo(video.name);
  const xs = picked.filter((a) => a.network === "x");
  const hasX = xs.length > 0;
  const badXVideo = hasX && !!video && !xVideo(video.name);
  const bigXVideo = hasX && !!video && video.bytes > X_VIDEO_MAX;
  const longXVideo = hasX && !!video && video.seconds > 140;
  const hasTh = picked.some((a) => a.network === "threads");
  const badThVideo = hasTh && !!video && !threadsVideo(video.name);
  const bigThVideo = hasTh && !!video && video.bytes > THREADS_VIDEO_MAX;
  const longThVideo = hasTh && !!video && video.seconds > 300;
  const topic = thTopic.trim().replace(/^#+/, "");
  const badTopic = hasTh && (topic.length > THREADS_TOPIC_MAX || /[.&]/.test(topic));
  const badThLink = hasTh && !image && !video && !!thLink.trim() && !/^https?:\/\/\S+\.\S+/i.test(thLink.trim());
  const hasGb = picked.some((a) => a.network === "gbp");
  const hasTg = picked.some((a) => a.network === "telegram");
  const badTgVideo = hasTg && !!video && !telegramVideo(video.name);
  const bigTgVideo = hasTg && !!video && video.bytes > TELEGRAM_VIDEO_MAX;
  const mastos = picked.filter((a) => a.network === "mastodon");
  const hasMa = mastos.length > 0;
  const badMaVideo = hasMa && !!video && !mastodonVideo(video.name);
  const bigMaVideo = hasMa && !!video && mastos.find((a) => video.bytes > (a.videoMax ?? MASTODON_VIDEO_MAX));
  const hasTu = picked.some((a) => a.network === "tumblr");
  const badTuVideo = hasTu && !!video && !tumblrVideo(video.name);
  const bigTuVideo = hasTu && !!video && video.bytes > TUMBLR_VIDEO_MAX;
  const tooManyTags = hasTu && tumblrTags(tuTags).length > TUMBLR_TAGS_MAX;
  const hasSc = picked.some((a) => a.network === "snapchat");
  const scKind = sc.kind === "spotlight" && video ? "spotlight" : "story";
  const needsScMedia = hasSc && !image && !video;
  const badScVideo = hasSc && !!video && !snapchatVideo(video.name);
  const bigScVideo = hasSc && !!video && video.bytes > SNAPCHAT_VIDEO_MAX;
  const lenScVideo = hasSc && !!video && video.seconds > 0 && (video.seconds < 5 || video.seconds > 300);
  const badScLink = hasSc && !!sc.link?.trim() && !/^https?:\/\/\S+\.\S+/i.test(sc.link.trim());
  const scProblem = hasSc ? snapchatTextProblem((texts.snapchat ?? text).trim(), scKind) : "";
  const scFlatVideo = hasSc && !!video && video.width > 0 && video.width >= video.height && (!!(texts.snapchat ?? text).trim() || !!sc.link?.trim());
  const gbText = texts.gbp ?? text;
  const gbProblem = hasGb ? gbpProblem(gb, { text: gbText, hasImage: !!image }) : "";
  const xLink = hasX && xHasLink(texts.x ?? text);
  // X posts come out of the wallet (Enterprise: the contract), so without one they can't be made.
  const xNoWallet = hasX && !!xPrice && !xPrice.wallet;
  const xCost = hasX && xPrice ? (() => {
    const cur = xPrice.currency as Currency;
    const each = xLink ? xPrice.xLinkPost : xPrice.xPost;
    return { each: money(each, cur, "rate"), plain: money(xPrice.xPost, cur, "rate"), link: money(xPrice.xLinkPost, cur, "rate"), total: money(Math.round((each * xs.length) / 100), cur), balance: money(xPrice.creditBalanceMinor, cur) };
  })() : null;
  // The price of this post on each ticked account (X: with or without a link), before any free posts.
  const postCost = prices && picked.length ? (() => {
    const cur = prices.currency as Currency;
    const each = picked.map((a) => {
      const p = prices.platforms.find((x) => x.network === a.network);
      const k = a.network === "instagram" || a.network === "facebook" ? meta[a.network].kind : "feed";
      const kindRate = k === "story" ? prices.rates.story_post ?? 0 : k === "reel" ? prices.rates.reel_post ?? 0 : 0;
      return { name: `${p?.label ?? a.networkLabel}${k === "feed" ? "" : ` ${META_KIND_LABEL[k]}`}`, rate: (p ? (a.network === "x" && xLink && p.linkPostRate != null ? p.linkPostRate : p.postRate) : 0) + kindRate };
    });
    const byPlatform = [...new Map(each.map((e) => [e.name, e])).values()].map((e) => `${e.name} ${money(e.rate, cur, "rate")}`);
    // Accounts that still have free posts: the general post price is free for them.
    const freeOn = picked.filter((a) => (prices.accountsFree?.[a.id] ?? 0) > 0).map((a) => a.name);
    return { list: byPlatform.join(", "), total: money(Math.round(each.reduce((t, e) => t + e.rate, 0) / 100), cur), count: each.length, freeOn };
  })() : null;
  const metaNets = (["instagram", "facebook"] as MetaNet[]).filter((n) => picked.some((a) => a.network === n));
  const metaKinds = Object.fromEntries(metaNets.map((n) => [n, meta[n].kind])) as Partial<Record<MetaNet, MetaKind>>;
  const metaIssues = metaProblems(metaKinds, { image: !!image, video });
  const wantsStory = metaNets.some((n) => meta[n].kind === "story");
  const wantsReel = metaNets.some((n) => meta[n].kind === "reel");
  const igReel = metaNets.includes("instagram") && meta.instagram.kind === "reel";
  const ttProblem = hasTT && !needsTTMedia ? tiktokProblem(tt, toks, creators, { audited: !!available?.tiktokAudited, videoSeconds: video?.seconds || null }) : "";
  // Instagram and Facebook: what this kind of post needs (an image for an Instagram post, a video for a Reel…).
  const needsImage = metaIssues.length > 0;
  const needsVideo = hasYT && !video;
  const needsTitle = hasYT && !!video && !title.trim();
  const needsPinMedia = hasPin && !image && !video;
  const pinBoard = (id: string) => {
    const b = board[id];
    if (!b || b === NEW_BOARD) return null;
    const list = boards[id];
    return Array.isArray(list) ? list.find((x) => x.id === b) ?? null : null;
  };
  const needsBoard = pins.some((a) => !pinBoard(a.id));
  const badPinVideo = hasPin && !!video && !pinterestVideo(video.name);
  const badLink = !!pinLink.trim() && !/^https?:\/\/\S+\.\S+/i.test(pinLink.trim());
  const pickedNets = [...new Set(picked.map((a) => a.network))];
  // Own texts only count for networks still ticked.
  const ownTexts = Object.fromEntries(Object.entries(texts).filter(([n, t]) => pickedNets.includes(n as Network) && t?.trim())) as Partial<Record<Network, string>>;
  const textOn = (n: Network) => ownTexts[n] ?? text;
  // Carousels: what each ticked network does with the images, and the networks that can't take this many.
  // Stories and Reels take one image too (the Story itself, or the Reel's cover).
  const single = hasYT || !!video || wantsStory || wantsReel;
  const isCarousel = !single && images.length > 1;
  const overLimit = isCarousel ? pickedNets.filter((n) => IMAGE_LIMITS[n] && images.length > imageLimit(n)) : [];
  const firstOnly = isCarousel ? pickedNets.filter((n) => !IMAGE_LIMITS[n]) : [];
  const mostTaken = pickedNets.length ? Math.max(...pickedNets.map(imageLimit)) : MAX_IMAGES;
  const docOthers = doc ? picked.filter((a) => a.network !== "linkedin") : [];
  const carouselCost = prices?.rates?.carousel_post && (isCarousel || doc) ? (() => {
    const cur = prices.currency as Currency;
    const n = picked.filter((a) => (doc ? a.network === "linkedin" : IMAGE_LIMITS[a.network])).length;
    const each = prices.rates.carousel_post ?? 0;
    return n ? { each: money(each, cur, "rate"), total: money(Math.round((each * n) / 100), cur), n } : null;
  })() : null;
  // Most characters an account takes: Mastodon by its server, a Telegram caption (with media) 1,024.
  const limitOf = (a: Pick<SocialAccount, "network" | "maxChars">) => a.network === "mastodon" ? a.maxChars ?? LIMIT.mastodon : a.network === "telegram" && (image || video) ? TELEGRAM_CAPTION_MAX : LIMIT[a.network];
  const tooLong = picked.find((a) => textLength(textOn(a.network), a.network) > limitOf(a));
  // First comment: only sent when an account that takes one is ticked.
  const fcAccounts = firstCommentAccounts(picked, available?.firstComment);
  const fcText = fcAccounts.length ? firstComment.trim() : "";
  const fcProblem = firstCommentProblem(fcText, fcAccounts);
  const xReplyPrice = xPrice && available?.firstComment?.includes("x") ? money(xHasLink(fcText) ? xPrice.xLinkPost : xPrice.xPost, xPrice.currency as Currency, "rate") : undefined;
  const looksShort = !!video && video.width > 0 && video.height >= video.width && video.seconds > 0 && video.seconds <= 180;
  const uploadingVideo = progress !== null;
  // What the video adds to the bill: priced by its size, on each account it goes to (lib/video.ts).
  const videoCost = (() => {
    if (!video || !prices?.rates) return null;
    const cur = prices.currency as Currency;
    const mb = Math.max(1, Math.ceil(video.bytes / 1024 ** 2));
    const each = videoPrice(mb, prices.rates, prices.videoBands);
    const n = Math.max(1, picked.length);
    return { mb, each: money(each, cur, "rate"), total: money(Math.round((each * n) / 100), cur), n, free: each === 0, summary: videoSummary(prices.rates, prices.videoBands, cur) };
  })();

  const onVideo = async (f?: File) => {
    if (!f) return;
    const max = (available?.videoMaxMb ?? 2048) * 1024 * 1024;
    if (f.size > max) { setError(`Videos can be up to ${fmtSize(max)}.`); return; }
    setError(""); setProgress(0);
    try {
      const info = await probeVideo(f);
      const id = await uploadVideo(w.id, f, setProgress, info);
      setVideo({ id, name: f.name, bytes: f.size, preview: URL.createObjectURL(f), ...info });
      videoKinds(true);
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, YT_TITLE_MAX));
      setShort(info.width > 0 && info.height >= info.width && info.seconds > 0 && info.seconds <= 180);
      if (images.length > 1) { setImages(images.slice(0, 1)); setMediaNote("A post with a video takes one image (its cover), so the other images were taken off. Make a separate post for them."); }
      const others = active.filter((a) => chosen.includes(a.id) && !VIDEO_NETWORKS.includes(a.network));
      if (others.length) {
        setChosen(chosen.filter((id) => !others.some((a) => a.id === id)));
        setDropped(`Videos go to ${videoTo} only, so ${others.map((a) => a.name).join(", ")} ${others.length === 1 ? "was" : "were"} unticked. Post to ${others.length === 1 ? "it" : "them"} separately.`);
      }
    } catch (e) { setError((e as Error).message); }
    finally { setProgress(null); }
  };

  // An item picked from the media library: an image (cut to the networks' shape only if needed), or a video.
  async function pickLibraryItem(it: LibraryItem, replaceFirst = false) {
    setError(""); setLibNote("");
    if (it.kind === "image") {
      setLibBusy("Getting the image ready…");
      try { const m = { ...(await forPost(w.id, it, single ? "thumbnail" : "post")), library: true }; if (replaceFirst) setImages((cur) => [m, ...cur.slice(1)]); else addImages([m]); setLibPick(null); }
      catch (e) { setError((e as Error).message); }
      finally { setLibBusy(""); }
      return;
    }
    const preview = await playUrl(w.id, it.id).catch(() => "");
    setVideo({ id: it.id, name: libVideoName(it), bytes: it.bytes, preview, width: it.width, height: it.height, seconds: it.seconds, library: true });
    videoKinds(true);
    setLibPick(null);
    if (!title) setTitle(it.name.replace(/[_-]+/g, " ").slice(0, YT_TITLE_MAX));
    setShort(it.width > 0 && it.height >= it.width && it.seconds > 0 && it.seconds <= 180);
    if (images.length > 1) { setImages(images.slice(0, 1)); setMediaNote("A post with a video takes one image (its cover), so the other images were taken off. Make a separate post for them."); }
    const others = active.filter((a) => chosen.includes(a.id) && !VIDEO_NETWORKS.includes(a.network));
    if (others.length) {
      setChosen(chosen.filter((id) => !others.some((a) => a.id === id)));
      setDropped(`Videos go to ${videoTo} only, so ${others.map((a) => a.name).join(", ")} ${others.length === 1 ? "was" : "were"} unticked. Post to ${others.length === 1 ? "it" : "them"} separately.`);
    }
  }
  const keepInLibrary = async (id: string, what: "image" | "video") => {
    setLibNote("");
    try {
      const it = await saveToLibrary(w.id, id, { portfolioId: pf?.id ?? null });
      if (what === "image") setImages((list) => list.map((m) => (m.id === id ? { ...m, library: true } : m))); else setVideo((x) => (x ? { ...x, library: true } : x));
      setLibNote(`Saved "${it.name}" in the media library.`);
    } catch (e) { setError((e as Error).message); }
  };

  // Adds images after the ones there (a carousel), or replaces the one image with a video or for YouTube.
  function addImages(list: StripImage[]) {
    setMediaNote("");
    if (single) { setImages(list.slice(0, 1)); return; }
    setImages((cur) => {
      const room = MAX_IMAGES - cur.length;
      if (list.length > room) setMediaNote(`A post takes up to ${MAX_IMAGES} images, so ${list.length - room === 1 ? "one was" : `${list.length - room} were`} left out.`);
      return [...cur, ...list.slice(0, Math.max(0, room))];
    });
  }

  const onFiles = async (files: File[]) => {
    if (!files.length) return;
    setError(""); setUploading(true);
    try {
      const take = single ? files.slice(0, 1) : files.slice(0, Math.max(0, MAX_IMAGES - images.length));
      if (take.length < files.length && !single) setMediaNote(`A post takes up to ${MAX_IMAGES} images, so ${files.length - take.length === 1 ? "one was" : `${files.length - take.length} were`} left out.`);
      const added: StripImage[] = [];
      for (const f of take) {
        // Stories and Reel covers are tall (up to 9:16); a YouTube thumbnail or video cover 16:9; else a feed shape.
        const jpeg = hasYT ? await toThumbnailJpeg(f) : wantsStory || wantsReel ? await toStoryJpeg(f) : video ? await toThumbnailJpeg(f) : await toPostJpeg(f);
        added.push({ id: await uploadImage(w.id, jpeg), preview: URL.createObjectURL(jpeg) });
      }
      if (single) setImages(added.slice(0, 1)); else setImages((cur) => [...cur, ...added].slice(0, MAX_IMAGES));
    } catch (e) { setError((e as Error).message); }
    finally { setUploading(false); }
  };

  const onPdf = async (f?: File) => {
    if (!f) return;
    setError(""); setDocUploading(true);
    try {
      const d = await uploadDocument(w.id, f);
      setDoc(d);
      setDocTitle(d.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").slice(0, DOC_TITLE_MAX));
    } catch (e) { setError((e as Error).message); }
    finally { setDocUploading(false); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setNeedMoney(false); setBusy(true);
    try {
      const body = {
        text, ...(Object.keys(ownTexts).length ? { texts: ownTexts } : {}), ...(fcText ? { firstComment: fcText } : {}), mediaIds: doc ? [] : single ? images.slice(0, 1).map((m) => m.id) : images.map((m) => m.id), accountIds: picked.map((a) => a.id), scheduledAt: when === "later" ? new Date(at).toISOString() : "",
        ...(doc ? { documentId: doc.id, linkedin: { documentTitle: docTitle.trim() } } : {}),
        ...(video ? { videoId: video.id, ...(hasYT ? { youtube: { title: title.trim(), privacy, madeForKids: kids, short } } : {}) } : {}),
        ...(hasPin ? {
          pinterest: {
            title: pinTitle.trim(), link: pinLink.trim(), altText: video ? "" : pinAlt.trim(),
            boards: Object.fromEntries(pins.map((a) => { const b = pinBoard(a.id)!; return [a.id, { id: b.id, name: b.name }]; })),
          },
        } : {}),
        ...(hasBS && bsAlt.trim() && (image || video) ? { bluesky: { altText: bsAlt.trim() } } : {}),
        ...(hasX && xAlt.trim() && image && !video ? { x: { altText: xAlt.trim() } } : {}),
        ...(hasTh ? {
          threads: {
            ...(thReply !== "everyone" ? { replyControl: thReply } : {}), ...(topic ? { topicTag: topic } : {}),
            ...(thAlt.trim() && image && !video ? { altText: thAlt.trim() } : {}),
            ...(thLink.trim() && !image && !video ? { linkAttachment: thLink.trim() } : {}),
          },
        } : {}),
        ...(hasGb ? { gbp: gbpBody(gb) } : {}),
        ...(hasTg && (tg.silent || tg.noPreview) ? { telegram: { ...(tg.silent ? { silent: true } : {}), ...(tg.noPreview && !image && !video ? { noPreview: true } : {}) } } : {}),
        ...(hasMa ? {
          mastodon: {
            ...(ma.visibility && ma.visibility !== "public" ? { visibility: ma.visibility } : {}), ...(ma.spoiler?.trim() ? { spoiler: ma.spoiler.trim() } : {}),
            ...((image || video) && ma.altText?.trim() ? { altText: ma.altText.trim() } : {}), ...((image || video) && ma.sensitive ? { sensitive: true } : {}),
          },
        } : {}),
        ...(hasTu ? {
          tumblr: {
            ...(tumblrTags(tuTags).length ? { tags: tumblrTags(tuTags) } : {}), ...(tu.state && tu.state !== "published" ? { state: tu.state } : {}),
            ...(image && !video && tu.altText?.trim() ? { altText: tu.altText.trim() } : {}),
          },
        } : {}),
        ...(hasSc ? {
          snapchat: {
            kind: scKind, ...(scKind === "story" && sc.ttl && sc.ttl !== "ONE_DAY" ? { ttl: sc.ttl } : {}),
            ...(sc.link?.trim() ? { link: sc.link.trim(), ...(sc.linkText?.trim() ? { linkText: sc.linkText.trim() } : {}) } : {}),
          },
        } : {}),
        ...(metaNets.includes("instagram") && meta.instagram.kind !== "feed" ? {
          instagram: {
            kind: meta.instagram.kind,
            ...(meta.instagram.kind === "reel" ? { shareToFeed: meta.instagram.shareToFeed !== false, ...(!image && meta.instagram.coverAt ? { coverAt: meta.instagram.coverAt } : {}) } : {}),
          },
        } : {}),
        ...(metaNets.includes("facebook") && meta.facebook.kind !== "feed" ? { facebook: { kind: meta.facebook.kind } } : {}),
        ...(hasTT ? { tiktok: { ...tt, title: video ? "" : tt.title.trim(), privacy: Object.fromEntries(toks.map((a) => [a.id, tt.privacy[a.id]]).filter(([, v]) => v)) } } : {}),
        ...(need.needed && approveNow ? { approveNow: true } : {}),
        ...(feedItem ? { feedItemId: feedItem.id } : {}),
        ...(planDraft ? { planDraftId: planDraft.id } : {}),
      };
      const r = await api<{ post: Post }>(`/social/${w.id}/posts`, { body });
      if (r.post.status === "pending_approval") { router.push("/dashboard/queue?tab=approval&sent=1"); return; }
      setDone(r.post);
      if (r.post.status === "scheduled" && when === "later") router.push("/dashboard/queue?scheduled=1");
    } catch (e) {
      setError((e as Error).message);
      setNeedMoney(e instanceof ApiError && (e.code === "wallet_low" || e.code === "wallet_needed"));
    }
    finally { setBusy(false); }
  };

  if (done && when === "now") {
    return (
      <>
        <div className="page-h"><h1>{STATUS_LABEL[done.status]}</h1></div>
        <div className="card stack">
          {done.video && done.status === "scheduled" && <p className="notice" role="status">Your video is being sent to {[...new Set(done.targets.map((t) => NETWORK_LABEL[t.network]))].join(" and ")}. It&apos;s usually live within a few minutes; the Queue shows how far it got, and we&apos;ll email you when it&apos;s done.</p>}
          {done.targets.map((t) => (
            <div key={t.accountId} className="row between">
              <span><b>{t.name}</b> <span className="muted">· {netLabel(done, t.network)}</span></span>
              {t.status === "published" ? <a className="btn sm" href={t.url} target="_blank" rel="noopener noreferrer">View on {NETWORK_LABEL[t.network]} ↗</a>
                : <span className={t.status === "scheduled" ? "muted" : "error"}>{t.status === "scheduled" ? (t.error ? `Retrying soon. ${t.error}` : t.network === "tiktok" && !done.video ? "TikTok is processing it…" : "Uploading…") : t.error}</span>}
              {t.comment && <span className={t.comment.status === "posted" ? "badge teal" : "error"} style={{ flexBasis: "100%" }}>{t.comment.status === "posted" ? "First comment added" : `First comment not added: ${t.comment.error} Retry it from the Queue.`}</span>}
            </div>
          ))}
          <div className="row"><button className="btn primary" onClick={() => { setDone(null); setText(""); setTexts({}); setFirstComment(""); setImage(null); setVideo(null); setTitle(""); setDropped(""); setPinTitle(""); setPinLink(""); setPinAlt(""); setTt(TT_START); setCreators({}); setBsAlt(""); setXAlt(""); setThReply("everyone"); setThTopic(""); setThAlt(""); setThLink(""); setDoc(null); setDocTitle(""); setMediaNote(""); setGb(GBP_START); setTg({}); setMa({}); setTu({}); setSc({}); setTuTags(""); setMeta(META_START); setPlanDraft(null); }}>Write another</button><Link className="btn" href="/dashboard/queue">See all posts</Link></div>
        </div>
      </>
    );
  }

  const first = picked[0];
  const firstKind: MetaKind = first && (first.network === "instagram" || first.network === "facebook") ? meta[first.network].kind : "feed";
  return (
    <>
      <div className="page-h"><h1>Compose</h1><Link className="btn" href="/dashboard/compose/bulk">Bulk upload from CSV</Link></div>
      <form className="compose" onSubmit={submit}>
        <div className="card stack">
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
            <legend className="label" style={{ marginBottom: 8 }}>Post to</legend>
            {!accounts ? <p className="muted">Loading accounts…</p> : (
              <AccountPicker accounts={pickable} chosen={chosen} portfolios={portfolios ?? undefined} onChange={(ids) => { setChosen(ids); setDropped(""); setPfNote(""); }} />
            )}
            {video && active.length > pickable.length && <small className="muted">Only {videoTo} accounts are listed while a video is attached.</small>}
            {dropped && <p className="notice" role="status">{dropped}</p>}
            {pfNote && <p className="notice ok" role="status">{pfNote}</p>}
            {planDraft && <p className="notice" role="status">From the AI month planner draft <b>{planDraft.title}</b>.{planDraft.imageIdea ? <> Picture to add: {planDraft.imageIdea}</> : null} The draft is removed once you post or schedule this.</p>}
            {feedItem && <p className="notice" role="status">From the article <b>{feedItem.title}</b> (Feeds). Edit it as you like: the article is marked as posted once you post or schedule this.</p>}
          </fieldset>

          {metaNets.length > 0 && (
            <MetaKindSettings nets={metaNets} value={meta} onChange={(n, v) => setMeta((m) => ({ ...m, [n]: v }))} video={video} hasImage={!!image} />
          )}

          {(hasYT || video || hasPin || hasTT || hasBS || hasX || hasTh || hasTg || hasMa || hasTu || hasSc || wantsReel || wantsStory) && (
            <div className="stack" style={{ gap: 8 }}>
              <span className="label">{wantsReel && !hasYT && !hasPin && !hasTT ? "Video for the Reel" : wantsStory && !hasYT && !hasPin && !hasTT ? "Video for the Story (or add an image below)" : hasYT && !hasPin && !hasTT ? "Video for YouTube" : hasPin && !hasYT && !hasTT ? "Video for Pinterest (optional)" : hasTT && !hasYT && !hasPin && !hasBS ? "Video for TikTok (or add a photo below)" : hasBS && !hasYT && !hasPin && !hasTT ? "Video for Bluesky (optional)" : hasX && !hasYT && !hasPin && !hasTT && !hasBS ? "Video for X (optional)" : "Video"}</span>
              {video ? (
                <div className="row">
                  <video src={video.preview} muted playsInline style={{ width: 160, height: 90, objectFit: "cover", border: "2px solid var(--rule)", background: "#000" }} />
                  <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                    <b style={{ overflowWrap: "anywhere" }}>{video.name}</b>
                    <span className="muted" style={{ fontSize: 13 }}>{[fmtSize(video.bytes), fmtLength(video.seconds), video.width ? `${video.width}×${video.height}` : ""].filter(Boolean).join(" · ")}</span>
                  </span>
                  <button type="button" className="btn sm" onClick={() => { setVideo(null); setShort(false); videoKinds(false); }}>Remove video</button>
                  {video.library ? <span className="badge teal">In your library</span> : <button type="button" className="btn sm" onClick={() => keepInLibrary(video.id, "video")}>Save to library</button>}
                </div>
              ) : uploadingVideo ? (
                <div className="stack" style={{ gap: 6, maxWidth: 360 }}>
                  <span className="muted" style={{ fontSize: 13 }}>Uploading… {Math.round((progress ?? 0) * 100)}%. Keep this page open.</span>
                  <progress max={1} value={progress ?? 0} style={{ width: "100%" }} aria-label="Video upload" />
                </div>
              ) : (
                <div className="row" style={{ gap: 8 }}>
                  <label className={hasYT ? "btn primary" : "btn"} style={{ alignSelf: "flex-start" }}>
                    Add a video
                    <input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,video/mpeg,video/3gpp,.mkv,.mov" hidden onChange={(e) => onVideo(e.target.files?.[0])} />
                  </label>
                  <button type="button" className="btn" onClick={() => setLibPick("video")}>From library</button>
                </div>
              )}
              {videoCost && (
                <p className="notice" style={{ margin: 0 }} role="status">
                  {videoCost.free
                    ? <>This video ({sizeText(videoCost.mb)}) is free to send. </>
                    : <>This video ({sizeText(videoCost.mb)}) costs {videoCost.each} on each account{videoCost.n > 1 ? `, ${videoCost.total} for ${videoCost.n} accounts` : ""}, plus the usual post price. </>}
                  Videos: {videoCost.summary}. Charged only once it&apos;s published.
                </p>
              )}
              <small className="muted">MP4 or MOV works best{hasPin ? " (Pinterest takes only these, 4 seconds to 15 minutes)" : ""}, up to {fmtSize((available?.videoMaxMb ?? 2048) * 1024 * 1024)}. {video?.library ? "It stays in your media library after it's published." : <>It&apos;s stored privately until it&apos;s published, then deleted, unless you save it to the library.</>}</small>
              {hasBS && <small className="muted">Bluesky takes videos up to 3 minutes and 100 MB, and the Bluesky account needs a confirmed email to post videos.</small>}
              {badBSVideo && <p className="notice" style={{ margin: 0 }}>Bluesky takes MP4, MOV, WebM and MPEG videos only. Untick Bluesky or use an MP4 version of this video.</p>}
              {bigBSVideo && <p className="notice" style={{ margin: 0 }}>This video is over Bluesky&apos;s 100 MB limit. Untick Bluesky or use a smaller version.</p>}
              {longBSVideo && !bigBSVideo && <p className="notice" style={{ margin: 0 }}>This video is longer than 3 minutes, which Bluesky doesn&apos;t accept. Untick Bluesky or use a shorter version.</p>}
              {hasX && <small className="muted">X takes MP4 and MOV videos up to 512 MB. Without X Premium, videos can be up to 2 minutes 20 seconds.</small>}
              {badXVideo && <p className="notice" style={{ margin: 0 }}>X takes MP4 and MOV videos only. Untick X or use an MP4 version of this video.</p>}
              {bigXVideo && <p className="notice" style={{ margin: 0 }}>This video is over X&apos;s 512 MB limit. Untick X or use a smaller version.</p>}
              {longXVideo && !bigXVideo && <p className="notice" style={{ margin: 0 }}>This video is longer than 2 minutes 20 seconds. X only takes it if the X account has X Premium.</p>}
              {hasTh && <small className="muted">Threads takes MP4 and MOV videos up to 5 minutes and 1 GB.</small>}
              {badThVideo && <p className="notice" style={{ margin: 0 }}>Threads takes MP4 and MOV videos only. Untick Threads or use an MP4 version of this video.</p>}
              {bigThVideo && <p className="notice" style={{ margin: 0 }}>This video is over Threads&apos; 1 GB limit. Untick Threads or use a smaller version.</p>}
              {longThVideo && !bigThVideo && <p className="notice" style={{ margin: 0 }}>This video is longer than 5 minutes, which Threads doesn&apos;t accept. Untick Threads or use a shorter version.</p>}
              {hasTg && <small className="muted">Telegram bots can send MP4 and MOV videos up to 50 MB.</small>}
              {badTgVideo && <p className="notice" style={{ margin: 0 }}>Telegram plays MP4 and MOV videos only. Untick Telegram or use an MP4 version of this video.</p>}
              {bigTgVideo && <p className="notice" style={{ margin: 0 }}>This video is over the 50 MB Telegram bots can send. Untick Telegram or use a smaller version.</p>}
              {badMaVideo && <p className="notice" style={{ margin: 0 }}>Mastodon takes MP4, MOV and WebM videos only. Untick Mastodon or use an MP4 version of this video.</p>}
              {bigMaVideo && <p className="notice" style={{ margin: 0 }}>This video is over the {Math.floor((bigMaVideo.videoMax ?? MASTODON_VIDEO_MAX) / 1024 ** 2)} MB {bigMaVideo.username.split("@").pop()} allows. Untick {bigMaVideo.name} or use a smaller version.</p>}
              {badTuVideo && <p className="notice" style={{ margin: 0 }}>Tumblr takes MP4 and MOV videos only. Untick Tumblr or use an MP4 version of this video.</p>}
              {bigTuVideo && <p className="notice" style={{ margin: 0 }}>This video is over Tumblr&apos;s 500 MB limit. Untick Tumblr or use a smaller version.</p>}
              {hasSc && <small className="muted">Snapchat takes MP4 videos of 5 seconds to 5 minutes, up to 1 GB.</small>}
              {badScVideo && <p className="notice" style={{ margin: 0 }}>Snapchat takes MP4 videos only. Untick Snapchat or use an MP4 version of this video.</p>}
              {bigScVideo && <p className="notice" style={{ margin: 0 }}>This video is over Snapchat&apos;s 1 GB limit. Untick Snapchat or use a smaller version.</p>}
              {lenScVideo && !bigScVideo && <p className="notice" style={{ margin: 0 }}>Snapchat takes videos of 5 seconds to 5 minutes. Untick Snapchat or use a video of that length.</p>}
              {scFlatVideo && <p className="notice" style={{ margin: 0 }}>This video isn&apos;t vertical, so Snapchat won&apos;t show a caption or link on it. Use a 9:16 video, or give Snapchat its own empty text and no link.</p>}
              {badTTVideo && <p className="notice" style={{ margin: 0 }}>TikTok takes MP4, MOV and WebM videos only. Untick TikTok or use an MP4 version of this video.</p>}
              {badPinVideo && <p className="notice" style={{ margin: 0 }}>Pinterest takes MP4 and MOV videos only. Untick Pinterest or use an MP4 version of this video.</p>}
            </div>
          )}

          {video && hasYT && (
            <>
              <label className="field">{hasPin ? "YouTube title" : "Title"}
                <input className="input" value={title} maxLength={YT_TITLE_MAX} onChange={(e) => setTitle(e.target.value.replace(/[<>]/g, ""))} placeholder="What's the video called?" required />
                <small>{title.length} of {YT_TITLE_MAX} characters</small>
              </label>
              <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
                <legend className="label" style={{ marginBottom: 8 }}>Who can watch</legend>
                <div className="seg" role="group" aria-label="Privacy">
                  {(["public", "unlisted", "private"] as Privacy[]).map((v) => <button key={v} type="button" aria-pressed={privacy === v} onClick={() => setPrivacy(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
                </div>
                <small className="muted">{privacy === "public" ? "Anyone can find and watch it." : privacy === "unlisted" ? "Only people with the link can watch it." : "Only you and people you choose in YouTube Studio."}</small>
                {!available?.youtubeAudited && privacy !== "private" && <p className="notice" style={{ margin: 0 }}>Until YouTube finishes reviewing Ralvana, YouTube keeps new uploads Private. You can switch them to {privacy} in YouTube Studio afterwards.</p>}
              </fieldset>
              <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
                <input type="checkbox" checked={kids} onChange={(e) => setKids(e.target.checked)} style={{ marginTop: 3 }} />
                <span><b>Made for kids</b><br /><small className="muted">YouTube requires this by law (COPPA). Tick it only if the video is made for children.</small></span>
              </label>
              <label className="row" style={{ gap: 8, alignItems: "flex-start", flexWrap: "nowrap" }}>
                <input type="checkbox" checked={short} onChange={(e) => setShort(e.target.checked)} style={{ marginTop: 3 }} />
                <span><b>Post as a Short</b><br /><small className="muted">Shorts are vertical or square and up to 3 minutes. We add #Shorts to the title.{short && video.width > 0 && !looksShort ? " This video isn't vertical or is longer than 3 minutes, so YouTube will show it as a normal video." : ""}</small></span>
              </label>
            </>
          )}

          {hasPin && (
            <div className="stack" style={{ gap: 12 }}>
              <span className="label">Pinterest</span>
              {available?.pinterestSandbox && <p className="notice" style={{ margin: 0 }}>Pinterest hasn&apos;t finished reviewing Ralvana yet, so Pins go to Pinterest&apos;s test area and only you can see them. This changes once Pinterest approves the app.</p>}
              {pins.map((a) => {
                const list = boards[a.id];
                return (
                  <div key={a.id} className="stack" style={{ gap: 6 }}>
                    <label className="field" style={{ margin: 0 }}>Board for {a.name}
                      {list === null || list === undefined ? <span className="muted" style={{ fontSize: 13 }}>Loading boards…</span>
                        : typeof list === "string" ? <span className="error" style={{ fontSize: 13 }}>{list}</span>
                        : (
                          <select className="input" value={board[a.id] ?? ""} onChange={(e) => setBoard({ ...board, [a.id]: e.target.value })}>
                            {list.map((b) => <option key={b.id} value={b.id}>{b.name}{b.privacy === "secret" ? " (secret)" : ""}</option>)}
                            <option value={NEW_BOARD}>+ New board…</option>
                          </select>
                        )}
                    </label>
                    {Array.isArray(list) && board[a.id] === NEW_BOARD && (
                      <div className="row" style={{ gap: 8 }}>
                        <input className="input" style={{ flex: "1 1 200px", width: "auto" }} placeholder="New board name" maxLength={180} value={newBoard[a.id] ?? ""} onChange={(e) => setNewBoard({ ...newBoard, [a.id]: e.target.value })} aria-label={`New board for ${a.name}`} />
                        <button type="button" className="btn sm" disabled={!newBoard[a.id]?.trim()} onClick={async () => {
                          setError("");
                          try {
                            const b = await createBoard(w.id, a.id, newBoard[a.id].trim());
                            setBoards({ ...boards, [a.id]: [...list, b].sort((x, y) => x.name.localeCompare(y.name)) });
                            setBoard({ ...board, [a.id]: b.id });
                            setNewBoard({ ...newBoard, [a.id]: "" });
                          } catch (e) { setError((e as Error).message); }
                        }}>Create board</button>
                      </div>
                    )}
                  </div>
                );
              })}
              <label className="field">Pin title (optional)
                <input className="input" value={pinTitle} maxLength={PIN_TITLE_MAX} onChange={(e) => setPinTitle(e.target.value)} placeholder="A short, searchable title" />
                <small>{pinTitle.length} of {PIN_TITLE_MAX} characters</small>
              </label>
              <label className="field">Link (optional)
                <input className="input" type="url" inputMode="url" value={pinLink} onChange={(e) => setPinLink(e.target.value)} placeholder="https://your-site.com/page" />
                <small>Where people go when they tap the Pin.</small>
              </label>
              {!video && (
                <label className="field">Alt text (optional)
                  <input className="input" value={pinAlt} maxLength={500} onChange={(e) => setPinAlt(e.target.value)} placeholder="Describe the image for people who can't see it" />
                </label>
              )}
              {!video && (
                <AiAltButton workspaceId={w.id} mediaId={image?.id} network="pinterest" postText={text} onUse={setPinAlt} />
              )}
            </div>
          )}

          {hasTT && (
            <TikTokSettings accounts={toks} creators={creators} options={tt} onChange={setTt} audited={!!available?.tiktokAudited} photo={!video} />
          )}

          <TemplatePicker workspaceId={w.id} text={text} accountIds={chosen} onApply={applyTemplate} startWith={tplFromLink} />
          <label className="field">{hasYT || hasPin ? "Description" : hasTT ? (video ? "Caption" : "Description") : "Text"}
            <textarea ref={textRef} rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you want to say?" />
            <small>{textLength(text, hasX ? "x" : hasBS ? "bluesky" : undefined).toLocaleString()} characters{hasX ? " as X counts them (a link is 23)" : ""}{(() => {
              const tight = picked.filter((a) => !ownTexts[a.network]).reduce<null | { n: string; max: number }>((m, a) => (limitOf(a) < (m?.max ?? Infinity) ? { n: a.network === "mastodon" ? a.username : NETWORK_LABEL[a.network], max: limitOf(a) } : m), null);
              return tight && tight.max < 10000 ? ` · ${tight.n} allows ${tight.max.toLocaleString()}` : "";
            })()}</small>
          </label>
          <SnippetPicker workspaceId={w.id} text={text} onText={(t) => setText(t)} textarea={textRef} accountIds={chosen} />
          <SampleHelp text={text} onUse={setText} />

          <AiCaption workspaceId={w.id} text={text} networks={pickedNets} variants startBrief={aiBrief} onUse={setText} onUseFor={(n, t) => setTexts((x) => ({ ...x, [n]: t }))} />
          <ComposeAiTools workspaceId={w.id} text={text} networks={pickedNets} onText={setText} />
          <TrackLinks workspaceId={w.id} text={text} onText={setText} />

          {pickedNets.filter((n) => texts[n] !== undefined).map((n) => {
            const t = texts[n] ?? "";
            const over = textLength(t, n) > LIMIT[n];
            return (
              <label key={n} className="field own-text">
                <span className="row between"><span>Text for {NETWORK_LABEL[n]} only</span><button type="button" className="btn sm" onClick={() => setTexts(({ [n]: _drop, ...rest }) => rest)}>Use the main text</button></span>
                <textarea rows={3} value={t} onChange={(e) => setTexts((x) => ({ ...x, [n]: e.target.value }))} />
                <small className={over ? "error" : undefined}>{textLength(t, n).toLocaleString()} / {LIMIT[n].toLocaleString()}{n === "x" ? " as X counts them" : ""}{over ? `. Too long for ${NETWORK_LABEL[n]}.` : ""}</small>
              </label>
            );
          })}

          <FirstCommentField value={firstComment} onChange={setFirstComment} accounts={picked} on={available?.firstComment} xReplyPrice={xReplyPrice} />

          <div className="stack" style={{ gap: 8 }}>
            <span className="label">{hasYT ? "Thumbnail (optional)" : video ? "Cover image (optional)" : isCarousel ? `Images · ${images.length} of ${MAX_IMAGES}` : "Images"}</span>
            {doc ? (
              <small className="muted">This post has a PDF for LinkedIn. Remove the PDF to add images instead.</small>
            ) : single || images.length <= 1 ? (image ? (
              <div className="row"><img src={image.preview} alt="Chosen image" style={{ width: 96, height: 96, objectFit: "cover", border: "2px solid var(--rule)" }} /><button type="button" className="btn sm" onClick={() => setImage(null)}>Remove image</button>
                <button type="button" className="btn sm" onClick={() => setEditing(true)}>Edit image</button>
                {image.library ? <span className="badge teal">In your library</span> : <button type="button" className="btn sm" onClick={() => keepInLibrary(image.id, "image")}>Save to library</button>}
              </div>
            ) : null) : (
              <MediaStrip items={images} onChange={setImages} onKeep={(id) => keepInLibrary(id, "image")} over={pickedNets.length && mostTaken < images.length ? mostTaken : 0} />
            )}
            {!doc && (single ? !image : images.length < MAX_IMAGES) && (
              <div className="row" style={{ gap: 8 }}>
                <label className="btn" style={{ alignSelf: "flex-start" }}>
                  {uploading ? "Uploading…" : hasYT ? "Add a thumbnail" : video ? "Add a cover image" : images.length ? "Add more images" : "Add images"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple={!single} hidden disabled={uploading} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; onFiles(f); }} />
                </label>
                <button type="button" className="btn" onClick={() => setLibPick("image")} disabled={uploading}>From library</button>
              </div>
            )}
            {mediaNote && <p className="notice" role="status" style={{ margin: 0 }}>{mediaNote}</p>}
            {libNote && <p className="notice ok" role="status" style={{ margin: 0 }}>{libNote}</p>}
            {!image && !uploading && !doc && <AiImageButton workspaceId={w.id} postText={text} onUse={(img) => addImages([img])} />}
            {isCarousel && pickedNets.length > 0 && (
              <div className="net-fit" aria-label="What each network shows">
                {pickedNets.map((n) => {
                  const lim = imageLimit(n), over = !!IMAGE_LIMITS[n] && images.length > lim;
                  return <span key={n} className={over ? "over" : undefined}>{NETWORK_LABEL[n]}: {IMAGE_LIMITS[n] ? `${CAROUSEL_WORD[n]} of ${Math.min(images.length, lim)}${over ? ` (takes ${lim})` : ""}` : "first image"}</span>;
                })}
              </div>
            )}
            {overLimit.map((n) => <p key={n} className="notice" style={{ margin: 0 }}>{NETWORK_LABEL[n]} takes up to {imageLimit(n)} images in one post. Remove {images.length - imageLimit(n)}, or untick {NETWORK_LABEL[n]} and post to it separately.</p>)}
            {firstOnly.length > 0 && <small className="muted">{firstOnly.map((n) => NETWORK_LABEL[n]).join(" and ")} {firstOnly.length === 1 ? "shows" : "show"} one image, so {firstOnly.length === 1 ? "it gets" : "they get"} the first one (marked Cover).</small>}
            {!doc && <small className="muted">{hasYT
              ? `JPEG or PNG. We fit it to 16:9 (1280×720). Custom thumbnails need a verified YouTube channel; otherwise YouTube picks a frame.${hasPin ? " Pinterest uses it as the cover." : ""}`
              : video && igReel && !hasPin ? "JPEG or PNG. Instagram uses it as the Reel's cover (9:16 works best). Facebook and other networks pick a frame from the video."
              : wantsStory && !video ? "JPEG or PNG. Stories are 9:16, so tall images fill the screen; we keep them between 9:16 and 1.91:1."
              : video && !hasPin ? `${[hasTT && "TikTok", hasBS && "Bluesky", metaNets.length && "Facebook"].filter(Boolean).join(" and ") || "The network"} picks the cover from the video, so an image isn't needed.`
              : video ? `JPEG or PNG. Pinterest shows it before the video plays; without one, Pinterest picks a frame.${hasTT ? " TikTok picks its cover from the video." : ""}`
              : hasPin && picked.length === pins.length ? "JPEG or PNG. Tall images (2:3) do best on Pinterest; we keep them between 4:5 and 1.91:1 so they suit other networks too. 2 to 5 images make a carousel Pin."
              : `JPEG or PNG, up to ${MAX_IMAGES}. Add 2 or more for a carousel; drag them or use the arrows to change the order. We fit each to Instagram's shape (between 4:5 and 1.91:1), which suits Facebook and LinkedIn too.${isCarousel && picked.some((a) => a.network === "instagram") ? " Instagram crops every image in a carousel to the first one's shape." : ""}`}</small>}
          </div>

          {picked.some((a) => a.network === "linkedin") && !video && (!images.length || doc) && (
            <div className="stack" style={{ gap: 8 }}>
              <span className="label">LinkedIn document (PDF, optional)</span>
              {doc ? (
                <>
                  <div className="doc-file">
                    <span className="doc-icon" aria-hidden="true">PDF</span>
                    <span className="stack" style={{ gap: 0, minWidth: 0, flex: "1 1 180px" }}><b style={{ overflowWrap: "anywhere" }}>{doc.name}</b><span className="muted" style={{ fontSize: 13 }}>{doc.bytes >= 1024 ** 2 ? `${(doc.bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(doc.bytes / 1024))} KB`}</span></span>
                    <button type="button" className="btn sm" onClick={() => { setDoc(null); setDocTitle(""); }}>Remove PDF</button>
                  </div>
                  <label className="field" style={{ margin: 0 }}>Document title
                    <input className="input" value={docTitle} maxLength={DOC_TITLE_MAX} onChange={(e) => setDocTitle(e.target.value)} placeholder="Shown on the document in the feed" />
                    <small>{docTitle.length} of {DOC_TITLE_MAX} characters</small>
                  </label>
                  {docOthers.length > 0 && <p className="notice" style={{ margin: 0 }}>PDF documents go to LinkedIn only. Untick {docOthers.map((a) => a.name).join(", ")}, or remove the PDF.</p>}
                </>
              ) : (
                <label className="btn" style={{ alignSelf: "flex-start" }}>
                  {docUploading ? "Uploading…" : "Add a PDF"}
                  <input type="file" accept="application/pdf,.pdf" hidden disabled={docUploading} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; onPdf(f); }} />
                </label>
              )}
              <small className="muted">People swipe through the pages in the LinkedIn feed, which is great for guides and slide decks. PDF up to 30 MB and 300 pages. It goes to LinkedIn only, instead of images.</small>
            </div>
          )}

          {carouselCost && (
            <p className="notice" style={{ margin: 0 }} role="status">
              {doc ? "A LinkedIn document post" : "A carousel"} costs {carouselCost.each} more on each account that shows it{carouselCost.n > 1 ? `, ${carouselCost.total} for ${carouselCost.n} accounts` : ""}, on top of the post price. Charged only once it&apos;s published.
            </p>
          )}

          {hasX && image && !video && (
            <label className="field">Alt text for X (optional)
              <input className="input" value={xAlt} maxLength={X_ALT_MAX} onChange={(e) => setXAlt(e.target.value)} placeholder="Describe the image for people who can't see it" />
            </label>
          )}
          {hasX && image && !video && (
            <AiAltButton workspaceId={w.id} mediaId={image.id} network="x" postText={text} onUse={setXAlt} />
          )}

          {hasTh && (
            <div className="stack" style={{ gap: 12 }}>
              <span className="label">Threads</span>
              <label className="field" style={{ margin: 0 }}>Who can reply
                <select className="input" value={thReply} onChange={(e) => setThReply(e.target.value as ThreadsReplyControl)}>
                  {(Object.keys(THREADS_REPLY_LABEL) as ThreadsReplyControl[]).map((k) => <option key={k} value={k}>{THREADS_REPLY_LABEL[k]}</option>)}
                </select>
              </label>
              <label className="field" style={{ margin: 0 }}>Topic (optional)
                <input className="input" value={thTopic} maxLength={THREADS_TOPIC_MAX + 1} onChange={(e) => setThTopic(e.target.value)} placeholder="Baking" />
                <small className={badTopic ? "error" : undefined}>{badTopic ? "Up to 50 characters, without full stops or &." : "One topic per post helps people find it on Threads. Threads doesn't use hashtags."}</small>
              </label>
              {image && !video && (
                <label className="field" style={{ margin: 0 }}>Alt text for Threads (optional)
                  <input className="input" value={thAlt} maxLength={THREADS_ALT_MAX} onChange={(e) => setThAlt(e.target.value)} placeholder="Describe the image for people who can't see it" />
                </label>
              )}
              {image && !video && <AiAltButton workspaceId={w.id} mediaId={image.id} network="threads" postText={text} onUse={setThAlt} />}
              {!image && !video && (
                <label className="field" style={{ margin: 0 }}>Link preview (optional)
                  <input className="input" type="url" inputMode="url" value={thLink} onChange={(e) => setThLink(e.target.value)} placeholder="https://your-site.com/page" />
                  <small className={badThLink ? "error" : undefined}>{badThLink ? "The link must start with https://." : "Shows a card for this link under the text. Without it, Threads previews the first link in the text."}</small>
                </label>
              )}
            </div>
          )}

          {hasGb && <GbpSettings value={gb} onChange={setGb} text={gbText} />}
          {hasTg && <TelegramSettings value={tg} onChange={setTg} media={!!(image || video)} />}
          {hasMa && <MastodonSettings value={ma} onChange={setMa} media={video ? "video" : image ? "image" : null} workspaceId={w.id} imageId={image?.id} postText={text} />}
          {hasSc && <SnapchatSettings value={sc} onChange={setSc} video={!!video} />}
          {hasTu && <TumblrSettings value={tu} onChange={setTu} tags={tuTags} onTags={setTuTags} image={!!image && !video} workspaceId={w.id} imageId={image?.id} postText={text} />}

          {hasX && xCost && (
            <p className="notice" style={{ margin: 0 }} role="status">
              {xNoWallet
                ? <>X charges for every post, so posts to X are paid from your wallet. <Link href="/dashboard/settings#wallet">Add money to the wallet</Link> to post to X.</>
                : <>Posting to X costs {xCost.plain} a post, or {xCost.link} when the post has a link{xLink ? " (this one does)" : ""}, on top of the usual post price. {xs.length > 1 ? `For ${xs.length} X accounts that's ${xCost.total}. ` : ""}{xPrice?.contract ? "Billed on your contract." : `Paid from your wallet (${xCost.balance} now).`} Charged only once it&apos;s published.</>}
            </p>
          )}

          {postCost && (
            <p className="muted" style={{ margin: 0, fontSize: 13 }} role="status">
              Price per post: {postCost.list}{postCost.count > 1 ? `, ${postCost.total} for all ${postCost.count} accounts` : ""}.{" "}
              {postCost.freeOn.length ? `Free on ${postCost.freeOn.join(", ")}: ${postCost.freeOn.length === 1 ? "it still has" : "they still have"} free posts (X and video are charged from the first). ` : ""}
              Charged only once it&apos;s published. <Link className="link" href="/dashboard/settings#prices">All prices</Link>
            </p>
          )}

          {hasBS && (image || video) && (
            <label className="field">Alt text for Bluesky (optional)
              <input className="input" value={bsAlt} maxLength={BLUESKY_ALT_MAX} onChange={(e) => setBsAlt(e.target.value)} placeholder={`Describe the ${video ? "video" : "image"} for people who can't see it`} />
            </label>
          )}
          {hasBS && image && !video && (
            <AiAltButton workspaceId={w.id} mediaId={image.id} network="bluesky" postText={text} onUse={setBsAlt} />
          )}

          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
            <legend className="label" style={{ marginBottom: 8 }}>When</legend>
            <div className="seg" role="group" aria-label="When">
              <button type="button" aria-pressed={when === "now"} onClick={() => setWhen("now")}>Post now</button>
              <button type="button" aria-pressed={when === "later"} onClick={() => setWhen("later")}>Schedule</button>
            </div>
            {when === "later" && <label className="field" style={{ maxWidth: 280 }}>Date and time<input type="datetime-local" value={at} min={localInput(new Date())} onChange={(e) => setAt(e.target.value)} required /></label>}
            <BestTimes workspaceId={w.id} accountIds={pickedIds} value={when === "later" ? new Date(at) : null} onPick={(d) => { setWhen("later"); setAt(localInput(d)); }} />
          </fieldset>

          {metaIssues.map((m) => <p key={m} className="notice">{m}</p>)}
          {needsVideo && !uploadingVideo && <p className="notice">YouTube posts need a video.</p>}
          {needsTitle && <p className="notice">Give the video a title.</p>}
          {needsPinMedia && <p className="notice">Pins need an image or a video.</p>}
          {needsTTMedia && <p className="notice">TikTok posts need a video or a photo.</p>}
          {needsScMedia && <p className="notice">Snapchat posts need an image or a video.</p>}
          {scProblem && !needsScMedia && <p className="notice">{scProblem}</p>}
          {badScLink && <p className="notice">The Snapchat link must start with https://.</p>}
          {ttProblem && <p className="notice">{ttProblem}</p>}
          {gbProblem && <p className="notice">{gbProblem}</p>}
          {needsBoard && !needsPinMedia && <p className="notice">Pick a board for each Pinterest account.</p>}
          {badLink && <p className="notice">The Pin&apos;s link must start with https://.</p>}
          {tooLong && <p className="notice">Too long for {tooLong.network === "mastodon" ? tooLong.username : NETWORK_LABEL[tooLong.network]}{tooLong.network === "telegram" && (image || video) ? ` (with an image or video, Telegram allows ${TELEGRAM_CAPTION_MAX.toLocaleString()} characters)` : ""}.</p>}
          <WalletNudge workspaceId={w.id} manager={w.role === "owner" || w.role === "admin"} />
          {error && <p className="error" role="alert">{error}{needMoney && <> <Link className="link" href="/dashboard/settings#wallet">Add money to the wallet</Link></>}</p>}
          <ApprovalNotice need={need} role={w.role} approveNow={approveNow} onApproveNow={setApproveNow} />
          {hasTT && <small className="muted">{tiktokDeclaration(tt)}</small>}
          <div className="row">
            <button className="btn primary lg" title={ttProblem || undefined} disabled={busy || uploading || uploadingVideo || !picked.length || needsImage || needsVideo || needsTitle || needsPinMedia || needsBoard || badPinVideo || badLink || needsTTMedia || badTTVideo || badBSVideo || bigBSVideo || longBSVideo || badXVideo || bigXVideo || badThVideo || bigThVideo || longThVideo || badTopic || badThLink || !!gbProblem || badTgVideo || bigTgVideo || badMaVideo || !!bigMaVideo || badTuVideo || bigTuVideo || tooManyTags || needsScMedia || badScVideo || bigScVideo || lenScVideo || badScLink || !!scProblem || docUploading || overLimit.length > 0 || docOthers.length > 0 || xNoWallet || !!ttProblem || !!tooLong || !!fcProblem || (!text.trim() && !image && !video && !doc)}>
              {busy ? (waits ? "Sending for approval…" : when === "now" ? "Publishing…" : "Scheduling…") : !picked.length ? "Choose accounts first" : waits ? `Send for approval (${picked.length} account${picked.length === 1 ? "" : "s"})` : when === "now" ? `Publish to ${picked.length} account${picked.length === 1 ? "" : "s"}` : `Schedule for ${picked.length} account${picked.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>

        <aside className="stack" aria-label="Preview">
          <span className="label">Preview{first && firstKind !== "feed" ? ` · ${netLabel({ [first.network]: { kind: firstKind } }, first.network)}` : ""}</span>
          {first && firstKind !== "feed" ? (
            <div className={`phone-preview ${firstKind}`}>
              {video ? <video src={video.preview} poster={image?.preview} autoPlay muted playsInline loop />
                : image ? <img src={image.preview} alt="" />
                : <span className="pp-empty">{firstKind === "reel" ? "Add a video" : "Add an image or a video"}</span>}
              <div className="pp-top"><Avatar src={first.pictureUrl} name={first.name} size={26} /><b>{first.network === "instagram" && first.username ? first.username : first.name}</b>{firstKind === "reel" && <span className="pp-tag">Reel</span>}</div>
              {firstKind === "reel" && textOn(first.network) && <p className="pp-cap">{textOn(first.network)}</p>}
            </div>
          ) : (
          <div className="preview">
            <div className="ph">{first && <Avatar src={first.pictureUrl} name={first.name} size={28} />}{first ? (first.network === "instagram" && first.username ? first.username : first.name) : "Your account"}</div>
            {video ? <video className="media" src={video.preview} poster={image?.preview} controls muted playsInline style={{ background: "#000", display: "block", width: "100%", maxWidth: "100%", maxHeight: 460, objectFit: "contain" }} />
              : doc ? <DocumentPreview title={docTitle} name={doc.name} bytes={doc.bytes} />
              : isCarousel && (!first || imageLimit(first.network) > 1) ? <CarouselPreview images={images.slice(0, first ? imageLimit(first.network) : MAX_IMAGES).map((m) => m.preview)} />
              : image && <img className="media" src={image.preview} alt="" />}
            {video && hasYT && <p><b>{title || "Video title"}{short && !/#shorts/i.test(title) ? " #Shorts" : ""}</b></p>}
            {hasPin && (!hasYT || !video) && pinTitle && <p><b>{pinTitle}</b></p>}
            {hasTT && !video && tt.title && <p><b>{tt.title}</b></p>}
            <p style={{ whiteSpace: "pre-wrap" }}>{(first ? textOn(first.network) : text) || <span className="muted">{video ? "Your description appears here." : "Your text appears here."}</span>}</p>
            {fcText && first && fcAccounts.includes(first) && (
              <div className="preview-comment">
                <span className="label">{first && FIRST_COMMENT_AS_REPLY.includes(first.network) ? "Your reply" : "First comment"}</span>
                <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{fcText}</p>
              </div>
            )}
          </div>
          )}
          {first && firstKind === "story" && <small className="muted">Stories don&apos;t show text (it still goes to your other networks). They stay up for 24 hours.</small>}
        </aside>
      </form>
      {editing && image && (
        <LazyImageEditor workspaceId={w.id} src={image.preview} name="Post image" place={{ portfolioId: pf?.id ?? null }}
          start={hasYT ? "wide" : suggestShape([...new Set(picked.map((a) => a.network))])}
          hint={picked.length ? `This post goes to ${[...new Set(picked.map((a) => NETWORK_LABEL[a.network]))].join(", ")}.` : undefined}
          onClose={() => setEditing(false)}
          onSaved={async (it) => { setEditing(false); await pickLibraryItem(it, true); setLibNote(`Saved your edited copy "${it.name}" in the media library and put it in this post.`); }} />
      )}
      {libPick && <LibraryPicker workspaceId={w.id} kind={libPick} busy={libBusy} onPick={pickLibraryItem} onClose={() => setLibPick(null)} />}
    </>
  );
}
