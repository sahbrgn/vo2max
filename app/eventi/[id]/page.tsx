"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "../../../components/AppState";
import { Avatar } from "../../../components/Avatar";
import { EventGoing, eventWhen, KIND_ICON } from "../../../components/Events";
import { Icon } from "../../../components/Icon";
import { VerifiedMark } from "../../../components/Verified";
import { getDream } from "../../../lib/dreams";
import { eventIcs } from "../../../lib/events";
import { EVENT_KIND_LABEL } from "../../../lib/types";

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { events, runners, me, loading, call } = useApp();
  const [shared, setShared] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const e = events.find((x) => x.id === id);

  if (loading) return <p className="muted">Caricamento…</p>;
  if (!e)
    return (
      <div className="card empty" style={{ marginTop: 40 }}>
        <p className="flush">Evento non trovato o annullato.</p>
        <Link href="/eventi" className="btn btn-primary">
          Vedi gli eventi
        </Link>
      </div>
    );

  const race = e.raceId ? getDream(e.raceId) : undefined;
  const organizer = runners.get(e.organizerId);
  const goers = e.goers.map((g) => runners.get(g)).filter((r) => !!r);
  const mine = me?.id === e.organizerId;
  const ics = eventIcs(e);

  async function share() {
    const url = `${window.location.origin}/eventi/${e!.id}`;
    try {
      if (navigator.share) await navigator.share({ title: e!.title, text: `${e!.title} · ${eventWhen(e!.startsAt)} · ${e!.place}`, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2500);
      }
    } catch {
      /* condivisione annullata */
    }
  }

  async function cancel() {
    setErr(null);
    try {
      await call(`/api/events/${e!.id}`, {}, "DELETE");
      router.replace("/eventi");
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  return (
    <>
      <div className="topbar">
        <button className="icon-btn" onClick={() => (history.length > 1 ? router.back() : router.push("/eventi"))} aria-label="Indietro">
          <Icon name="back" />
        </button>
        <button className="icon-btn" onClick={share} aria-label="Condividi">
          <Icon name={shared ? "check" : "share"} />
        </button>
      </div>

      <header className="detail-head">
        <div className="kicker">
          <Icon name={KIND_ICON[e.kind]} size={16} /> {EVENT_KIND_LABEL[e.kind]}
        </div>
        <h1 style={{ fontSize: "2rem", marginTop: 8 }}>{e.title}</h1>
        <p className="flush" style={{ marginTop: 8, opacity: 0.85 }}>
          {eventWhen(e.startsAt)}
        </p>
        <p className="flush event-place">
          <Icon name="pin" size={16} /> {e.place}
        </p>
        <div className="race-actions">
          <a className="prep-link" download={`${e.id}.ics`} href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`}>
            <Icon name="cal" size={16} /> Aggiungi al calendario
          </a>
        </div>
      </header>

      {e.description && <p style={{ whiteSpace: "pre-line" }}>{e.description}</p>}

      {race && (
        <Link href={`/gare/${race.id}`} className="card link-card">
          <Icon name="medal" size={22} />
          <span>
            <b>{race.name}</b>
            <small className="muted">Distanze, chi del club ci va, tempi obiettivo</small>
          </span>
          <Icon name="next" size={18} />
        </Link>
      )}

      <section className="section">
        <div className="section-title">
          <h2>Partecipano</h2>
          <span className="muted small">{goers.length}</span>
        </div>
        <div className="card">
          <ul className="people" style={{ marginTop: 0 }}>
            {goers.map((r) => (
              <li key={r.id}>
                <Avatar runner={r} size={40} />
                <div style={{ flex: 1 }}>
                  <b>
                    {r.name} <VerifiedMark runner={r} />
                    {r.id === me?.id && <span className="muted small"> · tu</span>}
                  </b>
                  <small>{r.id === e.organizerId ? "Organizza" : "Ci sarà"}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>
        {organizer && !mine && <p className="muted small">Organizza {organizer.name}.</p>}
      </section>

      {mine && (
        <section className="section">
          {confirm ? (
            <div className="card">
              <p className="flush">Annullare l&apos;evento? Chi partecipa non lo vedrà più.</p>
              <div className="cta-row" style={{ marginTop: 12 }}>
                <button className="btn secondary" onClick={() => setConfirm(false)}>
                  No
                </button>
                <button className="btn btn-primary" onClick={cancel}>
                  Sì, annulla
                </button>
              </div>
            </div>
          ) : (
            <button className="btn btn-block secondary" onClick={() => setConfirm(true)}>
              Annulla l&apos;evento
            </button>
          )}
          {err && <p className="error-text small">{err}</p>}
        </section>
      )}

      {!mine && (
        <>
          <div className="cta-space" />
          <div className="cta-bar">
            <EventGoing e={e} me={me} />
          </div>
        </>
      )}
    </>
  );
}
