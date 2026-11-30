"use client";
// Which countries' holidays and which kinds of day show on the Calendar. Saved for the whole
// workspace; owners, admins and editors can change it.
import { useEffect, useRef, useState } from "react";
import { CATEGORY_ICON, flag, saveDayPrefs, type Category, type DayPrefs } from "@/lib/specialDays";

type Props = {
  workspaceId: string; canEdit: boolean; prefs: DayPrefs;
  countries: Record<string, string>; categories: Record<Category, string>;
  onClose: () => void; onSaved: (msg: string) => void;
};

export function DayFilters({ workspaceId, canEdit, prefs, countries, categories, onClose, onSaved }: Props) {
  const [cs, setCs] = useState<string[]>(prefs.countries);
  const [cats, setCats] = useState<Category[]>(prefs.categories);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const save = async () => {
    setBusy(true); setError("");
    try { await saveDayPrefs(workspaceId, { countries: cs, categories: cats }); onSaved("Saved. Everyone in your team sees these days."); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <button className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <aside className="drawer cal-drawer" role="dialog" aria-modal="true" aria-labelledby="day-filters-h">
        <div className="row between">
          <h2 id="day-filters-h" style={{ fontSize: 22, textTransform: "uppercase", fontStretch: "125%" }}>Special days</h2>
          <button ref={closeRef} className="btn sm" onClick={onClose}>Close</button>
        </div>
        <p className="muted" style={{ margin: 0 }}>Holidays, festivals and special days to plan posts around, with ideas for each. Free. Days marked around the world always show.</p>

        <fieldset className="sd-set" disabled={!canEdit}>
          <legend className="label">Countries</legend>
          <div className="sd-grid">
            {Object.entries(countries).map(([code, name]) => (
              <label key={code} className="check"><input type="checkbox" checked={cs.includes(code)} onChange={() => setCs((l) => flip(l, code))} /> <span aria-hidden="true">{flag(code)}</span> {name}</label>
            ))}
          </div>
        </fieldset>
        <fieldset className="sd-set" disabled={!canEdit}>
          <legend className="label">Kinds of day</legend>
          <div className="sd-grid">
            {(Object.entries(categories) as [Category, string][]).map(([id, label]) => (
              <label key={id} className="check"><input type="checkbox" checked={cats.includes(id)} onChange={() => setCats((l) => flip(l, id))} /> <span aria-hidden="true">{CATEGORY_ICON[id]}</span> {label}</label>
            ))}
          </div>
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row" style={{ gap: 8, marginTop: "auto", paddingTop: 12, borderTop: "1px solid var(--line)" }}>
          {canEdit ? <button className="btn primary" disabled={busy || !cats.length} onClick={save}>{busy ? "Saving…" : "Save for my team"}</button>
            : <small className="muted">Owners, admins and editors can change these.</small>}
          {canEdit && !cats.length && <small className="error">Pick at least one kind of day.</small>}
        </div>
      </aside>
    </>
  );
}
