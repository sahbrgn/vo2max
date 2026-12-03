"use client";

import Link from "next/link";
import { useState } from "react";
import { fmtKm, type Dream } from "../lib/dreams";
import { formatTarget } from "../lib/events";
import type { RaceGoer, Runner } from "../lib/types";
import { useApp } from "./AppState";
import { Avatar } from "./Avatar";
import { EventCard, eventsForRace } from "./Events";
import { Icon } from "./Icon";
import { VerifiedMark } from "./Verified";

export function raceGoersOf(raceGoers: RaceGoer[], raceId: string): RaceGoer[] {
  return raceGoers.filter((g) => g.raceId === raceId).sort((a, b) => b.distanceKm - a.distanceKm || (a.targetSec ?? 1e9) - (b.targetSec ?? 1e9));
}

/** "Ci vai anche tu?": distanza, tempo obiettivo, chi del club ci va e il ritrovo. */
export function RaceGoing({ race }: { race: Dream }) {
  const { me, runners, raceGoers, events, call } = useApp();
  const goers = raceGoersOf(raceGoers, race.id);
  const mine = me ? goers.find((g) => g.runnerId === me.id) : undefined;
  const distances = race.distances ?? [race.distanceKm];
  const [editing, setEditing] = useState(false);
  const [km, setKm] = useState<number>(mine?.distanceKm ?? distances[0]);
  const [target, setTarget] = useState(mine?.targetSec ? formatTarget(mine.targetSec) : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const meetups = eventsForRace(events, race.id);
  const past = !!race.date && race.date < new Date().toISOString().slice(0, 10);

  async function save(going: boolean) {
    setBusy(true);
    setErr(null);
    try {
      await call(`/api/races/${race.id}/going`, going ? { going, distanceKm: km, target } : { going });
      setEditing(false);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const showForm = me && !past && (!mine || editing);

  return (
    <section className="section">
      <div className="section-title">
        <h2>Il club ci va</h2>
        {goers.length > 0 && <span className="muted small">{goers.length}</span>}
      </div>

      {showForm && (
        <div className="card race-going">
          <b>Ci vai anche tu?</b>
          <div className="field">
            <span>Distanza</span>
            <div className="chips wrap">
              {distances.map((d) => (
                <button key={d} type="button" className={`chip ${km === d ? "on" : ""}`} onClick={() => setKm(d)} aria-pressed={km === d}>
                  {fmtKm(d)} km
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Tempo obiettivo (facoltativo)</span>
            <input value={target} onChange={(e) => setTarget(e.target.value)} inputMode="numeric" placeholder={km > 15 ? "Es. 1:45" : "Es. 45:30"} maxLength={8} />
          </label>
          <div className="cta-row">
            {editing && (
              <button className="btn secondary" onClick={() => save(false)} disabled={busy}>
                Non ci vado più
              </button>
            )}
            <button className="btn btn-primary" onClick={() => save(true)} disabled={busy}>
              {editing ? "Salva" : "Ci vado"}
            </button>
          </div>
          {err && <p className="error-text small flush">{err}</p>}
        </div>
      )}

      {mine && !editing && (
        <p className="note">
          <Icon name="check" size={20} />
          <span>
            Ci vai: <b>{fmtKm(mine.distanceKm)} km</b>
            {mine.targetSec ? ` in ${formatTarget(mine.targetSec)}` : ""}.{" "}
            {!past && (
              <button type="button" className="linkish" onClick={() => setEditing(true)}>
                Modifica
              </button>
            )}
          </span>
        </p>
      )}

      {goers.length === 0 ? (
        <p className="muted">Nessuno del club, per ora.</p>
      ) : (
        <div className="card">
          <ul className="people" style={{ marginTop: 0 }}>
            {goers.map((g) => {
              const r = runners.get(g.runnerId);
              if (!r) return null;
              return <GoerRow key={g.runnerId} g={g} r={r} me={me} />;
            })}
          </ul>
        </div>
      )}

      {meetups.length > 0 && (
        <div className="stack" style={{ marginTop: 12 }}>
          {meetups.map((e) => (
            <EventCard key={e.id} e={e} me={me} />
          ))}
        </div>
      )}
      {me && !past && meetups.length === 0 && (
        <Link href={`/eventi/nuovo?gara=${race.id}`} className="btn btn-block" style={{ marginTop: 12 }}>
          <Icon name="users" size={20} /> Organizza il ritrovo del club
        </Link>
      )}
    </section>
  );
}

function GoerRow({ g, r, me }: { g: RaceGoer; r: Runner; me: Runner | null }) {
  return (
    <li>
      <Avatar runner={r} size={40} />
      <div style={{ flex: 1 }}>
        <b>
          {r.name} <VerifiedMark runner={r} />
          {r.id === me?.id && <span className="muted small"> · tu</span>}
        </b>
        <small>{g.targetSec ? `Obiettivo ${formatTarget(g.targetSec)}` : "Senza tempo obiettivo"}</small>
      </div>
      <span className="badge">{fmtKm(g.distanceKm)} km</span>
    </li>
  );
}
