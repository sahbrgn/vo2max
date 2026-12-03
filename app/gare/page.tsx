"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "../../components/AppState";
import { Avatar } from "../../components/Avatar";
import { DreamButton } from "../../components/DreamButton";
import {
  DISTANCE_LABEL,
  DREAMS,
  fmtKm,
  offers,
  preparing,
  prepRuns,
  raceCountdown,
  upcomingRaces,
  type DistanceKind,
  type Dream,
} from "../../lib/dreams";
import { TZ } from "../../lib/time";

const FILTERS: (DistanceKind | "tutte")[] = ["tutte", "5", "10", "mezza", "maratona"];

export default function RacesPage() {
  const { me, runners, runs, raceGoers, loading } = useApp();
  const [filter, setFilter] = useState<DistanceKind | "tutte">("tutte");
  if (loading) return <p className="muted">Caricamento…</p>;

  const races = upcomingRaces().filter((d) => filter === "tutte" || offers(d, filter));
  const months: { key: string; label: string; races: Dream[] }[] = [];
  for (const r of races) {
    const date = new Date(`${r.date}T12:00:00Z`);
    const key = r.date!.slice(0, 7);
    const label = date.toLocaleDateString("it-IT", { timeZone: TZ, month: "long", year: "numeric" });
    let m = months.find((x) => x.key === key);
    if (!m) months.push((m = { key, label: label.charAt(0).toUpperCase() + label.slice(1), races: [] }));
    m.races.push(r);
  }

  const card = (d: Dream) => {
    const people = preparing(d.id, runners.values());
    const prep = prepRuns(d.id, runs).length;
    const going = raceGoers.filter((g) => g.raceId === d.id).length;
    const date = d.date ? new Date(`${d.date}T12:00:00Z`) : null;
    const mine = me?.dreamId === d.id;
    return (
      <div key={d.id} className={`card race-card ${mine ? "is-mine" : ""}`}>
        <Link href={`/gare/${d.id}`} className="race-link">
          {date ? (
            <span className="race-date">
              <b>{d.confirmed ? date.toLocaleDateString("it-IT", { timeZone: TZ, day: "numeric" }) : "?"}</b>
              <small>{date.toLocaleDateString("it-IT", { timeZone: TZ, month: "short" })}</small>
            </span>
          ) : (
            <span className="race-date race-goal">
              <b>{fmtKm(d.distanceKm)}</b>
              <small>km</small>
            </span>
          )}
          <span className="race-main">
            <b>{d.name}</b>
            <small>
              {d.date ? (raceCountdown(d) ?? `${d.approx ?? ""} · da confermare`) : "Quando vuoi"}
              {d.city && ` · ${d.city}`}
            </small>
            {d.distances && (
              <span className="km-chips">
                {d.distances.map((km) => (
                  <span key={km} className="km-chip">
                    {fmtKm(km)} km
                  </span>
                ))}
              </span>
            )}
            <span className="race-people">
              {people.length > 0 && (
                <span className="avatars">
                  {people.slice(0, 4).map((r) => (
                    <Avatar key={r.id} runner={r} size={26} />
                  ))}
                </span>
              )}
              <small>
                {people.length === 0 ? "Nessuno si prepara ancora" : people.length === 1 ? "1 si prepara" : `${people.length} si preparano`}
                {prep > 0 && ` · ${prep} ${prep === 1 ? "uscita" : "uscite"}`}
                {going > 0 && ` · ${going} del club ci ${going === 1 ? "va" : "vanno"}`}
              </small>
            </span>
          </span>
        </Link>
        <DreamButton dream={d} />
      </div>
    );
  };

  return (
    <>
      <header className="page-title">
        <h1>Gare</h1>
        <p>Scegli il tuo sogno e trova chi si prepara con te.</p>
      </header>

      <div className="chips on-glow" role="toolbar" aria-label="Distanza">
        {FILTERS.map((f) => (
          <button key={f} className={`chip ${filter === f ? "on" : ""}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f === "tutte" ? "Tutte" : DISTANCE_LABEL[f]}
          </button>
        ))}
      </div>

      <section className="section">
        {months.length === 0 && <p className="muted">Nessuna gara con questa distanza.</p>}
        {months.map((m) => (
          <div key={m.key}>
            <div className="day-head">
              <strong>{m.label}</strong>
            </div>
            <div className="stack">{m.races.map(card)}</div>
          </div>
        ))}
        <p className="muted small" style={{ marginTop: 14 }}>
          Milano, Monza e dintorni. Date dai siti ufficiali e da Finishers: dove manca il giorno, è ancora da confermare.
        </p>
      </section>

      <section className="section">
        <div className="section-title">
          <h2>Traguardi personali</h2>
        </div>
        <div className="stack">{DREAMS.filter((d) => d.kind === "traguardo" && (filter === "tutte" || offers(d, filter))).map(card)}</div>
      </section>
    </>
  );
}
