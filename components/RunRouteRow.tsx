"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ClubRoute } from "../lib/types";
import { RouteShape } from "./RouteShape";

/** Nella pagina dell'uscita: il percorso del club su cui si corre. */
export function RunRouteRow({ routeId }: { routeId: string }) {
  const [route, setRoute] = useState<ClubRoute | null>(null);
  useEffect(() => {
    fetch(`/api/routes/${routeId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setRoute)
      .catch(() => {});
  }, [routeId]);
  if (!route) return null;
  return (
    <div className="info-row">
      <span className="option-ico route-ico">
        <RouteShape route={route.route} size={28} stroke={2} />
      </span>
      <div>
        <b>Percorso: {route.name}</b>
        <Link href={`/percorsi/${route.id}`} className="small">
          Vedi il percorso sulla mappa
        </Link>
      </div>
    </div>
  );
}
