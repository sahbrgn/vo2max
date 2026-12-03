"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useApp } from "../../components/AppState";
import { LoginForm } from "../../components/LoginForm";
import { PaceInput } from "../../components/PaceInput";
import { PhotoBox } from "../../components/PhotoBox";
import { Avatar } from "../../components/Avatar";
import { Icon } from "../../components/Icon";
import { ZoneSelect } from "../../components/ZoneSelect";
import { NotifyBox } from "../../components/NotifyBox";
import { MyRuns } from "../../components/MyRuns";
import { BadgesBox } from "../../components/BadgesBox";
import { BuddiesBox } from "../../components/Buddies";
import { VerifyBox } from "../../components/Verified";
import { DreamSelect } from "../../components/DreamSelect";
import { applyTheme, readTheme, type ThemeChoice } from "../../components/theme";
import { DEMO_RUNNER_IDS } from "../../lib/demo";
import { readInviter } from "../../lib/invite";
import type { Gender, Runner } from "../../lib/types";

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
  const { me, loggedIn, email, demo, loading, runners } = useApp();
  const next = useSearchParams().get("next") ?? "/";
  const cheers = me ? (runners.get(me.id)?.cheersReceived ?? 0) : 0;

  if (loading) return <p className="muted">Caricamento…</p>;

  return (
    <div className="narrow">
      {!loggedIn ? (
        <>
          <header className="page-title">
            <h1>Entra in Nafas</h1>
            <p>Unisciti a Nafas Run Club: gruppi con il tuo ritmo, vicino a casa. Niente password, ti mandiamo un link.</p>
          </header>
          <LoginForm next={next} />
        </>
      ) : (
        <>
          <header className="page-title">
            <h1>{me ? "Il tuo profilo" : "Crea il tuo profilo"}</h1>
            <p>Ritmo e zona servono a suggerirti i gruppi giusti, vicino a casa.</p>
          </header>
          {me && <PhotoBox me={me} />}
          {cheers > 0 && (
            <p className="note small cheers-note">
              <Icon name="clap" size={20} />
              <span>
                <b>{cheers === 1 ? "1 applauso" : `${cheers} applausi`}</b> da chi ha corso con te.
              </span>
            </p>
          )}
          {me && <VerifyBox me={runners.get(me.id) ?? me} />}
          {me && <BadgesBox />}
          {me && (
            <Link href="/statistiche" className="card link-card">
              <Icon name="gauge" size={22} />
              <span>
                <b>Le tue statistiche</b>
                <small className="muted">Km a settimana, record, abitudini</small>
              </span>
              <Icon name="next" size={18} />
            </Link>
          )}
          {me && (
            <Link href="/sconti" className="card link-card">
              <Icon name="star" size={22} />
              <span>
                <b>Tessera e sconti</b>
                <small className="muted">Negozi di quartiere convenzionati</small>
              </span>
              <Icon name="next" size={18} />
            </Link>
          )}
          {me && <BuddiesBox me={me} runners={runners} />}
          {me && <MyRuns />}
          <ProfileForm me={me} next={next} />
          {me && <NotifyBox />}
          {me && <BlockedBox />}
          <AccountBox email={email} demo={demo} />
        </>
      )}
      <ThemeBox />
      {SHOW_DEMO_PROFILES && (!loggedIn || demo) && <DemoPicker />}
      <p className="links">
        <Link href="/privacy">Informativa privacy</Link> · <Link href="/elimina-account">Elimina account</Link> · Mappe ©
        OpenStreetMap
      </p>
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
  const [dream, setDream] = useState("");
  const [bio, setBio] = useState("");
  const [gender, setGender] = useState<Gender | "">("");
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me) return;
    setName(me.name);
    setEasyPace(me.easyPace);
    setMarathonPace(me.marathonPace);
    setNeighborhood(me.neighborhood);
    setGoalRace(me.dreamId ? "" : (me.goalRace ?? ""));
    setDream(me.dreamId ?? (me.goalRace ? "altro" : ""));
    setBio(me.bio ?? "");
    setGender(me.gender ?? "");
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
      const dreamId = dream && dream !== "altro" ? dream : undefined;
      await call<Runner>("/api/runners", { name, easyPace, marathonPace, neighborhood, dreamId, goalRace: dream === "altro" ? goalRace : "", bio, gender: gender || undefined, ...(isNew ? { invitedBy: readInviter() } : {}) });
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
      {!me && <p className="note flush">Ultimo passo: 4 informazioni e sei dentro.</p>}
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
        <span>Quartiere o comune</span>
        <ZoneSelect value={neighborhood} onChange={setNeighborhood} />
        <small>Un quartiere di Milano o un comune vicino. Non salviamo il tuo indirizzo: solo la zona.</small>
      </label>

      <div className="field">
        <span>Il mio sogno</span>
        <DreamSelect value={dream} onChange={setDream} />
        {dream === "altro" && (
          <input
            value={goalRace}
            onChange={(e) => setGoalRace(e.target.value)}
            placeholder="Es. Maratona di Berlino 2027"
            maxLength={60}
            aria-label="Il mio sogno, scritto a mano"
          />
        )}
        <small>Ti facciamo incontrare chi corre verso lo stesso traguardo, con un ritmo simile al tuo.</small>
      </div>

      <label className="field">
        <span>Due righe su di te (facoltativo)</span>
        <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} maxLength={200} />
      </label>

      <div className="field">
        <span>Genere (facoltativo)</span>
        <div className="chips wrap">
          {(
            [
              ["", "Preferisco non dirlo"],
              ["donna", "Donna"],
              ["uomo", "Uomo"],
              ["altro", "Altro"],
            ] as const
          ).map(([v, l]) => (
            <button type="button" key={v} className={`chip ${gender === v ? "on" : ""}`} onClick={() => setGender(v)} aria-pressed={gender === v}>
              {l}
            </button>
          ))}
        </div>
        <small>
          <Icon name="lock" size={13} /> Non lo vede nessuno. Serve solo per le uscite solo donne.
        </small>
      </div>

      {err && <p className="error-text">{err}</p>}
      {saved && <p className="ok-text">Profilo aggiornato.</p>}
      <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
        {me ? "Salva le modifiche" : "Crea il profilo"}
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

