"use client";

import { useEffect } from "react";
import type { RunFilters } from "../lib/match";
import { SAFETY_ICON, SAFETY_LABEL, type SafetyTag } from "../lib/safety";
import { RUN_TYPE_LABEL, type RunType } from "../lib/types";
import { Icon } from "./Icon";

const WEEKDAYS = [
  { v: 1, l: "Lun" },
  { v: 2, l: "Mar" },
  { v: 3, l: "Mer" },
  { v: 4, l: "Gio" },
  { v: 5, l: "Ven" },
  { v: 6, l: "Sab" },
  { v: 0, l: "Dom" },
];
const TIMES = [
  { v: "mattina", l: "Mattina" },
  { v: "pranzo", l: "Pranzo" },
  { v: "sera", l: "Sera" },
] as const;
const AREAS = [
  { v: "milano", l: "Milano" },
  { v: "hinterland", l: "Comuni vicini" },
] as const;
const DISTANCES = [3, 5, 8, 15];

function toggle<T>(list: T[] | undefined, v: T): T[] {
  const l = list ?? [];
  return l.includes(v) ? l.filter((x) => x !== v) : [...l, v];
}

/** Pannello "Filtri" che sale dal basso, con i filtri meno usati. */
export function FilterSheet({
  value,
  onChange,
  onClose,
  resultCount,
  hasProfile,
}: {
  value: RunFilters;
  onChange: (f: RunFilters) => void;
  onClose: () => void;
  resultCount: number;
  hasProfile: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const set = (patch: Partial<RunFilters>) => onChange({ ...value, ...patch });

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Filtri" onClick={(e) => e.stopPropagation()}>
        <div className="grip" />
        <div className="sheet-head">
          <h2>Filtri</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Chiudi">
            <Icon name="close" />
          </button>
        </div>

        <h3>Tipo di allenamento</h3>
        <div className="chips wrap">
          {(Object.keys(RUN_TYPE_LABEL) as RunType[]).map((t) => (
            <button key={t} className={`chip ${value.types?.includes(t) ? "on" : ""}`} onClick={() => set({ types: toggle(value.types, t) })}>
              {RUN_TYPE_LABEL[t]}
            </button>
          ))}
        </div>

        <h3>Giorno</h3>
        <div className="chips wrap">
          {WEEKDAYS.map((d) => (
            <button key={d.v} className={`chip ${value.weekdays?.includes(d.v) ? "on" : ""}`} onClick={() => set({ weekdays: toggle(value.weekdays, d.v) })}>
              {d.l}
            </button>
          ))}
        </div>

        <h3>Orario</h3>
        <div className="chips wrap">
          {TIMES.map((t) => (
            <button key={t.v} className={`chip ${value.timeOfDay === t.v ? "on" : ""}`} onClick={() => set({ timeOfDay: value.timeOfDay === t.v ? undefined : t.v })}>
              {t.l}
            </button>
          ))}
        </div>

        <h3>Zona</h3>
        <div className="chips wrap">
          {AREAS.map((a) => (
            <button key={a.v} className={`chip ${value.area === a.v ? "on" : ""}`} onClick={() => set({ area: value.area === a.v ? undefined : a.v })}>
              {a.l}
            </button>
          ))}
        </div>

        {hasProfile && (
          <>
            <h3>Distanza da casa</h3>
            <div className="chips wrap">
              {DISTANCES.map((d) => (
                <button
                  key={d}
                  className={`chip ${value.maxDistanceFromHome === d ? "on" : ""}`}
                  onClick={() => set({ maxDistanceFromHome: value.maxDistanceFromHome === d ? undefined : d })}
                >
                  Entro {d} km
                </button>
              ))}
            </div>
          </>
        )}

        <h3>Sicurezza e fiducia</h3>
        <div className="chips wrap">
          {(["beginner", "noDrop", "womenOnly"] as SafetyTag[]).map((t) => (
            <button key={t} className={`chip ${value.safety?.includes(t) ? "on" : ""}`} onClick={() => set({ safety: toggle(value.safety, t) })}>
              <Icon name={SAFETY_ICON[t]} size={15} /> {SAFETY_LABEL[t]}
            </button>
          ))}
        </div>

        <h3>Altro</h3>
        <label className="check">
          <input type="checkbox" checked={!!value.includeFull} onChange={(e) => set({ includeFull: e.target.checked || undefined })} />
          Mostra anche le uscite al completo
        </label>

        <div className="sheet-foot">
          <button className="btn" onClick={() => onChange({})}>
            Azzera
          </button>
          <button className="btn btn-primary" onClick={onClose}>
            {resultCount === 1 ? "Mostra 1 uscita" : `Mostra ${resultCount} uscite`}
          </button>
        </div>
      </div>
    </div>
  );
}
