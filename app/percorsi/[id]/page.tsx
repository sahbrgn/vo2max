"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "../../../components/AppState";
import { Avatar } from "../../../components/Avatar";
import { fmtKm, upcomingOn } from "../../../components/ClubRoutes";
import { Icon } from "../../../components/Icon";
import { RunCard } from "../../../components/RunCard";
import { getMeetingPoint, meetingPointPlace } from "../../../lib/milano";
import { shortDate } from "../../../lib/time";
import type { ClubRoute } from "../../../lib/types";

const RouteMap = dynamic(() => import("../../../components/RouteMap"), {
  ssr: false,
  loading: () => <div className="map route-map map-loading">Caricamento mappa…</div>,
});

export default function RoutePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { runs, runners, me, call } = useApp();
  const [route, setRoute] = useState<ClubRoute | null | undefined>(undefined);

  useEffect(() => {
    fetch(`/api/routes/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setRoute)
      .catch(() => setRoute(null));
  }, [id]);

  if (route === undefined) return <p className="muted">Caricamento…</p>;
  if (route === null)
    return (
      <div className="card empty">
        <p className="flush">Percorso non trovato: forse è stato tolto.</p>
        <Link href="/percorsi" className="btn btn-primary">
          Vedi gli altri percorsi
        </Link>
      </div>
    );

  const mp = getMeetingPoint(route.meetingPoint);
  const author = runners.get(route.authorId);
  const next = upcomingOn(runs, route.id);

  async function remove() {
    if (!confirm("Togliere questo percorso dal club? Le uscite già create restano.")) return;
    try {
      await call(`/api/routes/${route!.id}`, {}, "DELETE");
      router.push("/percorsi");
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <>
      <div className="topbar">
        <Link href="/percorsi" className="icon-btn" aria-label="Indietro">
          <Icon name="back" size={20} />
        </Link>
      </div>
      <header className="hello" style={{ marginBottom: 12 }}>
        <h1>{route.name}</h1>
        <p className="small">
          Parte da {mp?.name ?? route.meetingPoint}
          {mp && ` · ${meetingPointPlace(mp)}`}
        </p>
      </header>
      <RouteMap route={route.route} mp={mp} />
      <div className="tiles3" style={{ marginTop: 12 }}>
        <div className="tile">
          <b>{fmtKm(route.distanceKm)}</b>
          <span>km</span>
        </div>
        <div className="tile">
          <b>{route.elevationGain ?? "–"}</b>
          <span>m di salita</span>
        </div>
        <div className="tile">
          <b>{next.length}</b>
          <span>{next.length === 1 ? "uscita" : "uscite"} in programma</span>
        </div>
      </div>
      {author && (
        <div className="route-author">
          <Avatar runner={author} size={30} />
          <span className="small">
            Pubblicato da <b>{author.id === me?.id ? "te" : author.name}</b> · {shortDate(route.createdAt)}
          </span>
        </div>
      )}
      <p className="note small" style={{ marginTop: 12 }}>
        <Icon name="lock" size={18} />
        <span>Inizio e fine della corsa originale sono tolti: nessuno vede da dove parte chi l&apos;ha pubblicato.</span>
      </p>
      {me && (
        <Link href={`/nuova?percorso=${route.id}`} className="btn btn-primary btn-lg" style={{ marginTop: 12, width: "100%" }}>
          <Icon name="plus" size={20} /> Organizza un&apos;uscita qui
        </Link>
      )}
      {next.length > 0 && (
        <section className="section">
          <div className="section-title">
            <h2>Uscite su questo percorso</h2>
          </div>
          <div className="stack">
            {next.map((r) => (
              <RunCard key={r.id} run={r} me={me} />
            ))}
          </div>
        </section>
      )}
      {me?.id === route.authorId && (
        <button className="btn" style={{ marginTop: 16 }} onClick={remove}>
          Togli il percorso
        </button>
      )}
    </>
  );
}