const THEMES: { v: ThemeChoice; l: string }[] = [
  { v: "dark", l: "Scuro" },
  { v: "light", l: "Chiaro" },
  { v: "auto", l: "Automatico" },
];

/** Aspetto dell'app: scuro (predefinito), chiaro o come il telefono. */
function ThemeBox() {
  const [theme, setTheme] = useState<ThemeChoice>("dark");
  useEffect(() => setTheme(readTheme()), []);
  return (
    <section className="card account">
      <h2 className="flush">Aspetto</h2>
      <p className="muted small" style={{ margin: "4px 0 12px" }}>
        &quot;Automatico&quot; segue l&apos;impostazione chiaro/scuro del telefono.
      </p>
      <div className="segmented" role="group" aria-label="Aspetto">
        {THEMES.map((t) => (
          <button
            key={t.v}
            aria-pressed={theme === t.v}
            onClick={() => {
              applyTheme(t.v);
              setTheme(t.v);
            }}
          >
            {t.l}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Utenti bloccati, con la possibilità di sbloccarli. */
function BlockedBox() {
  const { blocked, runners, call } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const list = [...blocked].map((id) => runners.get(id)).filter((r): r is Runner => !!r);
  return (
    <section className="card account">
      <h2 className="flush">Utenti bloccati</h2>
      {list.length === 0 ? (
        <p className="muted small">Nessuno. Puoi bloccare qualcuno dal menu ⋯ accanto a un suo messaggio.</p>
      ) : (
        <ul className="people">
          {list.map((r) => (
            <li key={r.id}>
              <Avatar runner={r} size={36} />
              <div style={{ flex: 1 }}>
                <b>{r.name}</b>
              </div>
              <button
                className="btn btn-sm"
                disabled={busy === r.id}
                onClick={async () => {
                  setBusy(r.id);
                  try {
                    await call("/api/blocks", { runnerId: r.id, action: "unblock" });
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                Sblocca
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
