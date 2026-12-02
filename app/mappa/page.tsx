"use client";

import dynamic from "next/dynamic";
import { useApp } from "../../components/AppState";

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
      <MapView runs={runs} me={me} />
    </>
  );
}
