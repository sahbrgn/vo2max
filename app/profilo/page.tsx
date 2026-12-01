"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "../../components/AppState";
import { PaceInput } from "../../components/PaceInput";
import { NEIGHBORHOODS } from "../../lib/milano";
import type { Runner } from "../../lib/types";

// Con il selettore chiunque può "diventare" un runner di esempio: online va abilitato esplicitamente.
const SHOW_DEMO_PROFILES =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_PROFILES === "on";

export default function ProfilePage() {
  const { me, runners, setMeId, call, loading } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [easyPace, setEasyPace] = useState<number | null>(null);
  const [marathonPace, setMarathonPace] = useState<number | null>(null);
  const [neighborhood, setNeighborhood] = useState("");
  const [goalRace, setGoalRace] = useState("");
  const [bio, setBio] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me) return;
    setName(me.name);
    setEasyPace(me.easyPace);
    setMarathonPace(me.marathonPace);
    setNeighborhood(me.neighborhood);
    setGoalRace(me.goalRace ?? "");
    setBio(me.bio ?? "");
  }, [me]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaved(false);
    if (easyPace == null || marathonPace == null) {
      setErr("Inserisci entrambi i ritmi nel formato min:sec.");
      return;
    }
    setBusy(true);
    try {
      const isNew = !me;
      const runner = await call<Runner>("/api/runners", {
        id: me?.id,
        name,
        easyPace,
        marathonPace,
        neighborhood,
        goalRace,
        bio,
      });
      setMeId(runner.id);
      if (isNew) router.push("/");
      else setSaved(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted">Caricamento…</p>;

  return (
    <div className="narrow">
      <h1>{me ? "Il tuo profilo" : "Crea il tuo profilo"}</h1>
      <p className="muted">Ritmo e quartiere servono a suggerirti i gruppi giusti, vicino a casa.</p>

      <form onSubmit={submit} className="form card">
        <label className="field">
          <span>Nome</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Es. Giulia R." maxLength={40} />
          <small>Nome e iniziale del cognome bastano.</small>
        </label>

        <div className="two-col">
          <PaceInput
            label="Ritmo facile"
            hint="Quello a cui riesci a chiacchierare."
            value={easyPace}
            onChange={setEasyPace}
          />
          <PaceInput
            label="Ritmo maratona"
            hint="Obiettivo o stima, anche dalla mezza."
            value={marathonPace}
            onChange={setMarathonPace}
          />
        </div>

        <label className="field">
          <span>Quartiere</span>
          <select value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)}>
            <option value="">Scegli…</option>
            {NEIGHBORHOODS.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
          <small>Non salviamo il tuo indirizzo: solo la zona.</small>
        </label>

        <label className="field">
          <span>Gara obiettivo (facoltativa)</span>
          <input
            value={goalRace}
            onChange={(e) => setGoalRace(e.target.value)}
            placeholder="Es. Milano Marathon 2027"
            maxLength={60}
          />
        </label>

        <label className="field">
          <span>Due righe su di te (facoltativo)</span>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} maxLength={200} />
        </label>

        {err && <p className="error-text">{err}</p>}
        {saved && <p className="ok-text">Profilo aggiornato.</p>}
        <button className="btn btn-primary" disabled={busy}>
          {me ? "Salva" : "Crea profilo"}
        </button>
      </form>

      {(SHOW_DEMO_PROFILES || me) && (
      <details className="demo card">
        <summary>{SHOW_DEMO_PROFILES ? "Prova il prototipo come un runner di esempio" : "Altre opzioni"}</summary>
        {SHOW_DEMO_PROFILES && (
        <>
        <p className="muted small">Comodo per vedere l&apos;app dal punto di vista di chi organizza un&apos;uscita.</p>
        <div className="demo-list">
          {[...runners.values()].slice(0, 10).map((r) => (
            <button
              key={r.id}
              className={`chip ${me?.id === r.id ? "on" : ""}`}
              onClick={() => {
                setMeId(r.id);
                router.push("/");
              }}
            >
              {r.name}
            </button>
          ))}
        </div>
        </>
        )}
        {me && (
          <button className="btn-link" onClick={() => setMeId(null)}>
            Esci dal profilo
          </button>
        )}
      </details>
      )}
    </div>
  );
}
