"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../components/AppState";
import { Icon, type IconName } from "../../components/Icon";
import { PaceInput } from "../../components/PaceInput";
import { MAX_PACE_GROUPS } from "../../lib/validate";
import { RouteShape } from "../../components/RouteShape";
import { distanceKm, formatKm } from "../../lib/geo";
import { targetPace } from "../../lib/match";
import { MEETING_POINTS, getMeetingPoint, getNeighborhood, meetingPointDetail } from "../../lib/milano";
import { estimatedMinutes, formatDuration, formatPace } from "../../lib/pace";
import { TZ, fromRome, romeDayAt, romeParts } from "../../lib/time";
import { RUN_TYPE_LABEL, type ClubRoute, type Run, type RunType } from "../../lib/types";
import { suggestTitle } from "../../lib/ui";
import { DREAMS, getDream } from "../../lib/dreams";

const TYPES: { type: RunType; icon: IconName; hint: string; km: number }[] = [
  { type: "easy", icon: "leaf", hint: "Ritmo tranquillo, si chiacchiera", km: 8 },
  { type: "lungo", icon: "route", hint: "La distanza lunga, di solito nel weekend", km: 20 },
  { type: "medio", icon: "gauge", hint: "Un tratto al ritmo della gara", km: 12 },
  { type: "ripetute", icon: "repeat", hint: "Tratti veloci con recupero", km: 10 },
];
const TIMES = ["07:00", "08:00", "09:00", "13:00", "18:30", "19:00", "19:30"];
const STEPS = ["Che allenamento?", "Quando?", "Dove vi trovate?", "Distanza e ritmo", "Controlla e pubblica"];

