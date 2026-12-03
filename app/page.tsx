"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "../components/AppState";
import { FilterSheet } from "../components/FilterSheet";
import { Avatar } from "../components/Avatar";
import { DreamSection } from "../components/DreamSection";
import { Brand, SUBTITLE, TAGLINE } from "../components/Brand";
import { Icon } from "../components/Icon";
import { RunCard } from "../components/RunCard";
import { ReactionSummary } from "../components/Reactions";
import { ChallengeCard } from "../components/ChallengeCard";
import { filterRuns, recommendRuns, type RunFilters } from "../lib/match";
import { getMeetingPoint, getNeighborhood } from "../lib/milano";
import { formatPace } from "../lib/pace";
import { formatDayShort, formatTime } from "../lib/time";
import { fixedRuns, joinedAll, seriesLabel } from "../lib/series";
import { fmtKm, useClubRoutes } from "../components/ClubRoutes";
import { DateBlock, upcomingEvents } from "../components/Events";
import { RouteShape } from "../components/RouteShape";
import { QUICK_FILTERS, combineFilters, countAdvanced, groupRunsByDay, type QuickFilter } from "../lib/ui";

export default function HomePage() {
  const { runs, runners, events, me, loggedIn, loading, error } = useApp();
  const [quick, setQuick] = useState<QuickFilter>("tutte");
  const [advanced, setAdvanced] = useState<RunFilters>({});
  const [sheet, setSheet] = useState(false);

  const filters = useMemo(() => combineFilters(quick, advanced), [quick, advanced]);
  const list = useMemo(() => filterRuns(runs, filters, me), [runs, filters, me]);
  const groups = useMemo(() => groupRunsByDay(list), [list]);
  const mine = useMemo(
    () => (me ? filterRuns(runs, { includeFull: true }, me).filter((r) => r.participants.includes(me.id)) : []),
    [runs, me],
  );
  // Uscite degli ultimi giorni a cui ho partecipato: si possono applaudire gli altri e mettere le foto.
  const recent = useMemo(() => {
    if (!me) return [];
    const now = Date.now();
    return runs
      .filter((r) => r.participants.includes(me.id) && new Date(r.startsAt).getTime() < now)
      .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
      .slice(0, 3);
  }, [runs, me]);
  const fixed = useMemo(() => fixedRuns(runs), [runs]);
  const routes = useClubRoutes();
  const nextEvents = upcomingEvents(events).slice(0, 4);
  const recommended = useMemo(() => (me ? recommendRuns(runs, me, new Date(), 2) : []), [runs, me]);
  const advancedCount = countAdvanced(advanced);
  const showRecommended = recommended.length > 0 && quick === "tutte" && advancedCount === 0;

  if (loading) return <p className="muted">Caricamento…</p>;
  if (error) return <p className="error-text">{error}</p>;

  return (
    <>
      <div className="topbar">
        <Brand />
        <div className="topbar-actions">
          <Link href="/gare" className="icon-btn" aria-label="Gare">
            <Icon name="medal" size={20} />
          </Link>
          <Link href="/mappa" className="icon-btn" aria-label="Mappa dei ritrovi">
            <Icon name="map" size={20} />
          </Link>
          <Link href="/profilo" className="icon-btn icon-btn-avatar" aria-label={me ? "Il tuo profilo" : "Accedi"}>
            {me ? <Avatar runner={me} size={42} /> : <Icon name="user" size={20} />}
          </Link>
        </div>
      </div>

      {/* Con il profilo la frase sta sotto il nome; senza, è sotto il titolo principale. */}
      {me && <p className="tagline">{TAGLINE}</p>}

      <header className="hello">
        {me ? (
          <>
            <h1>
              Ciao <em>{me.name.split(" ")[0]}</em>,
              <br />
              con chi corri questa settimana?
            </h1>
            <p className="small">
              Ritmo facile {formatPace(me.easyPace)}/km · {getNeighborhood(me.neighborhood)?.name}
            </p>
          </>
        ) : (
          <>
            <h1 className="hero-title">
              Nafas è per chi si concede, ancora una volta, la possibilità di <em>stupirsi</em>.
            </h1>
            <p className="hero-sub">{SUBTITLE}</p>
            <Link href="/profilo" className="btn btn-primary btn-lg" style={{ marginTop: 18 }}>
              {loggedIn ? "Completa il tuo profilo" : "Inizia: bastano email e ritmo"}
            </Link>
          </>
        )}
      </header>

      <div className="chips on-glow" role="toolbar" aria-label="Filtri rapidi">
        <button className={`chip ${advancedCount ? "on" : ""}`} onClick={() => setSheet(true)}>
          <Icon name="sliders" size={17} />
          Filtri
          {advancedCount > 0 && <span className="count">{advancedCount}</span>}
        </button>
        {QUICK_FILTERS.filter((q) => !q.needsProfile || me).map((q) => (
          <button
            key={q.key}
            className={`chip ${quick === q.key ? "on" : ""}`}
            aria-pressed={quick === q.key}
            onClick={() => setQuick(quick === q.key ? "tutte" : q.key)}
          >
            {q.label}
          </button>
        ))}
      </div>

      {mine.length > 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Le tue prossime uscite</h2>
          </div>
          <div className="mini-list">
            {mine.map((r) => (
              <Link key={r.id} href={`/uscite/${r.id}`} className="mini">
                <b>
                  {formatDayShort(r.startsAt)} · {formatTime(r.startsAt)}
                </b>
                <span>{r.title}</span>
                <small>{getMeetingPoint(r.meetingPoint)?.name}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      {fixed.length > 0 && quick === "tutte" && advancedCount === 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Uscite fisse</h2>
            <Link href="/fisse" className="small">
              Tutte
            </Link>
          </div>
          <div className="mini-list">
            {fixed.map((f) => (
              <Link key={f.seriesId} href={`/uscite/${f.next.id}`} className="mini">
                <b>
                  {seriesLabel(f.next)} · {formatTime(f.next.startsAt)}
                </b>
                <span>{f.next.title}</span>
                <small>
                  {joinedAll(f, me?.id) ? (
                    <>
                      <Icon name="check" size={14} /> Iscritto a tutte
                    </>
                  ) : (
                    getMeetingPoint(f.next.meetingPoint)?.name
                  )}
                </small>
              </Link>
            ))}
          </div>
        </section>
      )}

      {nextEvents.length > 0 && quick === "tutte" && advancedCount === 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Eventi del club</h2>
            <Link href="/eventi" className="small">
              Tutti
            </Link>
          </div>
          <div className="mini-list">
            {nextEvents.map((e) => (
              <Link key={e.id} href={`/eventi/${e.id}`} className="mini mini-event">
                <DateBlock iso={e.startsAt} />
                <span>{e.title}</span>
                <small>
                  {e.goers.length} {e.goers.length === 1 ? "partecipa" : "partecipano"}
                  {me && e.goers.includes(me.id) ? " · ci sei" : ""}
                </small>
              </Link>
            ))}
          </div>
        </section>
      )}

      {routes && routes.length > 0 && quick === "tutte" && advancedCount === 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Percorsi del club</h2>
            <Link href="/percorsi" className="small">
              Tutti
            </Link>
          </div>
          <div className="mini-list">
            {routes.slice(0, 6).map((r) => (
              <Link key={r.id} href={`/percorsi/${r.id}`} className="mini mini-route">
                <RouteShape route={r.route} size={40} />
                <span>{r.name}</span>
                <small>
                  {fmtKm(r.distanceKm)} km · {getMeetingPoint(r.meetingPoint)?.name}
                </small>
              </Link>
            ))}
          </div>
        </section>
      )}

      {recent.length > 0 && quick === "tutte" && advancedCount === 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Com&apos;è andata?</h2>
            <span className="muted small">Applausi e foto</span>
          </div>
          <div className="mini-list">
            {recent.map((r) => {
              const mine = (r.cheers ?? []).filter((c) => c.from === me!.id).length;
              const others = r.participants.length - 1;
              return (
                <Link key={r.id} href={`/uscite/${r.id}`} className="mini">
                  <b>{formatDayShort(r.startsAt)}</b>
                  <span>{r.title}</span>
                  <small>
                    <Icon name="clap" size={14} />{" "}
                    {others <= 0 ? "Aggiungi le foto" : mine === 0 ? "Applaudi chi c'era" : `Hai applaudito ${mine} su ${others}`}
                  </small>
                  <ReactionSummary run={r} />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {quick === "tutte" && advancedCount === 0 && <ChallengeCard dep={runs.length} />}

      {me && quick === "tutte" && advancedCount === 0 && <DreamSection me={me} runners={runners} runs={runs} />}

      {showRecommended && (
        <section className="section">
          <div className="section-title">
            <h2>Consigliate per te</h2>
          </div>
          <div className="stack">
            {recommended.map((r) => (
              <RunCard key={r.id} run={r} me={me} />
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-title">
          <h2>{showRecommended ? "Tutte le uscite" : "Uscite"}</h2>
          <span className="muted small">{list.length === 1 ? "1 uscita" : `${list.length} uscite`}</span>
        </div>

        {groups.length === 0 ? (
          <div className="card empty">
            <p className="flush">Nessuna uscita con questi filtri.</p>
            <div className="account-actions" style={{ justifyContent: "center" }}>
              {(quick !== "tutte" || advancedCount > 0) && (
                <button
                  className="btn"
                  onClick={() => {
                    setQuick("tutte");
                    setAdvanced({});
                  }}
                >
                  Togli i filtri
                </button>
              )}
              <Link href="/nuova" className="btn btn-primary">
                Organizzala tu
              </Link>
            </div>
          </div>
        ) : (
          groups.map((g) => (
            <div key={g.key}>
              <div className="day-head">
                <strong>{g.label}</strong>
                <span>{g.sub}</span>
              </div>
              <div className="stack">
                {g.runs.map((r) => (
                  <RunCard key={r.id} run={r} me={me} showDay={false} />
                ))}
              </div>
            </div>
          ))
        )}
      </section>

      {sheet && (
        <FilterSheet
          value={advanced}
          onChange={setAdvanced}
          onClose={() => setSheet(false)}
          resultCount={list.length}
          hasProfile={!!me}
        />
      )}
    </>
  );
}
