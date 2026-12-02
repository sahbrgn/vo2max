"use client";

import Link from "next/link";
import { dreamLabel, dreamMates, getDream, prepRuns, raceCountdown, raceWhen, similarPace } from "../lib/dreams";
import { getMeetingPoint } from "../lib/milano";
import { formatPace } from "../lib/pace";
import { formatDayShort, formatTime } from "../lib/time";
import type { Run, Runner } from "../lib/types";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

/** "Il tuo sogno" in home: il traguardo, chi corre verso lo stesso sogno e le uscite di preparazione. */
export function DreamSection({ me, runners, runs }: { me: Runner; runners: Map<string, Runner>; runs: Run[] }) {
  const label = dreamLabel(me);
  const dream = getDream(me.dreamId);

  if (!label)
    return (
      <section className="section">
        <Link href="/gare" className="card dream-card">
          <span className="dream-ico">
            <Icon name="medal" size={26} />
          </span>
          <span className="dream-main">
            <b>Qual è il tuo sogno?</b>
            <small>Una gara, la prima mezza, i primi 10 km: scegli il tuo traguardo e trova chi ci corre insieme a te.</small>
          </span>
          <Icon name="next" size={20} />
        </Link>
      </section>
    );

  const mates = dreamMates(me, runners.values(), 8);
  const prep = dream ? prepRuns(dream.id, runs).slice(0, 4) : [];

  return (
    <section className="section">
      <div className="section-title">
        <h2>Il tuo sogno</h2>
        <Link href="/gare" className="small">
          Gare
        </Link>
      </div>
      <Link href={dream ? `/gare/${dream.id}` : "/profilo"} className="card dream-card">
        <span className="dream-ico">
          <Icon name="medal" size={26} />
        </span>
        <span className="dream-main">
          <b>{label}</b>
          <small>
            {dream?.date ? `${raceCountdown(dream) ?? raceWhen(dream)} · ` : ""}
            {mates.length === 0
              ? "Sei il primo: invita qualcuno!"
              : mates.length === 1
                ? "1 runner si prepara con te"
                : `${mates.length} runner si preparano con te`}
          </small>
        </span>
        <Icon name="next" size={20} />
      </Link>

      {mates.length > 0 && (
        <>
          <h3 className="sub-title">Corrono verso il tuo stesso sogno</h3>
          <div className="mates">
            {mates.map((r) => (
              <div key={r.id} className="mate">
                <Avatar runner={r} size={52} />
                <b>{r.name.split(" ")[0]}</b>
                <small>{formatPace(r.easyPace)}/km</small>
                {similarPace(me, r) && <span className="badge">Ritmo simile</span>}
              </div>
            ))}
          </div>
        </>
      )}

      {prep.length > 0 && (
        <>
          <h3 className="sub-title">Uscite di preparazione</h3>
          <div className="mini-list">
            {prep.map((r) => (
              <Link key={r.id} href={`/uscite/${r.id}`} className="mini">
                <b>
                  {formatDayShort(r.startsAt)} · {formatTime(r.startsAt)}
                </b>
                <span>{r.title}</span>
                <small>
                  {getMeetingPoint(r.meetingPoint)?.name} · {r.distanceKm} km
                </small>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
