"use client";

import { useEffect } from "react";

/** Registra il service worker (solo in produzione, per non interferire con lo sviluppo). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    // Registrato anche per ricevere le notifiche push.
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* non indispensabile: senza, l'app funziona lo stesso */
    });
  }, []);
  return null;
}
