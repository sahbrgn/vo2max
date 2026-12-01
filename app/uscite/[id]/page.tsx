"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "../../../components/AppState";
import { FitBadge } from "../../../components/FitBadge";
import { formatKm } from "../../../lib/geo";
import { distanceFromHome, isFull, paceFit, targetPace } from "../../../lib/match";
import { getMeetingPoint, meetingPointPlace } from "../../../lib/milano";
import { estimatedMinutes, formatDuration, formatPace, formatPaceRange } from "../../../lib/pace";
import { formatDateTime, formatStamp } from "../../../lib/time";
import { RUN_TYPE_LABEL, type Run } from "../../../lib/types";

export default function RunPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { runs, runners, me, loading, call } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");

  const run = runs.find((r) => r.id === id);
  if (loading) return <p className="muted">Caricamento…</p>;
  if (!run)
    return (
      <div className="empty card">
        <p>Uscita non trovata: forse è stata annullata.</p>
        <Link href="/">Torna alle uscite</Link>
      </div>
    );

  const mp = getMeetingPoint(run.meetingPoint);
  const joined = me ? run.participants.includes(me.id) : false;
  const isOrganizer = me?.id === run.organizerId;
  const past = new Date(run.startsAt) < new Date();
  const fit = me ? paceFit(me, run) : null;
  const dist = me ? distanceFromHome(me, run) : null;

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const join = (action: "join" | "leave") =>
    act(() => call<Run>(`/api/runs/${run.id}/join`, { action }));

  const cancel = () => {
    if (!confirm("Annullare l'uscita? I partecipanti non la vedranno più.")) return;
    act(async () => {
      await call(`/api/runs/${run.id}`, {}, "DELETE");
      router.push("/");
    });
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    act(async () => {
      await call(`/api/runs/${run.id}/messages`, { text });
      setText("");
    });
  };

  const mapsUrl = mp ? `https://www.openstreetmap.org/?mlat=${mp.lat}&mlon=${mp.lng}#map=17/${mp.lat}/${mp.lng}` : null;

  return (
    <article className="detail">
      <Link href="/" className="back">
        ← Uscite
      </Link>
      <div className="run-tags">
        <span className={`tag tag-${run.type}`}>{RUN_TYPE_LABEL[run.type]}</span>
        {fit && <FitBadge fit={fit} />}
      </div>
      <h1>{run.title}</h1>
      <p className="lead">{formatDateTime(run.startsAt)}</p>

      <div className="stats-grid">
        <div className="stat">
          <span>Distanza</span>
          <strong>{String(run.distanceKm).replace(".", ",")} km</strong>
        </div>
        <div className="stat">
          <span>Ritmo</span>
          <strong>{formatPaceRange(run.paceMin, run.paceMax)}</strong>
        </div>
        <div className="stat">
          <span>Durata stimata</span>
          <strong>{formatDuration(estimatedMinutes(run.distanceKm, run.paceMin, run.paceMax))}</strong>
        </div>
        <div className="stat">
          <span>Posti</span>
          <strong>
            {run.participants.length}/{run.maxParticipants}
          </strong>
        </div>
      </div>

      {me && fit && fit !== "perfetto" && (
        <p className={`note ${fit === "fuori" ? "note-warn" : ""}`}>
          Per un&apos;uscita di questo tipo il tuo ritmo di riferimento è circa{" "}
          <strong>{formatPace(targetPace(me, run.type))}/km</strong>.{" "}
          {fit === "fuori"
            ? "Il gruppo va a un ritmo piuttosto diverso dal tuo: valuta bene prima di iscriverti."
            : "Sei poco fuori dalla fascia del gruppo: dovresti riuscire a stare con loro."}
        </p>
      )}

      {run.description && <p className="description">{run.description}</p>}

      <section className="card">
        <h2>📍 {mp?.name}</h2>
        <p className="muted">
          {mp && meetingPointPlace(mp)}
          {dist != null && <> · {formatKm(dist)} da casa</>}
          {mp?.loopKm && <> · giro da {String(mp.loopKm).replace(".", ",")} km</>}
        </p>
        <p>{mp?.notes}</p>
        {mapsUrl && (
          <a href={mapsUrl} target="_blank" rel="noreferrer">
            Apri sulla mappa ↗
          </a>
        )}
      </section>

      <div className="actions">
        {past ? (
          <p className="muted">Questa uscita è già partita.</p>
        ) : !me ? (
          <Link href={`/profilo?next=${encodeURIComponent(`/uscite/${run.id}`)}`} className="btn btn-primary">
            Accedi per partecipare
          </Link>
        ) : isOrganizer ? (
          <>
            <span className="tag tag-joined">Sei l&apos;organizzatore</span>
            <button className="btn btn-danger" onClick={cancel} disabled={busy}>
              Annulla uscita
            </button>
          </>
        ) : joined ? (
          <button className="btn" onClick={() => join("leave")} disabled={busy}>
            Non partecipo più
          </button>
        ) : isFull(run) ? (
          <button className="btn" disabled>
            Al completo
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => join("join")} disabled={busy}>
            Partecipo
          </button>
        )}
      </div>
      {err && <p className="error-text">{err}</p>}

      <section>
        <h2>Partecipanti</h2>
        <ul className="people">
          {run.participants.map((pid) => {
            const p = runners.get(pid);
            if (!p) return null;
            return (
              <li key={pid}>
                <span className="avatar">{p.name[0]}</span>
                <div>
                  <strong>
                    {p.name}
                    {pid === run.organizerId && <span className="muted small"> · organizza</span>}
                    {pid === me?.id && <span className="muted small"> · tu</span>}
                  </strong>
                  <span className="muted small">
                    Facile {formatPace(p.easyPace)} · Maratona {formatPace(p.marathonPace)}
                    {p.goalRace && <> · {p.goalRace}</>}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2>Chat dell&apos;uscita</h2>
        <div className="chat card">
          {run.messages.length === 0 && <p className="muted small">Nessun messaggio. Rompi il ghiaccio!</p>}
          {run.messages.map((m) => (
            <div key={m.id} className={`msg ${m.authorId === me?.id ? "mine" : ""}`}>
              <span className="msg-author">
                {runners.get(m.authorId)?.name ?? "Runner"} · {formatStamp(m.at)}
              </span>
              <p>{m.text}</p>
            </div>
          ))}
          {joined ? (
            <form onSubmit={send} className="chat-form">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Scrivi al gruppo…"
                maxLength={500}
              />
              <button className="btn btn-primary" disabled={busy || !text.trim()}>
                Invia
              </button>
            </form>
          ) : (
            <p className="muted small">Iscriviti per scrivere nella chat.</p>
          )}
        </div>
      </section>
    </article>
  );
}