export default function NewRunPage() {
  const { me, call, loading } = useApp();
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [type, setType] = useState<RunType | null>(null);
  const [dayOffset, setDayOffset] = useState<number | null>(null);
  const [time, setTime] = useState<string>("");
  const [meetingPoint, setMeetingPoint] = useState("");
  const [km, setKm] = useState(10);
  const [paceMin, setPaceMin] = useState<number | null>(null);
  const [paceMax, setPaceMax] = useState<number | null>(null);
  const [maxParticipants, setMaxParticipants] = useState(10);
  const [title, setTitle] = useState("");
  const [titleEdited, setTitleEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [forRace, setForRace] = useState<string | null>(null);
  const [meetingDetail, setMeetingDetail] = useState("");
  const [repeatWeeks, setRepeatWeeks] = useState(0);
  // Sottogruppi per ritmo: null = un solo gruppo.
  const [groups, setGroups] = useState<(number | null)[] | null>(null);
  const [beginner, setBeginner] = useState(false);
  const [noDrop, setNoDrop] = useState(false);
  const [womenOnly, setWomenOnly] = useState(false);
  // Uscita su un percorso del club (?percorso=…): ritrovo e distanza arrivano dal percorso.
  const [route, setRoute] = useState<ClubRoute | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("percorso");
    if (!id) return;
    fetch(`/api/routes/${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((r: ClubRoute | null) => {
        if (!r) return;
        setRoute(r);
        setMeetingPoint(r.meetingPoint);
        setKm(Math.max(1, Math.min(50, Math.round(r.distanceKm))));
        setTitle(r.name);
        setTitleEdited(true);
      })
      .catch(() => {});
  }, []);

  // Preparazione per: la gara da cui arrivo (?gara=…) o il mio sogno.
  useEffect(() => {
    if (forRace !== null) return;
    const fromUrl = new URLSearchParams(window.location.search).get("gara");
    if (getDream(fromUrl)) setForRace(fromUrl!);
    else if (me) setForRace(me.dreamId ?? "");
  }, [me, forRace]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const now = new Date();
  const days = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const d = romeDayAt(new Date(), i, 12);
        const label =
          i === 0 ? "Oggi" : i === 1 ? "Domani" : d.toLocaleDateString("it-IT", { timeZone: TZ, weekday: "short", day: "numeric" });
        return { i, label: label.charAt(0).toUpperCase() + label.slice(1) };
      }),
    [],
  );

  const home = me ? getNeighborhood(me.neighborhood) : undefined;
  const points = useMemo(
    () =>
      MEETING_POINTS.map((mp) => ({ mp, d: home ? distanceKm(home, mp) : 0 })).sort((a, b) =>
        home ? a.d - b.d : a.mp.name.localeCompare(b.mp.name),
      ),
    [home],
  );

  const startsAt = useMemo(() => {
    if (dayOffset == null || !/^\d{2}:\d{2}$/.test(time)) return null;
    const base = romeParts(romeDayAt(new Date(), dayOffset, 12));
    const [h, m] = time.split(":").map(Number);
    return fromRome(base.year, base.month, base.day, h, m);
  }, [dayOffset, time]);

  if (loading) return <p className="muted">Caricamento…</p>;
  if (!me)
    return (
      <>
        <header className="page-title">
          <h1>Organizza un&apos;uscita</h1>
          <p>Scegli giorno, ritrovo e ritmo: gli altri runner si iscrivono con un tocco.</p>
        </header>
        <div className="card empty">
          <p className="flush">Per organizzare un&apos;uscita accedi e crea il tuo profilo.</p>
          <Link href="/profilo?next=%2Fnuova" className="btn btn-primary btn-lg btn-block">
            Accedi
          </Link>
          <Link href="/" className="btn btn-ghost btn-block">
            Torna alle uscite
          </Link>
        </div>
      </>
    );

  function chooseType(t: RunType) {
    setType(t);
    const p = targetPace(me!, t);
    setPaceMin(p - 10);
    setPaceMax(p + 10);
    if (!route) setKm(TYPES.find((x) => x.type === t)!.km);
  }

  const autoTitle = type && meetingPoint ? suggestTitle(type, km, meetingPoint) : "";
  const shownTitle = titleEdited ? title : autoTitle;
  const pastTime = startsAt != null && startsAt < now;

  const groupPaces = groups ? (groups.filter((g) => g != null) as number[]).sort((a, b) => a - b) : null;
  const groupsOk = !groups || (groupPaces!.length === groups.length && new Set(groupPaces).size === groups.length);
  const fastest = groupPaces?.[0] ?? paceMin;
  const slowest = groupPaces?.[groupPaces.length - 1] ?? paceMax;

  function toggleGroups(on: boolean) {
    if (!on) return setGroups(null);
    const base = paceMin ?? 330;
    setGroups([base, base + 30, base + 60]);
  }

  const canNext = [
    !!type,
    !!startsAt && !pastTime,
    !!meetingPoint,
    km >= 1 && (groups ? groupsOk : paceMin != null && paceMax != null && paceMin <= paceMax),
    shownTitle.trim().length >= 3,
  ][step];

  async function publish() {
    setErr(null);
    setBusy(true);
    try {
      const run = await call<Run>("/api/runs", {
        title: shownTitle,
        type,
        startsAt: startsAt!.toISOString(),
        meetingPoint,
        distanceKm: km,
        paceMin: fastest,
        paceMax: slowest,
        paceGroups: groupPaces ?? undefined,
        maxParticipants,
        description,
        forRace: forRace || undefined,
        meetingDetail,
        beginner,
        noDrop: noDrop || beginner,
        womenOnly: womenOnly && me!.gender === "donna",
        repeatWeeks: repeatWeeks || undefined,
        routeId: route?.id,
      });
      router.push(`/uscite/${run.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const mp = getMeetingPoint(meetingPoint);
  const whenLabel = startsAt
    ? startsAt.toLocaleString("it-IT", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <>
      <div className="topbar">
        <button className="icon-btn" aria-label={step ? "Passo precedente" : "Esci"} onClick={() => (step ? setStep(step - 1) : router.push("/"))}>
          <Icon name={step ? "back" : "close"} />
        </button>
        <span className="muted small">Organizza un&apos;uscita</span>
        <span style={{ width: 44 }} />
      </div>

      <header className="wizard-head">
        <div className="progress" aria-hidden>
          {STEPS.map((_, i) => (
            <span key={i} className={i <= step ? "done" : ""} />
          ))}
        </div>
        <div className="step-label">
          Passo {step + 1} di {STEPS.length}
        </div>
        <h1 style={{ marginTop: 4 }}>{STEPS[step]}</h1>
      </header>

      {route && (
        <div className="route-banner">
          <RouteShape route={route.route} size={40} />
          <span>
            <small className="muted">Sul percorso</small>
            <b>{route.name}</b>
          </span>
          <button className="icon-btn" aria-label="Togli il percorso" onClick={() => setRoute(null)}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      {step === 0 && (
        <div className="options">
          {TYPES.map((t) => (
            <button key={t.type} className={`option ${type === t.type ? "on" : ""}`} onClick={() => chooseType(t.type)} aria-pressed={type === t.type}>
              <span className="option-ico">
                <Icon name={t.icon} />
              </span>
              <span>
                <b>{RUN_TYPE_LABEL[t.type]}</b>
                <small>{t.hint}</small>
              </span>
              <span className="tick">{type === t.type && <Icon name="check" size={16} stroke={3} />}</span>
            </button>
          ))}
        </div>
      )}

      {step === 1 && (
        <div className="form">
          <div className="field">
            <span>Giorno</span>
            <div className="chips wrap">
              {days.map((d) => (
                <button key={d.i} className={`chip ${dayOffset === d.i ? "on" : ""}`} onClick={() => setDayOffset(d.i)} aria-pressed={dayOffset === d.i}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Ora di partenza</span>
            <div className="chips wrap">
              {TIMES.map((t) => (
                <button key={t} className={`chip ${time === t ? "on" : ""}`} onClick={() => setTime(t)} aria-pressed={time === t}>
                  {t}
                </button>
              ))}
            </div>
            <label className="field" style={{ marginTop: 6 }}>
              <small>Oppure scegli un altro orario</small>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} step={300} />
            </label>
          </div>
          <div className="field">
            <span>Si ripete?</span>
            <div className="chips wrap">
              {[0, 4, 8, 12].map((w) => (
                <button key={w} className={`chip ${repeatWeeks === w ? "on" : ""}`} onClick={() => setRepeatWeeks(w)} aria-pressed={repeatWeeks === w}>
                  {w === 0 ? "Una volta" : `${w} settimane`}
                </button>
              ))}
            </div>
            {repeatWeeks > 0 && startsAt && (
              <small>
                Ogni {startsAt.toLocaleDateString("it-IT", { timeZone: TZ, weekday: "long" })} alle {time}, per {repeatWeeks} settimane.
              </small>
            )}
          </div>
          {pastTime && <p className="error-text flush">Questo orario è già passato: scegline uno più tardi.</p>}
          {startsAt && !pastTime && (
            <p className="note flush">
              <Icon name="cal" size={20} /> {whenLabel.charAt(0).toUpperCase() + whenLabel.slice(1)}
            </p>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="form">
          {[
            { label: "Milano", list: points.filter((p) => p.mp.city === "Milano") },
            { label: "Comuni vicini", list: points.filter((p) => p.mp.city !== "Milano") },
          ].map((g) => (
            <div key={g.label} className="field">
              <span>{g.label}</span>
              <div className="options">
                {g.list.map(({ mp: p, d }) => (
                  <button key={p.id} className={`option ${meetingPoint === p.id ? "on" : ""}`} onClick={() => setMeetingPoint(p.id)} aria-pressed={meetingPoint === p.id}>
                    <span className="option-ico">
                      <Icon name="pin" />
                    </span>
                    <span>
                      <b>{p.name}</b>
                      <small>
                        {[meetingPointDetail(p), home ? `${formatKm(d)} da casa` : ""].filter(Boolean).join(" · ")}
                      </small>
                    </span>
                    <span className="tick">{meetingPoint === p.id && <Icon name="check" size={16} stroke={3} />}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {meetingPoint && (
            <label className="field">
              <span>Punto esatto (facoltativo)</span>
              <input
                value={meetingDetail}
                onChange={(e) => setMeetingDetail(e.target.value)}
                placeholder="Es. davanti alla fontana, ingresso via Manin"
                maxLength={140}
              />
              <small>
                <Icon name="lock" size={13} /> Lo vede solo chi si iscrive.
              </small>
            </label>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="form">
          <div className="field">
            <span>Distanza</span>
            <div className="stepper">
              <button onClick={() => setKm(Math.max(1, km - 1))} aria-label="Meno un chilometro">
                −
              </button>
              <output>
                {km} <small>km</small>
              </output>
              <button onClick={() => setKm(Math.min(50, km + 1))} aria-label="Più un chilometro">
                +
              </button>
            </div>
          </div>
          <div className="field">
            <span>Ritmo del gruppo</span>
            <div className="chips" role="radiogroup" aria-label="Gruppi">
              <button className={`chip ${!groups ? "on" : ""}`} aria-pressed={!groups} onClick={() => toggleGroups(false)}>
                Un gruppo
              </button>
              <button className={`chip ${groups ? "on" : ""}`} aria-pressed={!!groups} onClick={() => toggleGroups(true)}>
                Più gruppi di ritmo
              </button>
            </div>
            {!groups ? (
              <>
                <small>Abbiamo messo il tuo ritmo per questo allenamento: cambialo se vuoi.</small>
                <div className="two-col">
                  <PaceInput label="Più veloce" value={paceMin} onChange={setPaceMin} />
                  <PaceInput label="Più lento" value={paceMax} onChange={setPaceMax} />
                </div>
                {paceMin != null && paceMax != null && paceMin > paceMax && (
                  <small className="error-text">Il ritmo più veloce deve avere un tempo più basso.</small>
                )}
              </>
            ) : (
              <>
                <small>Stesso ritrovo, ogni gruppo al suo ritmo. Chi si iscrive sceglie il suo.</small>
                <div className="group-paces">
                  {groups.map((g, i) => (
                    <div key={i} className="group-pace">
                      <PaceInput label={`Gruppo ${i + 1}`} value={g} onChange={(v) => setGroups(groups.map((x, j) => (j === i ? v : x)))} />
                      {groups.length > 2 && (
                        <button className="icon-btn" aria-label={`Togli il gruppo ${i + 1}`} onClick={() => setGroups(groups.filter((_, j) => j !== i))}>
                          <Icon name="close" size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {groups.length < MAX_PACE_GROUPS && (
                  <button
                    className="btn btn-sm"
                    onClick={() => setGroups([...groups, (groupPaces?.[groupPaces.length - 1] ?? 330) + 30])}
                  >
                    <Icon name="plus" size={16} /> Aggiungi un gruppo
                  </button>
                )}
                {!groupsOk && <small className="error-text">Ogni gruppo ha bisogno di un ritmo diverso.</small>}
              </>
            )}
          </div>
          <div className="field">
            <span>Quante persone al massimo?</span>
            <div className="stepper">
              <button onClick={() => setMaxParticipants(Math.max(2, maxParticipants - 1))} aria-label="Una persona in meno">
                −
              </button>
              <output>{maxParticipants}</output>
              <button onClick={() => setMaxParticipants(Math.min(50, maxParticipants + 1))} aria-label="Una persona in più">
                +
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="form">
          <section className="card summary">
            {[
              { ico: "bolt" as IconName, t: type ? RUN_TYPE_LABEL[type] : "", s: `${km} km`, go: 0 },
              {
                ico: "cal" as IconName,
                t: whenLabel.charAt(0).toUpperCase() + whenLabel.slice(1),
                s: repeatWeeks ? `Ogni settimana, per ${repeatWeeks} settimane` : "",
                go: 1,
              },
              { ico: "pin" as IconName, t: mp?.name ?? "", s: mp ? meetingPointDetail(mp) : "", go: 2 },
              {
                ico: "gauge" as IconName,
                t: groupPaces
                  ? `${groupPaces.length} gruppi: ${groupPaces.map(formatPace).join(" · ")} al km`
                  : paceMin && paceMax
                    ? `${formatPace(paceMin)}–${formatPace(paceMax)} al km`
                    : "",
                s: fastest && slowest ? `Durata stimata ${formatDuration(estimatedMinutes(km, fastest, slowest))} · max ${maxParticipants} persone` : "",
                go: 3,
              },
            ].map((r) => (
              <div key={r.go} className="summary-row">
                <span className="option-ico">
                  <Icon name={r.ico} size={19} />
                </span>
                <div>
                  <b>{r.t}</b>
                  {r.s && <small>{r.s}</small>}
                </div>
                <button className="btn-link" onClick={() => setStep(r.go)}>
                  Modifica
                </button>
              </div>
            ))}
          </section>
          <label className="field">
            <span>Titolo</span>
            <input
              value={shownTitle}
              onChange={(e) => {
                setTitle(e.target.value);
                setTitleEdited(true);
              }}
              maxLength={80}
            />
          </label>
          <div className="field">
            <span>Sicurezza e fiducia (facoltativo)</span>
            <div className="options">
              {[
                {
                  on: beginner,
                  set: () => setBeginner(!beginner),
                  ico: "sprout" as IconName,
                  t: "Per principianti",
                  s: "Adatta a chi ha appena iniziato",
                },
                {
                  on: noDrop || beginner,
                  set: () => !beginner && setNoDrop(!noDrop),
                  ico: "hands" as IconName,
                  t: "Nessuno resta indietro",
                  s: beginner ? "Sempre attivo per i principianti" : "Si aspetta tutti, con un chiudifila",
                },
                ...(me.gender === "donna"
                  ? [{ on: womenOnly, set: () => setWomenOnly(!womenOnly), ico: "shield" as IconName, t: "Solo donne", s: "Possono iscriversi solo le donne" }]
                  : []),
              ].map((o) => (
                <button key={o.t} className={`option ${o.on ? "on" : ""}`} onClick={o.set} aria-pressed={o.on}>
                  <span className="option-ico">
                    <Icon name={o.ico} />
                  </span>
                  <span>
                    <b>{o.t}</b>
                    <small>{o.s}</small>
                  </span>
                  <span className="tick">{o.on && <Icon name="check" size={16} stroke={3} />}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Preparazione per (facoltativo)</span>
            <select value={forRace ?? ""} onChange={(e) => setForRace(e.target.value)}>
              <option value="">Nessuna gara in particolare</option>
              {DREAMS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <small>Chi ha lo stesso sogno vedrà l&apos;uscita tra quelle di preparazione.</small>
          </label>
          <label className="field">
            <span>Note per il gruppo (facoltative)</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Percorso, rifornimenti, programma dell'allenamento…"
              maxLength={600}
            />
          </label>
        </div>
      )}

      <div className="cta-space" />
      <div className="cta-bar">
        {err && (
          <p className="error-text small" role="alert" style={{ textAlign: "center" }}>
            {err}
          </p>
        )}
        <div className="cta-row">
          {step > 0 && (
            <button className="btn btn-lg secondary" onClick={() => setStep(step - 1)}>
              Indietro
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button className="btn btn-primary btn-lg" disabled={!canNext} onClick={() => setStep(step + 1)}>
              Avanti <Icon name="next" size={20} />
            </button>
          ) : (
            <button className="btn btn-primary btn-lg" disabled={!canNext || busy} onClick={publish}>
              {busy ? "Pubblico…" : repeatWeeks ? `Pubblica ${repeatWeeks} uscite` : "Pubblica l'uscita"}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
