"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useApp } from "../../../components/AppState";
import { Avatar } from "../../../components/Avatar";
import { DreamButton } from "../../../components/DreamButton";
import { Icon } from "../../../components/Icon";
import { RaceGoing } from "../../../components/RaceGoing";
import { RunCard } from "../../../components/RunCard";
import { fmtKm, getDream, prepAdvice, preparing, prepRuns, raceCountdown, raceIcs, raceWhen, similarPace } from "../../../lib/dreams";
import { getNeighborhood } from "../../../lib/milano";
import { formatPace } from "../../../lib/pace";

export default function RacePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me, runners, runs, loading } = useApp();
  const dream = getDream(id);

  if (!dream)
    return (
      <div className="card empty" style={{ marginTop: 40 }}>
        <p className="flush">Gara non trovata.</p>
        <Link href="/gare" className="btn btn-primary">
          Vedi le gare
        </Link>
      </div>
    );
  if (loading) return <p className="muted">Caricamento…</p>;

  const people = preparing(dream.id, runners.values());
  const prep = prepRuns(dream.id, runs);

  return (
    <>
      <div className="topbar">
        <button className="icon-btn" onClick={() => (history.length > 1 ? router.back() : router.push("/gare"))} aria-label="Indietro">
          <Icon name="back" />
        </button>
      </div>

      <header className="detail-head">
        <div className="kicker">
          <Icon name="medal" size={16} />
          {dream.kind === "gara" ? `Gara · ${[dream.place, dream.city].filter(Boolean).join(", ")}` : "Traguardo personale"}
        </div>
        <h1 style={{ fontSize: "2rem", marginTop: 8 }}>{dream.name}</h1>
        {dream.date && (
          <p className="flush" style={{ marginTop: 8, opacity: 0.85 }}>
            {raceWhen(dream)}
          </p>
        )}
        {dream.distances && (
          <div className="km-chips" style={{ marginTop: 12 }}>
            {dream.distances.map((km) => (
              <span key={km} className="km-chip km-chip-lg">
                {fmtKm(km)} km
              </span>
            ))}
          </div>
        )}
        <div className="race-actions">
          {raceIcs(dream) && (
            <a
              className="prep-link"
              download={`${dream.id}.ics`}
              href={`data:text/calendar;charset=utf-8,${encodeURIComponent(raceIcs(dream)!)}`}
            >
              <Icon name="cal" size={16} /> Aggiungi al calendario
            </a>
          )}
          {dream.site && (
            <a href={dream.site} target="_blank" rel="noreferrer" className="prep-link">
              Sito della gara ↗
            </a>
          )}
        </div>
      </header>

      <div className="tiles3">
        <div className="tile">
          <b>{fmtKm(dream.distanceKm)}</b>
          <span>{dream.distances && dream.distances.length > 1 ? "km max" : "km"}</span>
        </div>
        <div className="tile">
          <b className={raceCountdown(dream) ? "long" : ""}>{raceCountdown(dream)?.replace("tra ", "") ?? (dream.date ? "?" : "—")}</b>
          <span>{raceCountdown(dream) ? "al via" : dream.date ? "da confermare" : "quando vuoi"}</span>
        </div>
        <div className="tile">
          <b>{people.length}</b>
          <span>si preparano</span>
        </div>
      </div>

      {prepAdvice(dream) && (
        <p className="note" style={{ marginTop: 4 }}>
          <Icon name="clock" size={20} />
          <span>{prepAdvice(dream)}</span>
        </p>
      )}

      {dream.kind === "gara" && <RaceGoing race={dream} />}

      <section className="section">
        <div className="section-title">
          <h2>Chi si prepara</h2>
        </div>
        {people.length === 0 ? (
          <p className="muted">Nessuno ancora: sii il primo e invita il tuo gruppo.</p>
        ) : (
          <div className="card">
            <ul className="people" style={{ marginTop: 0 }}>
              {people.map((r) => (
                <li key={r.id}>
                  <Avatar runner={r} size={40} />
                  <div style={{ flex: 1 }}>
                    <b>
                      {r.name}
                      {r.id === me?.id && <span className="muted small"> · tu</span>}
                    </b>
                    <small>
                      Facile {formatPace(r.easyPace)}/km · {getNeighborhood(r.neighborhood)?.name}
                    </small>
                  </div>
                  {me && r.id !== me.id && similarPace(me, r) && <span className="badge">Ritmo simile</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-title">
          <h2>Uscite di preparazione</h2>
        </div>
        {prep.length === 0 ? (
          <p className="muted">Nessuna in programma.</p>
        ) : (
          <div className="stack">
            {prep.map((r) => (
              <RunCard key={r.id} run={r} me={me} />
            ))}
          </div>
        )}
        <Link href={`/nuova?gara=${dream.id}`} className="btn btn-block" style={{ marginTop: 12 }}>
          <Icon name="plus" size={20} /> Organizza un&apos;uscita di preparazione
        </Link>
      </section>

      {dream.sources && (
        <p className="muted small" style={{ marginTop: 18 }}>
          Fonti:{" "}
          {dream.sources.map((src, i) => (
            <span key={src.url}>
              {i > 0 && ", "}
              <a href={src.url} target="_blank" rel="noreferrer" className="muted">
                {src.label}
              </a>
            </span>
          ))}
          {!dream.confirmed && dream.date && " · data non ancora pubblicata dall'organizzatore"}
        </p>
      )}

      <div className="cta-space" />
      <div className="cta-bar">
        <DreamButton dream={dream} block />
      </div>
    </>
  );
}
