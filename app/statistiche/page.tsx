"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "../../components/AppState";
import { Icon } from "../../components/Icon";
import { WeeklyChart } from "../../components/WeeklyChart";
import { getMeetingPoint } from "../../lib/milano";
import { formatPace } from "../../lib/pace";
import type { Stats } from "../../lib/stats";
import { shortDate, TZ } from "../../lib/time";

const fmt = (km: number) => km.toLocaleString("it-IT", { maximumFractionDigits: km >= 100 ? 0 : 1 });
const runsLabel = (n: number) => (n === 1 ? "1 corsa" : `${n} corse`);
const TIME_LABEL = { mattina: "Di mattina", pranzo: "In pausa pranzo", pomeriggio: "Di pomeriggio", sera: "La sera" };

/** Le mie statistiche: le vedo solo io. */
export default function StatsPage() {
  const { me, loading } = useApp();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!me) return;
    fetch("/api/me/stats", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setStats)
      .catch(() => {});
  }, [me]);

  if (loading) return <p className="muted">Caricamento…</p>;
  if (!me)
    return (
      <div className="card empty">
        <p className="flush">Crea il tuo profilo per vedere le tue statistiche.</p>
        <Link href="/profilo" className="btn btn-primary">
          Crea il profilo
        </Link>
      </div>
    );

  const year = new Date().toLocaleDateString("it-IT", { timeZone: TZ, year: "numeric" });
  const month = new Date().toLocaleDateString("it-IT", { timeZone: TZ, month: "long" });
  const trend = stats?.pace30 && stats.pacePrev30 ? stats.pace30 - stats.pacePrev30 : null;
  const mp = stats?.favoritePoint ? getMeetingPoint(stats.favoritePoint.id) : undefined;

  return (
    <>
      <div className="topbar">
        <Link href="/profilo" className="icon-btn" aria-label="Indietro">
          <Icon name="back" size={20} />
        </Link>
        <span className="muted small">
          <Icon name="lock" size={14} /> Le vedi solo tu
        </span>
      </div>
      <header className="hello" style={{ marginBottom: 12 }}>
        <h1>Le tue statistiche</h1>
        <p className="small">Corse caricate e uscite di gruppo in cui hai detto &quot;c&apos;ero&quot;.</p>
      </header>

      {!stats ? (
        <p className="muted">Caricamento…</p>
      ) : stats.total.runs === 0 ? (
        <div className="card empty">
          <Icon name="gauge" size={24} />
          <p className="flush">Ancora niente da contare: carica una corsa o conferma &quot;c&apos;ero&quot; dopo un&apos;uscita.</p>
          <Link href="/profilo" className="btn btn-primary">
            Carica una corsa
          </Link>
        </div>
      ) : (
        <>
          <div className="tiles3">
            <div className="tile">
              <b>{fmt(stats.week.km)}</b>
              <span>km questa settimana</span>
            </div>
            <div className="tile">
              <b>{fmt(stats.month.km)}</b>
              <span>km a {month}</span>
            </div>
            <div className="tile">
              <b>{fmt(stats.year.km)}</b>
              <span>km nel {year}</span>
            </div>
          </div>

          <section className="card" style={{ marginTop: 12 }}>
            <div className="section-title">
              <h2 className="flush">Km a settimana</h2>
              <span className="muted small">ultime 12</span>
            </div>
            <WeeklyChart weeks={stats.weeks} />
          </section>

          <section className="section">
            <div className="section-title">
              <h2>Record</h2>
            </div>
            <div className="stat-list card">
              {stats.longest && (
                <div className="stat-row">
                  <Icon name="route" size={20} />
                  <span>Corsa più lunga</span>
                  <b>{fmt(stats.longest.km)} km</b>
                  <small className="muted">{shortDate(stats.longest.at)}</small>
                </div>
              )}
              {stats.bestPace && (
                <div className="stat-row">
                  <Icon name="bolt" size={20} />
                  <span>Ritmo migliore</span>
                  <b>{formatPace(stats.bestPace.pace)} /km</b>
                  <small className="muted">
                    {fmt(stats.bestPace.km)} km · {shortDate(stats.bestPace.at)}
                  </small>
                </div>
              )}
              {stats.bestWeek && (
                <div className="stat-row">
                  <Icon name="trophy" size={20} />
                  <span>Settimana migliore</span>
                  <b>{fmt(stats.bestWeek.km)} km</b>
                  <small className="muted">dal {shortDate(stats.bestWeek.start)}</small>
                </div>
              )}
              <div className="stat-row">
                <Icon name="repeat" size={20} />
                <span>Settimane di fila</span>
                <b>{stats.streak}</b>
                <small className="muted">{stats.streak ? "con almeno una corsa" : "corri questa settimana per iniziare"}</small>
              </div>
            </div>
          </section>

          <section className="section">
            <div className="section-title">
              <h2>Come corri</h2>
            </div>
            <div className="stat-list card">
              <div className="stat-row">
                <Icon name="users" size={20} />
                <span>Con il club</span>
                <b>
                  {stats.total.group} su {stats.total.runs}
                </b>
                <small className="muted">{runsLabel(stats.total.runs)} in tutto · {fmt(stats.total.km)} km</small>
              </div>
              {stats.pace30 && (
                <div className="stat-row">
                  <Icon name="gauge" size={20} />
                  <span>Ritmo medio, 30 giorni</span>
                  <b>{formatPace(stats.pace30)} /km</b>
                  <small className="muted">
                    {trend == null
                      ? "dalle corse caricate"
                      : trend < 0
                        ? `${-trend} s/km più veloce del mese prima`
                        : trend > 0
                          ? `${trend} s/km più lento del mese prima`
                          : "uguale al mese prima"}
                  </small>
                </div>
              )}
              {mp && (
                <div className="stat-row">
                  <Icon name="pin" size={20} />
                  <span>Ritrovo preferito</span>
                  <b>{mp.name}</b>
                  <small className="muted">{runsLabel(stats.favoritePoint!.runs)}</small>
                </div>
              )}
              {stats.favoriteTime && (
                <div className="stat-row">
                  <Icon name={stats.favoriteTime === "sera" ? "moon" : "sun"} size={20} />
                  <span>Quando corri di più</span>
                  <b>{TIME_LABEL[stats.favoriteTime]}</b>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}
