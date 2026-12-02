"use client";

import Link from "next/link";
import { useApp } from "../../components/AppState";
import { Avatar } from "../../components/Avatar";
import { DreamButton } from "../../components/DreamButton";
import { DREAMS, preparing, prepRuns, raceCountdown, upcomingRaces, type Dream } from "../../lib/dreams";
import { TZ } from "../../lib/time";

export default function RacesPage() {
  const { runners, runs, loading } = useApp();
  if (loading) return <p className="muted">Caricamento…</p>;

  const card = (d: Dream) => {
    const people = preparing(d.id, runners.values());
    const prep = prepRuns(d.id, runs).length;
    const date = d.date ? new Date(`${d.date}T12:00:00Z`) : null;
    return (
      <div key={d.id} className="card race-card">
        <Link href={`/gare/${d.id}`} className="race-link">
          {date ? (
            <span className="race-date">
              <b>{d.confirmed ? date.toLocaleDateString("it-IT", { timeZone: TZ, day: "numeric" }) : "?"}</b>
              <small>{date.toLocaleDateString("it-IT", { timeZone: TZ, month: "short" })}</small>
            </span>
          ) : (
            <span className="race-date race-goal">
              <b>{String(d.distanceKm).replace(".", ",")}</b>
              <small>km</small>
            </span>
          )}
          <span className="race-main">
            <b>{d.name}</b>
            <small>
              {d.date ? `${raceCountdown(d) ?? "data da confermare"} · ` : ""}
              {String(d.distanceKm).replace(".", ",")} km
              {prep > 0 && ` · ${prep} ${prep === 1 ? "uscita" : "uscite"} di preparazione`}
            </small>
            <span className="race-people">
              <span className="avatars">
                {people.slice(0, 4).map((r) => (
                  <Avatar key={r.id} runner={r} size={26} />
                ))}
              </span>
              <small>{people.length === 0 ? "Nessuno ancora" : people.length === 1 ? "1 si prepara" : `${people.length} si preparano`}</small>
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

      <section className="section">
        <div className="section-title">
          <h2>Milano e dintorni</h2>
        </div>
        <div className="stack">{upcomingRaces().map(card)}</div>
        <p className="muted small">Date dai siti ufficiali delle gare.</p>
      </section>

      <section className="section">
        <div className="section-title">
          <h2>Traguardi personali</h2>
        </div>
        <div className="stack">{DREAMS.filter((d) => d.kind === "traguardo").map(card)}</div>
      </section>
    </>
  );
}
