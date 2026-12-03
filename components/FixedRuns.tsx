"use client";

import Link from "next/link";
import { useState } from "react";
import { getMeetingPoint } from "../lib/milano";
import { formatPace } from "../lib/pace";
import { joinedAll, seriesLabel, type FixedRun } from "../lib/series";
import { formatDayShort, formatTime } from "../lib/time";
import { RUN_TYPE_LABEL, type Runner } from "../lib/types";
import { useApp } from "./AppState";
import { Icon } from "./Icon";

/** "Iscriviti a tutte" le prossime date di un'uscita fissa (o "Tolgo tutte"). */
export function SeriesJoin({ f, me, compact = false }: { f: FixedRun; me: Runner | null; compact?: boolean }) {
  const { call } = useApp();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (!me) return null;
  const all = joinedAll(f, me.id);
  const organizer = f.next.organizerId === me.id;
  const joinedN = f.upcoming.filter((r) => r.participants.includes(me.id)).length;
  if (organizer) return null;

  async function go(action: "join" | "leave") {
    if (action === "leave" && !confirm("Ti tolgo da tutte le prossime date di questa uscita fissa?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await call<{ done: number; full: number }>(`/api/series/${f.seriesId}/join`, { action });
      if (action === "join") setMsg(r.full ? `Iscritto a ${r.done} ${r.done === 1 ? "data" : "date"} · ${r.full} al completo` : null);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`series-join ${compact ? "compact" : ""}`}>
      {all ? (
        <button className="btn btn-sm" onClick={() => go("leave")} disabled={busy}>
          <Icon name="check" size={16} /> Iscritto a tutte
        </button>
      ) : (
        <button className="btn btn-sm btn-primary" onClick={() => go("join")} disabled={busy}>
          <Icon name="repeat" size={16} /> Iscriviti a tutte ({f.upcoming.length})
        </button>
      )}
      {!all && joinedN > 0 && <small className="muted">Sei iscritto a {joinedN} su {f.upcoming.length}</small>}
      {msg && <small className="muted">{msg}</small>}
    </div>
  );
}

/** Scheda di un'uscita fissa: giorno e ora, ritrovo, ritmo, prossima data. */
export function FixedRunCard({ f, me }: { f: FixedRun; me: Runner | null }) {
  const r = f.next;
  const mp = getMeetingPoint(r.meetingPoint);
  return (
    <article className="card fixed-run">
      <div className="fixed-when">
        <b>{seriesLabel(r)}</b>
        <span>{formatTime(r.startsAt)}</span>
      </div>
      <h3>
        <Link href={`/uscite/${r.id}`}>{r.title}</Link>
      </h3>
      <p className="small muted flush">
        <i className={`type-dot t-${r.type}`} /> {RUN_TYPE_LABEL[r.type]} · {String(r.distanceKm).replace(".", ",")} km ·{" "}
        {r.paceGroups?.length ? r.paceGroups.map(formatPace).join(" · ") : `${formatPace(r.paceMin)}–${formatPace(r.paceMax)}`} /km
      </p>
      <p className="place">
        <Icon name="pin" size={16} />
        {mp?.name ?? r.meetingPoint}
      </p>
      <p className="small flush">
        Prossima: <Link href={`/uscite/${r.id}`}>{formatDayShort(r.startsAt)}</Link> · {r.participants.length} iscritti
        {f.upcoming.length > 1 && <span className="muted"> · altre {f.upcoming.length - 1} date</span>}
      </p>
      <SeriesJoin f={f} me={me} />
    </article>
  );
}
