"use client";

import Link from "next/link";
import { useState } from "react";
import { getDream } from "../lib/dreams";
import { EVENT_KIND_LABEL, type ClubEvent, type EventKind, type Runner } from "../lib/types";
import { formatTime } from "../lib/time";

export { eventsForRace, upcomingEvents } from "../lib/events";
import { useApp } from "./AppState";
import { Icon } from "./Icon";

const TZ = "Europe/Rome";
export const KIND_ICON: Record<EventKind, Parameters<typeof Icon>[0]["name"]> = { gara: "medal", social: "users", speciale: "bolt" };

/** Blocco data: giorno grande, mese sotto. */
export function DateBlock({ iso }: { iso: string }) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("it-IT", { timeZone: TZ, day: "numeric" });
  const month = d.toLocaleDateString("it-IT", { timeZone: TZ, month: "short" }).replace(".", "");
  return (
    <span className="date-block" aria-hidden>
      <b>{day}</b>
      <small>{month}</small>
    </span>
  );
}

export function eventWhen(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("it-IT", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
  const now = new Date();
  const year = d.toLocaleDateString("it-IT", { timeZone: TZ, year: "numeric" });
  const sameYear = year === now.toLocaleDateString("it-IT", { timeZone: TZ, year: "numeric" });
  return `${day}${sameYear ? "" : ` ${year}`} · ore ${formatTime(iso)}`;
}

export function EventCard({ e, me }: { e: ClubEvent; me: Runner | null }) {
  const going = !!me && e.goers.includes(me.id);
  const race = e.raceId ? getDream(e.raceId) : undefined;
  return (
    <Link href={`/eventi/${e.id}`} className="card event-card">
      <DateBlock iso={e.startsAt} />
      <span className="event-main">
        <small className="event-kind">
          <Icon name={KIND_ICON[e.kind]} size={14} /> {EVENT_KIND_LABEL[e.kind]}
          {race ? ` · ${race.name}` : ""}
        </small>
        <b>{e.title}</b>
        <small className="muted">
          ore {formatTime(e.startsAt)} · {e.place}
        </small>
        <small>
          {e.goers.length === 1 ? "1 partecipa" : `${e.goers.length} partecipano`}
          {going && <span className="badge badge-on">Ci sei</span>}
        </small>
      </span>
    </Link>
  );
}

/** "Ci sono" / "Non ci sono più". L'organizzatore c'è sempre. */
export function EventGoing({ e, me }: { e: ClubEvent; me: Runner | null }) {
  const { call } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!me) return null;
  const going = e.goers.includes(me.id);
  const organizer = e.organizerId === me.id;
  const started = new Date(e.startsAt) <= new Date();

  async function toggle() {
    setBusy(true);
    setErr(null);
    try {
      await call(`/api/events/${e.id}/going`, { going: !going });
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (organizer) return <p className="muted small flush">Organizzi tu questo evento.</p>;
  if (started) return null;
  return (
    <>
      <button type="button" className={`btn btn-block ${going ? "" : "btn-primary"}`} onClick={toggle} disabled={busy}>
        {going ? (
          <>
            <Icon name="check" size={20} /> Ci sei · tocca per annullare
          </>
        ) : (
          "Ci sono"
        )}
      </button>
      {err && <p className="error-text small">{err}</p>}
    </>
  );
}
