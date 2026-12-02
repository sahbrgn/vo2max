"use client";

import { useRef, useState } from "react";
import { formatDuration } from "../lib/activity";
import { readTrackFile, TrackError } from "../lib/track";
import type { Activity } from "../lib/types";
import { useApp } from "./AppState";
import { Icon } from "./Icon";

const fmtKm = (km: number) => km.toLocaleString("it-IT", { maximumFractionDigits: 2 });

/**
 * "Carica una corsa": legge il file (GPX, FIT, TCX o lo zip di Garmin Connect) nel telefono
 * e manda al server solo il riassunto. Se la corsa è di un'uscita a cui ero iscritto, la collega.
 */
export function ActivityUpload({ label = "Carica una corsa", onSaved }: { label?: string; onSaved?: (a: Activity) => void }) {
  const { call, runs } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      const summary = await readTrackFile(file.name, await file.arrayBuffer());
      const saved = await call<Activity>("/api/me/activities", summary);
      const run = saved.runId ? runs.find((r) => r.id === saved.runId) : undefined;
      setMsg({
        ok: true,
        text:
          `Corsa salvata: ${fmtKm(saved.distanceKm)} km in ${formatDuration(saved.durationSec)}.` +
          (saved.runId ? ` Collegata a "${run?.title ?? "la tua uscita"}": c'eri, confermato.` : ""),
      });
      onSaved?.(saved);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof TrackError || e instanceof Error ? e.message : "Non riesco a leggere il file." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="activity-upload">
      <button className="btn btn-block" onClick={() => input.current?.click()} disabled={busy}>
        <Icon name="route" size={18} /> {busy ? "Leggo il file…" : label}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept=".gpx,.fit,.tcx,.zip,application/gpx+xml,application/zip,application/octet-stream"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {msg && (
        <p className={`small ${msg.ok ? "note" : "error-text"}`} role={msg.ok ? "status" : "alert"} style={{ marginTop: 8 }}>
          {msg.ok && <Icon name="check" size={18} />}
          <span>{msg.text}</span>
        </p>
      )}
    </div>
  );
}

/** Come esportare il file dagli orologi e dalle app più usate. */
export function ExportHelp() {
  return (
    <details className="export-help small">
      <summary>Come prendo il file della corsa?</summary>
      <ul>
        <li>
          <b>Garmin</b>: su connect.garmin.com apri la corsa, ⚙︎ → &quot;Esporta file originale&quot; (va bene anche lo zip) o
          &quot;Esporta in GPX&quot;.
        </li>
        <li>
          <b>Coros</b>: nell&apos;app apri la corsa, condividi → &quot;Esporta dati&quot; → FIT o GPX.
        </li>
        <li>
          <b>Strava</b>: dal sito apri la corsa, ••• → &quot;Esporta GPX&quot;.
        </li>
        <li>
          <b>Apple Watch</b>: con un&apos;app come HealthFit o RunGap esporti la corsa in FIT o GPX.
        </li>
      </ul>
      <p className="muted">Il file resta nel telefono: all&apos;app arrivano solo km, tempo e un percorso semplificato, senza i primi e gli ultimi 200 metri.</p>
    </details>
  );
}
