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
      <h1>Mappa dei ritrovi</h1>
      <p className="muted">
        I punti più grandi hanno più uscite in programma. Tocca un punto per vedere le uscite e le informazioni
        pratiche (acqua, fondo, illuminazione).
      </p>
      <MapView runs={runs} me={me} />
    </>
  );
}
