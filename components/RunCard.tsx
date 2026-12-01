"use client";

import Link from "next/link";
import { formatKm } from "../lib/geo";
import { distanceFromHome, isFull, paceFit } from "../lib/match";
import { getMeetingPoint } from "../lib/milano";
import { formatPaceRange } from "../lib/pace";
import { formatDayShort, formatTime } from "../lib/time";
import { RUN_TYPE_LABEL, type Run, type Runner } from "../lib/types";
import { FitBadge } from "./FitBadge";

export function RunCard({ run, me }: { run: Run; me: Runner | null }) {
  const mp = getMeetingPoint(run.meetingPoint);
  const fit = me ? paceFit(me, run) : null;
  const dist = me ? distanceFromHome(me, run) : null;
  const joined = me ? run.participants.includes(me.id) : false;
  const spots = run.maxParticipants - run.participants.length;

  return (
    <Link href={`/uscite/${run.id}`} className="card run-card">
      <div className="run-when">
        <span className="run-day">{formatDayShort(run.startsAt)}</span>
        <span className="run-time">{formatTime(run.startsAt)}</span>
      </div>
      <div className="run-body">
        <div className="run-tags">
          <span className={`tag tag-${run.type}`}>{RUN_TYPE_LABEL[run.type]}</span>
          {fit && <FitBadge fit={fit} />}
          {joined && <span className="tag tag-joined">Iscritto</span>}
        </div>
        <h3>{run.title}</h3>
        <p className="muted">
          📍 {mp?.name ?? run.meetingPoint}
          {mp && mp.city !== "Milano" && !mp.name.includes(mp.city) && <> ({mp.city})</>}
          {dist != null && <> · {formatKm(dist)} da casa</>}
        </p>
        <div className="run-stats">
          <span>
            <strong>{String(run.distanceKm).replace(".", ",")}</strong> km
          </span>
          <span>
            <strong>{formatPaceRange(run.paceMin, run.paceMax)}</strong>
          </span>
          <span className={isFull(run) ? "full" : ""}>
            {run.participants.length}/{run.maxParticipants}
            {isFull(run) ? " · completo" : spots <= 2 ? ` · ${spots === 1 ? "ultimo posto" : "ultimi posti"}` : ""}
          </span>
        </div>
      </div>
    </Link>
  );
}
