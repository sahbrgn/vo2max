"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "../../components/AppState";
import { PaceInput } from "../../components/PaceInput";
import { distanceKm, formatKm } from "../../lib/geo";
import { targetPace } from "../../lib/match";
import { MEETING_POINTS, getNeighborhood, meetingPointDetail } from "../../lib/milano";
import { estimatedMinutes, formatDuration } from "../../lib/pace";
import { fromRomeInputValue, romeDayAt, toRomeInputValue } from "../../lib/time";
import { RUN_TYPE_LABEL, type Run, type RunType } from "../../lib/types";

export default function NewRunPage() {
  const { me, call, loading } = useApp();
  const router = useRouter();

  const [type, setType] = useState<RunType>("easy");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState(() => toRomeInputValue(romeDayAt(new Date(), 1, 19, 0)));
  const [meetingPoint, setMeetingPoint] = useState("");
  const [distance, setDistance] = useState("10");
  const [paceMin, setPaceMin] = useState<number | null>(null);
  const [paceMax, setPaceMax] = useState<number | null>(null);
  const [maxParticipants, setMaxParticipants] = useState("10");
  const [description, setDescription] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const home = me ? getNeighborhood(me.neighborhood) : undefined;
  const points = useMemo(
    () =>
      MEETING_POINTS.map((mp) => ({ mp, d: home ? distanceKm(home, mp) : 0 })).sort((a, b) =>
        home ? a.d - b.d : a.mp.name.localeCompare(b.mp.name),
      ),
    [home],
  );

  if (loading) return <p className="muted">Caricamento…</p>;
  if (!me)
    return (
      <div className="empty card">
        <p>Per organizzare un&apos;uscita accedi e crea il tuo profilo.</p>
        <Link href="/profilo?next=%2Fnuova" className="btn btn-primary">
          Accedi
        </Link>
      </div>
    );

  function suggestPace() {
    const p = targetPace(me!, type);
    setPaceMin(p - 10);
    setPaceMax(p + 10);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const startsAt = fromRomeInputValue(when);
    if (!startsAt) return setErr("Data e ora non valide.");
    if (paceMin == null || paceMax == null) return setErr("Inserisci la fascia di ritmo del gruppo.");
    setBusy(true);
    try {
      const run = await call<Run>("/api/runs", {
        title,
        type,
        startsAt: startsAt.toISOString(),
        meetingPoint,
        distanceKm: Number(distance.replace(",", ".")),
        paceMin,
        paceMax,
        maxParticipants: Number(maxParticipants),
        description,
      });
      router.push(`/uscite/${run.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const dist = Number(distance.replace(",", "."));
  const est = paceMin && paceMax && dist > 0 ? estimatedMinutes(dist, paceMin, paceMax) : null;

  return (
    <div className="narrow">
      <h1>Organizza un&apos;uscita</h1>
      <p className="muted">Una fascia di ritmo chiara è la cosa più importante: così si iscrive chi sta davvero con il gruppo.</p>

      <form onSubmit={submit} className="form card">
        <div className="field">
          <span>Tipo</span>
          <div className="chips">
            {(Object.keys(RUN_TYPE_LABEL) as RunType[]).map((t) => (
              <button type="button" key={t} className={`chip ${type === t ? "on" : ""}`} onClick={() => setType(t)}>
                {RUN_TYPE_LABEL[t]}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>Titolo</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Es. Lungo 25 km sulla Martesana"
            maxLength={80}
          />
        </label>

        <div className="two-col">
          <label className="field">
            <span>Quando (ora di Milano)</span>
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </label>
          <label className="field">
            <span>Distanza</span>
            <div className="pace-input">
              <input inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value)} />
              <span className="suffix">km</span>
            </div>
          </label>
        </div>

        <label className="field">
          <span>Punto di ritrovo</span>
          <select value={meetingPoint} onChange={(e) => setMeetingPoint(e.target.value)}>
            <option value="">Scegli…</option>
            {[
              { label: "Milano", list: points.filter((p) => p.mp.city === "Milano") },
              { label: "Comuni vicini", list: points.filter((p) => p.mp.city !== "Milano") },
            ].map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.list.map(({ mp, d }) => (
                  <option key={mp.id} value={mp.id}>
                    {mp.name}
                    {meetingPointDetail(mp) && ` (${meetingPointDetail(mp)})`}
                    {home ? ` · ${formatKm(d)}` : ""}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {meetingPoint && <small>{MEETING_POINTS.find((m) => m.id === meetingPoint)?.notes}</small>}
        </label>

        <div className="two-col">
          <PaceInput label="Ritmo più veloce" value={paceMin} onChange={setPaceMin} />
          <PaceInput label="Ritmo più lento" value={paceMax} onChange={setPaceMax} />
        </div>
        <p className="small">
          <button type="button" className="btn-link" onClick={suggestPace}>
            Usa il mio ritmo per un&apos;uscita di tipo «{RUN_TYPE_LABEL[type].toLowerCase()}»
          </button>
          {est != null && <span className="muted"> · durata stimata {formatDuration(est)}</span>}
        </p>

        <label className="field">
          <span>Numero massimo di partecipanti</span>
          <input
            type="number"
            min={2}
            max={50}
            value={maxParticipants}
            onChange={(e) => setMaxParticipants(e.target.value)}
          />
        </label>

        <label className="field">
          <span>Dettagli (facoltativo)</span>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Percorso, rifornimenti, programma dell'allenamento…"
            maxLength={600}
          />
        </label>

        {err && <p className="error-text">{err}</p>}
        <button className="btn btn-primary" disabled={busy}>
          Pubblica uscita
        </button>
      </form>
    </div>
  );
}
