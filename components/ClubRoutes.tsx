"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMeetingPoint } from "../lib/milano";
import type { ClubRoute, Run } from "../lib/types";
import { Icon } from "./Icon";
import { RouteShape } from "./RouteShape";

export const fmtKm = (km: number) => km.toLocaleString("it-IT", { maximumFractionDigits: 1 });

let cache: { at: number; promise: Promise<ClubRoute[]> } | null = null;

/** I percorsi del club (ricaricati al massimo ogni 30 secondi). */
export function useClubRoutes(fresh = 0): ClubRoute[] | null {
  const [list, setList] = useState<ClubRoute[] | null>(null);
  useEffect(() => {
    if (!cache || fresh || Date.now() - cache.at > 30_000) {
      cache = {
        at: Date.now(),
        promise: fetch("/api/routes", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : []))
          .catch(() => []),
      };
    }
    let alive = true;
    cache.promise.then((l) => alive && setList(l));
    return () => {
      alive = false;
    };
  }, [fresh]);
  return list;
}

/** Uscite in programma su un percorso. */
export const upcomingOn = (runs: Run[], routeId: string, now = new Date()) =>
  runs.filter((r) => r.routeId === routeId && new Date(r.startsAt) > now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));

/** Riga di un percorso: disegno, nome, km, ritrovo. */
export function RouteRow({ route, runs, authorName }: { route: ClubRoute; runs: Run[]; authorName?: string }) {
  const mp = getMeetingPoint(route.meetingPoint);
  const next = upcomingOn(runs, route.id).length;
  return (
    <Link href={`/percorsi/${route.id}`} className="card route-row">
      <RouteShape route={route.route} size={64} stroke={2.6} />
      <div className="route-row-main">
        <b>{route.name}</b>
        <small className="muted">
          {fmtKm(route.distanceKm)} km{route.elevationGain ? ` · ${route.elevationGain} m D+` : ""} · {mp?.name ?? route.meetingPoint}
        </small>
        <small className="muted">
          {authorName ? `Di ${authorName}` : ""}
          {next > 0 && (
            <>
              {authorName ? " · " : ""}
              <Icon name="cal" size={12} /> {next === 1 ? "1 uscita in programma" : `${next} uscite in programma`}
            </>
          )}
        </small>
      </div>
      <Icon name="next" size={18} />
    </Link>
  );
}
