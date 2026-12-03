"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "../../../components/AppState";
import { KIND_ICON } from "../../../components/Events";
import { Icon } from "../../../components/Icon";
import { getDream, upcomingRaces } from "../../../lib/dreams";
import { fromRomeInputValue, toRomeInputValue } from "../../../lib/time";
import { EVENT_KIND_LABEL, type ClubEvent, type EventKind } from "../../../lib/types";

const KINDS: { k: EventKind; s: string }[] = [
  { k: "gara", s: "Andiamo insieme a una gara" },
  { k: "social", s: "Aperitivo, cena, festa" },
  { k: "speciale", s: "Test, pista, lungo speciale" },
];

export default function NewEventPage() {
  const { me, call, loading } = useApp();
  const router = useRouter();
  const [kind, setKind] = useState<EventKind | null>(null);
  const [raceId, setRaceId] = useState("");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [place, setPlace] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const races = upcomingRaces();

  // ?gara=<id>: ritrovo del club per quella gara, il giorno della gara.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("gara");
    const race = getDream(id);
    if (race?.kind !== "gara") return;
    pickRace(race.id);
    setKind("gara");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pickRace(id: string) {
    setRaceId(id);
    const race = getDream(id);
    if (!race) return;
    setTitle((t) => (t && !t.startsWith("Ritrovo ") ? t : `Ritrovo ${race.name}`));
    if (race.date) {
      const [y, m, d] = race.date.split("-").map(Number);
      setWhen(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}T08:00`);
    }
  }

  if (loading) return <p className="muted">Caricamento…</p>;
  if (!me)
    return (
      <div className="card empty" style={{ marginTop: 40 }}>
        <p className="flush">Crea il tuo profilo per organizzare un evento.</p>
        <Link href="/profilo" className="btn btn-primary">
          Crea il profilo
        </Link>
      </div>
    );

  const ok = !!kind && title.trim().length >= 3 && !!fromRomeInputValue(when) && place.trim().length >= 3 && (kind !== "gara" || !!raceId);

  async function publish() {
    const startsAt = fromRomeInputValue(when);
    if (!startsAt) return;
    setBusy(true);
    setErr(null);
    try {
      const e = await call<ClubEvent>("/api/events", { kind, title, startsAt: startsAt.toISOString(), place, description, raceId: kind === "gara" ? raceId : undefined });
      router.replace(`/eventi/${e.id}`);
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <div className="topbar">
        <button className="icon-btn" onClick={() => router.back()} aria-label="Indietro">
          <Icon name="back" size={20} />
        </button>
      </div>
      <header className="hello">
        <h1>Nuovo evento</h1>
      </header>
      <div className="form">
        <div className="field">
          <span>Che evento è?</span>
          <div className="options">
            {KINDS.map((o) => (
              <button key={o.k} type="button" className={`option ${kind === o.k ? "on" : ""}`} onClick={() => setKind(o.k)} aria-pressed={kind === o.k}>
                <span className="option-ico">
                  <Icon name={KIND_ICON[o.k]} />
                </span>
                <span>
                  <b>{EVENT_KIND_LABEL[o.k]}</b>
                  <small>{o.s}</small>
                </span>
                <span className="tick">{kind === o.k && <Icon name="check" size={16} stroke={3} />}</span>
              </button>
            ))}
          </div>
        </div>
        {kind === "gara" && (
          <label className="field">
            <span>Gara</span>
            <select value={raceId} onChange={(e) => pickRace(e.target.value)}>
              <option value="">Scegli la gara</option>
              {races.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span>Titolo</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Es. Aperitivo di Natale" />
        </label>
        <label className="field">
          <span>Quando</span>
          <input type="datetime-local" value={when} min={toRomeInputValue(new Date())} onChange={(e) => setWhen(e.target.value)} step={300} />
        </label>
        <label className="field">
          <span>Dove</span>
          <input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={120} placeholder="Es. Piazza Castello, davanti alla fontana" />
        </label>
        <label className="field">
          <span>Dettagli (facoltativi)</span>
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={600} placeholder="Programma, cosa portare…" />
        </label>
      </div>
      <div className="cta-space" />
      <div className="cta-bar">
        {err && (
          <p className="error-text small" role="alert" style={{ textAlign: "center" }}>
            {err}
          </p>
        )}
        <button className="btn btn-primary btn-lg btn-block" disabled={!ok || busy} onClick={publish}>
          {busy ? "Pubblico…" : "Pubblica l'evento"}
        </button>
      </div>
    </>
  );
}
