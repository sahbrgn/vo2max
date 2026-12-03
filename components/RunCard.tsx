"use client";

import Link from "next/link";
import { formatKm } from "../lib/geo";
import { distanceFromHome, paceFit } from "../lib/match";
import { getMeetingPoint } from "../lib/milano";
import { formatPace } from "../lib/pace";
import { formatDayShort, formatTime } from "../lib/time";
import { RUN_TYPE_LABEL, type Run, type Runner } from "../lib/types";
import { FitBadge } from "./FitBadge";
import { Icon } from "./Icon";
import { JoinButton } from "./JoinButton";
import { getDream } from "../lib/dreams";
import { SAFETY_ICON, SAFETY_LABEL, safetyTags } from "../lib/safety";
import { seriesLabel } from "../lib/series";
import { WeatherChip } from "./Weather";
import { ReactionSummary } from "./Reactions";
import { BuddyLine } from "./Buddies";
import { useApp } from "./AppState";

/** Scheda di un'uscita: quando, dove, km, ritmo, posti liberi e il pulsante Partecipo. */
export function RunCard({ run, me, showDay = true }: { run: Run; me: Runner | null; showDay?: boolean }) {
  const mp = getMeetingPoint(run.meetingPoint);
  const fit = me ? paceFit(me, run) : null;
  const dist = me ? distanceFromHome(me, run) : null;
  const free = run.maxParticipants - run.participants.length;
  const { runners } = useApp();
  const city = mp && mp.city !== "Milano" && !mp.name.includes(mp.city) ? ` (${mp.city})` : "";

  return (
    <article className="card run-card">
      <div className="when">
        <strong>
          <Icon name="cal" size={18} />
          {showDay ? `${formatDayShort(run.startsAt)} · ` : ""}
          {formatTime(run.startsAt)}
          <WeatherChip run={run} />
        </strong>
        {fit ? (
          <FitBadge fit={fit} />
        ) : (
          <span className="badge">
            <i className={`type-dot t-${run.type}`} />
            {RUN_TYPE_LABEL[run.type]}
          </span>
        )}
      </div>
      <h3>
        <Link href={`/uscite/${run.id}`}>{run.title}</Link>
      </h3>
      {getDream(run.forRace) && (
        <p className="prep-tag">
          <Icon name="medal" size={14} /> Verso {getDream(run.forRace)!.short}
          {me && me.dreamId === run.forRace && " · il tuo sogno"}
        </p>
      )}
      {(safetyTags(run).length > 0 || run.seriesId || run.paceGroups) && (
        <div className="safety-tags">
          {run.paceGroups && (
            <span className="safety-tag">
              <Icon name="gauge" size={13} /> {run.paceGroups.length} gruppi di ritmo
            </span>
          )}
          {seriesLabel(run) && (
            <span className="safety-tag">
              <Icon name="repeat" size={13} /> {seriesLabel(run)}
            </span>
          )}
          {safetyTags(run).map((t) => (
            <span key={t} className="safety-tag">
              <Icon name={SAFETY_ICON[t]} size={13} /> {SAFETY_LABEL[t]}
            </span>
          ))}
        </div>
      )}
      <p className="place">
        <Icon name="pin" size={16} />
        {mp?.name ?? run.meetingPoint}
        {city}
        {dist != null && ` · ${formatKm(dist)} da casa`}
        <ReactionSummary run={run} />
      </p>
      <BuddyLine run={run} me={me} runners={runners} />
      <div className="stats3">
        <div className="stat">
          <span>Distanza</span>
          <b>{String(run.distanceKm).replace(".", ",")} km</b>
        </div>
        <div className="stat">
          <span>Ritmo</span>
          <b>
            {formatPace(run.paceMin)}–{formatPace(run.paceMax)}
          </b>
        </div>
        <div className="stat">
          <span>Posti liberi</span>
          <b className={free <= 2 ? "urgent" : ""}>
            {free <= 0 ? (run.waitlist?.length ? `${run.waitlist.length} in attesa` : "Nessuno") : free <= 2 ? `Ultimi ${free}` : free}
          </b>
        </div>
      </div>
      <div className="actions">
        <JoinButton run={run} />
      </div>
    </article>
  );
}
