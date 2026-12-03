"use client";

import { useCallback, useEffect, useState } from "react";
import { activityPace, formatDuration } from "../lib/activity";
import { monthRange } from "../lib/challenge";
import { formatPace } from "../lib/pace";
import { shortDate, TZ } from "../lib/time";
import type { Activity, ClubRoute } from "../lib/types";
import Link from "next/link";
import { MIN_ROUTE_POINTS } from "../lib/routes";
import { ActivityUpload, ExportHelp } from "./ActivityUpload";
import { useApp } from "./AppState";
import { Icon } from "./Icon";
import { RouteShape } from "./RouteShape";
import { StorySheet } from "./StorySheet";

const fmtKm = (km: number) => km.toLocaleString("it-IT", { maximumFractionDigits: km >= 100 ? 0 : 1 });
const day = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString("it-IT", { timeZone: TZ, ...opts });

/** Titolo di una corsa: quello dell'uscita, oppure "Corsa del martedì". */
function activityTitle(a: Activity, runTitle?: string): string {
  if (runTitle) return runTitle;
  const h = Number(new Date(a.startedAt).toLocaleString("it-IT", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }));
  const part = h < 12 ? "mattina" : h < 18 ? "pomeriggio" : "sera";
  return `Corsa del ${day(a.startedAt, { weekday: "long" })} ${part}`;
}

/** "Le mie corse": le corse registrate (file dell'orologio), visibili solo a me. */
export function MyRuns() {
  const { runs, call } = useApp();
  const [list, setList] = useState<Activity[] | null>(null);
  const [story, setStory] = useState<Activity | null>(null);
  // Pubblicare una corsa come percorso del club.
  const [publishing, setPublishing] = useState<string | null>(null);
  const [routeName, setRouteName] = useState("");
  const [published, setPublished] = useState<Record<string, ClubRoute>>({});
  const [pubErr, setPubErr] = useState<string | null>(null);

  async function publish(a: Activity) {
    setPubErr(null);
    try {
      const route = await call<ClubRoute>("/api/routes", { activityId: a.id, name: routeName });
      setPublished((p) => ({ ...p, [a.id]: route }));
      setPublishing(null);
      setRouteName("");
    } catch (e) {
      setPubErr((e as Error).message);
    }
  }

  const load = useCallback(async () => {
    const res = await fetch("/api/me/activities");
    if (res.ok) setList(await res.json());
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const runTitle = (a: Activity) => (a.runId ? runs.find((r) => r.id === a.runId)?.title : undefined);

  async function remove(a: Activity) {
    if (!confirm("Togliere questa corsa?")) return;
    await call(`/api/me/activities/${a.id}`, {}, "DELETE").catch((e: Error) => alert(e.message));
    load();
  }

  const { from, to } = monthRange();
  const month = (list ?? []).filter((a) => {
    const t = new Date(a.startedAt);
    return t >= from && t < to;
  });
  const monthKm = month.reduce((s, a) => s + a.distanceKm, 0);
  const monthName = from.toLocaleDateString("it-IT", { timeZone: TZ, month: "long" });

  return (
    <section className="card my-runs">
      <div className="section-title">
        <h2 className="flush">
          <Icon name="route" size={20} /> Le mie corse
        </h2>
        <span className="muted small">
          <Icon name="lock" size={14} /> Le vedi solo tu
        </span>
      </div>

      {list && list.length > 0 && (
        <div className="month-total">
          <b>{fmtKm(monthKm)} km</b>
          <span className="muted small">
            a {monthName} · {month.length === 1 ? "1 corsa" : `${month.length} corse`}
          </span>
        </div>
      )}

      <ActivityUpload onSaved={load} />
      <ExportHelp />

      {list && list.length > 0 && (
        <ul className="activity-list">
          {list.map((a) => (
            <li key={a.id}>
              <RouteShape route={a.route} size={52} />
              <div className="activity-main">
                <b>{activityTitle(a, runTitle(a))}</b>
                <small className="muted">
                  {day(a.startedAt, { day: "numeric", month: "short" })} · {fmtKm(a.distanceKm)} km · {formatDuration(a.durationSec)} ·{" "}
                  {formatPace(activityPace(a))}/km
                </small>
                {a.runId && (
                  <small className="activity-tag">
                    <Icon name="users" size={13} /> Uscita di gruppo
                  </small>
                )}
              </div>
              {a.route.length >= MIN_ROUTE_POINTS && !published[a.id] && (
                <button
                  className="icon-btn"
                  onClick={() => {
                    setPublishing(publishing === a.id ? null : a.id);
                    setPubErr(null);
                  }}
                  aria-label="Pubblica come percorso del club"
                  aria-expanded={publishing === a.id}
                >
                  <Icon name="flag" size={19} />
                </button>
              )}
              <button className="icon-btn" onClick={() => setStory(a)} aria-label="Card per le storie">
                <Icon name="share" size={19} />
              </button>
              <button className="icon-btn" onClick={() => remove(a)} aria-label="Togli la corsa">
                <Icon name="close" size={19} />
              </button>
              {published[a.id] && (
                <p className="publish-done small">
                  <Icon name="check" size={15} /> Pubblicato nei{" "}
                  <Link href={`/percorsi/${published[a.id].id}`}>percorsi del club</Link>
                </p>
              )}
              {publishing === a.id && (
                <form
                  className="publish-route"
                  onSubmit={(e) => {
                    e.preventDefault();
                    publish(a);
                  }}
                >
                  <small className="muted">Diventa un percorso del club, visibile a tutti. Inizio e fine restano nascosti.</small>
                  <div className="publish-row">
                    <input
                      value={routeName}
                      onChange={(e) => setRouteName(e.target.value)}
                      placeholder="Nome, es. Giro lungo del Sempione"
                      maxLength={60}
                      aria-label="Nome del percorso"
                    />
                    <button className="btn btn-sm btn-primary" disabled={routeName.trim().length < 3}>
                      Pubblica
                    </button>
                  </div>
                  {pubErr && <small className="error-text">{pubErr}</small>}
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {list && list.length === 0 && <p className="small muted flush">Ancora nessuna corsa: carica il file della tua ultima uscita.</p>}

      {story && (
        <StorySheet
          fileName={`nafas-corsa-${story.id}.png`}
          onClose={() => setStory(null)}
          content={{
            kicker: `Corsa · ${day(story.startedAt, { weekday: "long", day: "numeric", month: "long" })}`,
            title: activityTitle(story, runTitle(story)),
            date: shortDate(story.startedAt),
            big: { value: fmtKm(story.distanceKm), unit: "km" },
            route: story.route,
            stats: [
              { value: fmtKm(story.distanceKm), label: "km" },
              { value: formatDuration(story.durationSec), label: "tempo" },
              { value: formatPace(activityPace(story)), label: "min/km" },
            ],
            rows: [
              ["Distanza", `${fmtKm(story.distanceKm)} km`],
              ["Tempo", formatDuration(story.durationSec)],
              ["Ritmo", `${formatPace(activityPace(story))} /km`],
              ...(story.elevationGain ? [["Dislivello", `${story.elevationGain} m`] as [string, string]] : []),
              ["Partenza", new Date(story.startedAt).toLocaleTimeString("it-IT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })],
              ...(story.runId ? [["Con", "Nafas Run Club"] as [string, string]] : []),
            ],
          }}
        />
      )}
    </section>
  );
}
