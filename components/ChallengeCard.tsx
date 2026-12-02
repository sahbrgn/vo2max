"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Challenge } from "../lib/challenge";
import { getNeighborhood } from "../lib/milano";
import { Icon } from "./Icon";

/** "1.000", "154,5": in italiano i numeri a 4 cifre di solito non hanno il punto, qui lo vogliamo. */
export const fmtKm = (n: number) =>
  n.toLocaleString("it-IT", { maximumFractionDigits: 1, useGrouping: "always" } as Intl.NumberFormatOptions);

/** Carica la sfida del mese (si aggiorna quando cambiano le uscite). */
export function useChallenge(dep?: unknown): Challenge | null {
  const [c, setC] = useState<Challenge | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/challenge", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => alive && data && setC(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [dep]);
  return c;
}

export const ordinal = (n: number) => `${n}ª`;

/** In home: i km corsi insieme questo mese e le prime zone. */
export function ChallengeCard({ dep }: { dep?: unknown }) {
  const c = useChallenge(dep);
  if (!c) return null;
  const pct = Math.min(100, (c.km / c.goalKm) * 100);
  return (
    <section className="section">
      <Link href="/sfida" className="card challenge" aria-label={`Sfida di ${c.month}: ${fmtKm(c.km)} km su ${fmtKm(c.goalKm)}`}>
        <div className="challenge-head">
          <span className="challenge-kicker">
            <Icon name="trophy" size={17} /> Sfida di {c.month}
          </span>
          <span className="muted small">{c.daysLeft === 1 ? "ultimo giorno" : `mancano ${c.daysLeft} giorni`}</span>
        </div>
        <div className="challenge-km">
          <b>{fmtKm(c.km)}</b>
          <span>/ {fmtKm(c.goalKm)} km corsi insieme</span>
        </div>
        <div className="challenge-bar" aria-hidden>
          <i style={{ width: `${pct}%` }} />
        </div>
        {c.zones.length > 0 ? (
          <ol className="zone-mini">
            {c.zones.slice(0, 3).map((z, i) => (
              <li key={z.zoneId} className={z.zoneId === c.mine?.zoneId ? "mine" : ""}>
                <span>{ordinal(i + 1)}</span> {z.name} <small>{fmtKm(z.km)} km</small>
              </li>
            ))}
          </ol>
        ) : (
          <p className="flush small muted">Nessuna uscita ancora questo mese: la prima la organizzi tu?</p>
        )}
        <span className="challenge-more small">
          {c.mine?.rank && c.mine.rank > 3
            ? `${getNeighborhood(c.mine.zoneId)?.name} è ${ordinal(c.mine.rank)} · vedi la classifica`
            : "Zona contro zona · vedi la classifica"}
          <Icon name="next" size={16} />
        </span>
      </Link>
    </section>
  );
}
