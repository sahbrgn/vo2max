"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useApp } from "../../components/AppState";
import { Icon } from "../../components/Icon";

// Leaflet usa `window`: la mappa si carica solo nel browser.
const MapView = dynamic(() => import("../../components/MapView"), {
  ssr: false,
  loading: () => <div className="map map-loading">Caricamento mappa…</div>,
});

export default function MapPage() {
  const { runs, me } = useApp();
  return (
    <>
      <header className="page-title">
        <h1>Mappa dei ritrovi</h1>
        <p>Tocca un punto per vedere le uscite in programma e le info pratiche: acqua, fondo, luce.</p>
      </header>
      <Link href="/percorsi" className="card link-card">
        <Icon name="route" size={22} />
        <span>
          <b>Percorsi del club</b>
          <small className="muted">I giri preferiti dei runner, con km e salita</small>
        </span>
        <Icon name="next" size={18} />
      </Link>
      <MapView runs={runs} me={me} />
    </>
  );
}
