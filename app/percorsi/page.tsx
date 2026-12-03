"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "../../components/AppState";
import { RouteRow, useClubRoutes } from "../../components/ClubRoutes";
import { Icon } from "../../components/Icon";
import { DISTANCE_BANDS, inBand, type DistanceBand } from "../../lib/routes";

/** I percorsi del club: pubblicati dai runner, da una loro corsa. */
export default function RoutesPage() {
  const { runs, runners } = useApp();
  const routes = useClubRoutes();
  const [band, setBand] = useState<DistanceBand>("tutti");
  const list = (routes ?? []).filter((r) => inBand(r.distanceKm, band));

  return (
    <>
      <div className="topbar">
        <Link href="/mappa" className="icon-btn" aria-label="Indietro">
          <Icon name="back" size={20} />
        </Link>
      </div>
      <header className="hello">
        <h1>Percorsi del club</h1>
        <p className="small">I giri preferiti dei runner Nafas. Pubblica il tuo dal profilo, da una corsa caricata.</p>
      </header>
      <div className="chips" role="toolbar" aria-label="Distanza">
        {DISTANCE_BANDS.map((b) => (
          <button key={b.key} className={`chip ${band === b.key ? "on" : ""}`} aria-pressed={band === b.key} onClick={() => setBand(b.key)}>
            {b.label}
          </button>
        ))}
      </div>
      {routes === null ? (
        <p className="muted">Caricamento…</p>
      ) : list.length === 0 ? (
        <div className="card empty">
          <p className="flush">{routes.length ? "Nessun percorso di questa lunghezza." : "Ancora nessun percorso."}</p>
          <Link href="/profilo" className="btn btn-primary">
            Pubblica una tua corsa
          </Link>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: 12 }}>
          {list.map((r) => (
            <RouteRow key={r.id} route={r} runs={runs} authorName={runners.get(r.authorId)?.name.split(" ")[0]} />
          ))}
        </div>
      )}
    </>
  );
}
