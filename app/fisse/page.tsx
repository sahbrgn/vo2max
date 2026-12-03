"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useApp } from "../../components/AppState";
import { FixedRunCard } from "../../components/FixedRuns";
import { Icon } from "../../components/Icon";
import { fixedRuns } from "../../lib/series";

const DAYS = ["", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

/** Le uscite fisse del club: ogni settimana, stesso posto, stessa ora. */
export default function FixedRunsPage() {
  const { runs, me, loading, error } = useApp();
  const list = useMemo(() => fixedRuns(runs), [runs]);
  const days = [...new Set(list.map((f) => f.weekday))];

  if (loading) return <p className="muted">Caricamento…</p>;
  if (error) return <p className="error-text">{error}</p>;

  return (
    <>
      <div className="topbar">
        <Link href="/" className="icon-btn" aria-label="Indietro">
          <Icon name="back" size={20} />
        </Link>
      </div>
      <header className="hello">
        <h1>Uscite fisse</h1>
        <p className="small">Ogni settimana, stesso posto, stessa ora. Iscriviti una volta per tutte.</p>
      </header>
      {list.length === 0 ? (
        <div className="card empty">
          <p className="flush">Nessuna uscita fissa, per ora.</p>
          <Link href="/nuova" className="btn btn-primary">
            Crea un&apos;uscita settimanale
          </Link>
        </div>
      ) : (
        days.map((d) => (
          <div key={d}>
            <div className="day-head">
              <strong>{DAYS[d]}</strong>
            </div>
            <div className="stack">
              {list
                .filter((f) => f.weekday === d)
                .map((f) => (
                  <FixedRunCard key={f.seriesId} f={f} me={me} />
                ))}
            </div>
          </div>
        ))
      )}
    </>
  );
}
