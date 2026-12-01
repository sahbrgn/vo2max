"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "../components/AppState";
import { RunCard } from "../components/RunCard";
import { filterRuns, recommendRuns, type RunFilters } from "../lib/match";
import { getNeighborhood } from "../lib/milano";
import { formatPace } from "../lib/pace";
import { RUN_TYPE_LABEL, type RunType } from "../lib/types";

const WEEKDAYS = [
  { v: 1, l: "Lun" },
  { v: 2, l: "Mar" },
  { v: 3, l: "Mer" },
  { v: 4, l: "Gio" },
  { v: 5, l: "Ven" },
  { v: 6, l: "Sab" },
  { v: 0, l: "Dom" },
];

const DISTANCES = [
  { v: undefined, l: "Ovunque" },
  { v: 3, l: "3 km" },
  { v: 5, l: "5 km" },
  { v: 8, l: "8 km" },
  { v: 15, l: "15 km" },
];

const AREAS = [
  { v: undefined, l: "Tutte" },
  { v: "milano", l: "Milano" },
  { v: "hinterland", l: "Comuni vicini" },
] as const;

function toggle<T>(list: T[] | undefined, v: T): T[] {
  const l = list ?? [];
  return l.includes(v) ? l.filter((x) => x !== v) : [...l, v];
}

export default function HomePage() {
  const { runs, me, loggedIn, loading, error } = useApp();
  const [filters, setFilters] = useState<RunFilters>({});

  const list = useMemo(() => filterRuns(runs, filters, me), [runs, filters, me]);
  const recommended = useMemo(() => (me ? recommendRuns(runs, me) : []), [runs, me]);
  const mine = useMemo(
    () => (me ? filterRuns(runs, { includeFull: true }, me).filter((r) => r.participants.includes(me.id)) : []),
    [runs, me],
  );

  if (loading) return <p className="muted">Caricamento…</p>;
  if (error) return <p className="error-text">{error}</p>;

  const activeFilters =
    (filters.types?.length ?? 0) +
    (filters.weekdays?.length ?? 0) +
    (filters.timeOfDay ? 1 : 0) +
    (filters.area ? 1 : 0) +
    (filters.maxDistanceFromHome ? 1 : 0) +
    (filters.onlyCompatible ? 1 : 0) +
    (filters.includeFull ? 1 : 0);

  return (
    <>
      {!me ? (
        <section className="hero">
          <h1>Non correre il lungo da solo.</h1>
          <p>
            Trova runner con il tuo ritmo e uscite di gruppo vicino a casa, dall&apos;alzaia del Naviglio
            all&apos;Idroscalo.
          </p>
          <Link href="/profilo" className="btn btn-primary">
            {loggedIn ? "Completa il tuo profilo" : "Inizia: bastano email e ritmo"}
          </Link>
          <p className="muted small">Ti chiediamo solo ritmo e zona (quartiere o comune): servono a trovare il gruppo giusto per te.</p>
        </section>
      ) : (
        <section className="welcome">
          <h1>Ciao {me.name.split(" ")[0]} 👋</h1>
          <p className="muted">
            Facile {formatPace(me.easyPace)}/km · Maratona {formatPace(me.marathonPace)}/km ·{" "}
            {getNeighborhood(me.neighborhood)?.name}
          </p>
        </section>
      )}

      {mine.length > 0 && (
        <section>
          <h2>Le tue prossime uscite</h2>
          <div className="grid">
            {mine.map((r) => (
              <RunCard key={r.id} run={r} me={me} />
            ))}
          </div>
        </section>
      )}

      {recommended.length > 0 && (
        <section>
          <h2>Consigliate per te</h2>
          <p className="muted small">Gruppi con il tuo ritmo, i più vicini a casa.</p>
          <div className="grid">
            {recommended.map((r) => (
              <RunCard key={r.id} run={r} me={me} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>Tutte le uscite</h2>
          {activeFilters > 0 && (
            <button className="btn-link" onClick={() => setFilters({})}>
              Azzera filtri ({activeFilters})
            </button>
          )}
        </div>

        <div className="filters card">
          <div className="filter-row">
            <span className="filter-label">Tipo</span>
            {(Object.keys(RUN_TYPE_LABEL) as RunType[]).map((t) => (
              <button
                key={t}
                className={`chip ${filters.types?.includes(t) ? "on" : ""}`}
                onClick={() => setFilters((f) => ({ ...f, types: toggle(f.types, t) }))}
              >
                {RUN_TYPE_LABEL[t]}
              </button>
            ))}
          </div>
          <div className="filter-row">
            <span className="filter-label">Giorno</span>
            {WEEKDAYS.map((d) => (
              <button
                key={d.v}
                className={`chip ${filters.weekdays?.includes(d.v) ? "on" : ""}`}
                onClick={() => setFilters((f) => ({ ...f, weekdays: toggle(f.weekdays, d.v) }))}
              >
                {d.l}
              </button>
            ))}
          </div>
          <div className="filter-row">
            <span className="filter-label">Orario</span>
            {(["mattina", "pranzo", "sera"] as const).map((t) => (
              <button
                key={t}
                className={`chip ${filters.timeOfDay === t ? "on" : ""}`}
                onClick={() => setFilters((f) => ({ ...f, timeOfDay: f.timeOfDay === t ? undefined : t }))}
              >
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
          <div className="filter-row">
            <span className="filter-label">Zona</span>
            {AREAS.map((a) => (
              <button
                key={a.l}
                className={`chip ${filters.area === a.v ? "on" : ""}`}
                onClick={() => setFilters((f) => ({ ...f, area: a.v }))}
              >
                {a.l}
              </button>
            ))}
          </div>
          {me && (
            <>
              <div className="filter-row">
                <span className="filter-label">Da casa</span>
                {DISTANCES.map((d) => (
                  <button
                    key={d.l}
                    className={`chip ${filters.maxDistanceFromHome === d.v ? "on" : ""}`}
                    onClick={() => setFilters((f) => ({ ...f, maxDistanceFromHome: d.v }))}
                  >
                    {d.l}
                  </button>
                ))}
              </div>
              <div className="filter-row">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!filters.onlyCompatible}
                    onChange={(e) => setFilters((f) => ({ ...f, onlyCompatible: e.target.checked }))}
                  />
                  Solo gruppi con il mio ritmo
                </label>
              </div>
            </>
          )}
          <div className="filter-row">
            <label className="check">
              <input
                type="checkbox"
                checked={!!filters.includeFull}
                onChange={(e) => setFilters((f) => ({ ...f, includeFull: e.target.checked }))}
              />
              Mostra anche le uscite al completo
            </label>
          </div>
        </div>

        {list.length === 0 ? (
          <div className="empty card">
            <p>Nessuna uscita con questi filtri.</p>
            <Link href="/nuova" className="btn btn-primary">
              Organizzala tu
            </Link>
          </div>
        ) : (
          <div className="grid">
            {list.map((r) => (
              <RunCard key={r.id} run={r} me={me} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
