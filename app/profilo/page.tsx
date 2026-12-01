"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useApp } from "../../components/AppState";
import { LoginForm } from "../../components/LoginForm";
import { PaceInput } from "../../components/PaceInput";
import { DEMO_RUNNER_IDS } from "../../lib/demo";
import { NEIGHBORHOODS } from "../../lib/milano";
import type { Runner } from "../../lib/types";

// Con il selettore si entra come un runner di esempio: online va abilitato esplicitamente.
const SHOW_DEMO_PROFILES =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_PROFILES === "on";

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="muted">Caricamento…</p>}>
      <Profile />
    </Suspense>
  );
}

function Profile() {
  const { me, loggedIn, email, demo, loading } = useApp();
  const next = useSearchParams().get("next") ?? "/";

  if (loading) return <p className="muted">Caricamento…</p>;

  return (
    <div className="narrow">
      {!loggedIn ? (
        <>
          <h1>Entra in vo2max</h1>
          <p className="muted">Trova gruppi con il tuo ritmo, vicino a casa.</p>
          <LoginForm next={next} />
        </>
      ) : (
        <>
          <h1>{me ? "Il tuo profilo" : "Crea il tuo profilo"}</h1>
          <p className="muted">Ritmo e quartiere servono a suggerirti i gruppi giusti, vicino a casa.</p>
          <ProfileForm me={me} next={next} />
          <AccountBox email={email} demo={demo} />
        </>
      )}
      {SHOW_DEMO_PROFILES && (!loggedIn || demo) && <DemoPicker />}
    </div>
  );
}

function ProfileForm({ me, next }: { me: Runner | null; next: string }) {
  const { call } = useApp();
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
      await call<Runner>("/api/runners", { name, easyPace, marathonPace, neighborhood, goalRace, bio });
      if (isNew) router.push(next);
      else setSaved(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="form card">
      <label className="field">
        <span>Nome</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Es. Giulia R." maxLength={40} />
        <small>Nome e iniziale del cognome bastano: è quello che vedono gli altri.</small>
      </label>

      <div className="two-col">
        <PaceInput label="Ritmo facile" hint="Quello a cui riesci a chiacchierare." value={easyPace} onChange={setEasyPace} />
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
  );
}

function AccountBox({ email, demo }: { email: string | null; demo: boolean }) {
  const { call } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await call("/api/auth/logout");
      router.push("/");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card account">
      <h2 className="flush">Account</h2>
      {demo ? (
        <p className="muted small">Stai usando un runner di esempio: le modifiche sono visibili a tutti i visitatori della demo.</p>
      ) : (
        <p className="muted small">
          Accesso con <strong>{email}</strong>
        </p>
      )}
      <div className="account-actions">
        <button className="btn" onClick={logout} disabled={busy}>
          Esci
        </button>
        {!demo && (
          <Link href="/elimina-account" className="btn btn-danger">
            Elimina account
          </Link>
        )}
      </div>
    </section>
  );
}

function DemoPicker() {
  const { runners, me, call } = useApp();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const demoRunners = DEMO_RUNNER_IDS.map((id) => runners.get(id)).filter((r): r is Runner => !!r);
  if (demoRunners.length === 0) return null;

  return (
    <details className="demo card">
      <summary>Prova il prototipo come un runner di esempio</summary>
      <p className="muted small">Comodo per vedere l&apos;app dal punto di vista di chi organizza un&apos;uscita.</p>
      <div className="demo-list">
        {demoRunners.map((r) => (
          <button
            key={r.id}
            className={`chip ${me?.id === r.id ? "on" : ""}`}
            onClick={async () => {
              try {
                await call("/api/auth/demo", { runnerId: r.id });
                router.push("/");
              } catch (e) {
                setErr((e as Error).message);
              }
            }}
          >
            {r.name}
          </button>
        ))}
      </div>
      {err && <p className="error-text small">{err}</p>}
    </details>
  );
}
