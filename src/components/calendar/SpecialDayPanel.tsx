"use client";
// One holiday, festival or special day: what it is, where it's marked, and post ideas.
// "Use this idea" starts a post in Compose with the idea and the day's hashtags, at the day's best
// hour. "Write with AI" (only when the AI writer is switched on) opens Compose with the AI writer
// ready and a brief about the day filled in; the price shows there before anything is charged.
import { useEffect, useRef } from "react";
import { composeUrl, fmtDayLong, saveDraft } from "@/lib/calendar";
import { CATEGORY_ICON, CATEGORY_SHORT, aiBriefFor, flag, ideaDraft, type SpecialDay } from "@/lib/specialDays";
import { hasAi, Spark, useAiView } from "@/components/AiCaption";

type Props = {
  day: SpecialDay; workspaceId: string; canEdit: boolean; countries: Record<string, string>;
  /** When a post for this day would go out, or null when the day has passed. */
  at: Date | null; portfolioId?: string;
  onClose: () => void;
};

export function SpecialDayPanel({ day, workspaceId, canEdit, countries, at, portfolioId, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const ai = useAiView(workspaceId);
  const canAi = canEdit && hasAi(ai, "write");
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); before?.focus?.(); };
  }, [onClose]);

  const date = new Date(`${day.date}T12:00:00`);
  const start = (text: string, aiBrief?: string) => {
    saveDraft({ text, accountIds: [], at: at?.toISOString(), aiBrief });
    window.location.assign(composeUrl(at ?? undefined, portfolioId, true));
  };
  const where = day.countries.includes("*") ? ["*"] : day.countries;

  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer cal-drawer" role="dialog" aria-modal="true" aria-labelledby="day-panel-h">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div className="stack" style={{ gap: 6 }}>
            <span className="row" style={{ gap: 8 }}><span className={`badge sd-badge sd-${day.category}`}>{CATEGORY_ICON[day.category]} {CATEGORY_SHORT[day.category]}</span></span>
            <h2 id="day-panel-h" style={{ fontSize: 22, textTransform: "uppercase", fontStretch: "125%" }}>{day.name}<br /><span className="accent">{fmtDayLong(date)}</span></h2>
          </div>
          <button ref={closeRef} className="btn sm" onClick={onClose}>Close <span className="mono" style={{ fontSize: 11 }}>Esc</span></button>
        </div>

        {day.blurb && <p style={{ margin: 0 }}>{day.blurb}</p>}
        <p className="sd-where" aria-label="Marked in">
          {where.map((c) => <span key={c} className="sd-flag" title={c === "*" ? "Worldwide" : countries[c] ?? c}><span aria-hidden="true">{flag(c)}</span> {c === "*" ? "Worldwide" : countries[c] ?? c}</span>)}
        </p>
        {day.approx && <p className="notice" style={{ margin: 0, fontSize: 14 }}>The date can move by a day, depending on the moon or local announcements. Check before you schedule.</p>}

        <section className="stack" style={{ gap: 10 }}>
          <span className="label">Post ideas</span>
          <ol className="sd-ideas">
            {day.ideas.map((idea, i) => (
              <li key={i}>
                <p style={{ margin: 0 }}>{idea}</p>
                {canEdit && (
                  <div className="row" style={{ gap: 8 }}>
                    <button className="btn sm" onClick={() => start(ideaDraft(day, idea))}>Use this idea</button>
                    {canAi && <button className="btn sm ai-open" onClick={() => start("", aiBriefFor(day, idea))}><Spark /> Write with AI</button>}
                  </div>
                )}
              </li>
            ))}
          </ol>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Hashtags: <span className="mono">{day.tags}</span></p>
        </section>

        {canEdit && (
          <div className="stack" style={{ gap: 6, marginTop: "auto", paddingTop: 12, borderTop: "1px solid var(--line)" }}>
            <div className="row" style={{ gap: 8 }}>
              {canAi && <button className="btn primary ai-open" onClick={() => start("", aiBriefFor(day))}><Spark /> Write a post with AI</button>}
              <button className={`btn${canAi ? "" : " primary"}`} onClick={() => start(`${day.name}\n\n${day.tags}`)}>Write a post</button>
            </div>
            <small className="muted">
              {at ? `Starts a post for ${fmtDayLong(at)}, ${at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}. You can change the time in Compose.` : "This day has passed, so the post won't have a time set."}
              {canAi && " AI shows its price in AI credits before it writes anything."}
            </small>
          </div>
        )}
      </aside>
    </>
  );
}
