"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getVoice, onFirstGesture, playVoice, WELCOME_VOICE } from "../lib/voice";
import { useApp } from "./AppState";
import { Omino3D } from "./Omino3D";

/** Video del benvenuto (generato con Kling). Se non si carica, si usa l'omino 3D disegnato dal browser. */
const WELCOME_VIDEO = "/benvenuto.mp4";

/** Senza voce (dalla seconda volta) le frasi aspettano che lei arrivi nel video, in secondi. */
const VOICE_AT = 4.5;

const FIRST_KEY = "nafas.welcome.first";
const SESSION_KEY = "nafas.welcome";

/** Frasi a tema community e Nafas. {n} = uscite in programma. */
const LINES = [
  "Nafas significa respiro. Respira, il resto viene correndo!",
  "Qui nessuno resta indietro: si aspetta chi arriva dopo.",
  "Non conta il passo. Conta esserci.",
  "Il tuo sogno è più vicino se lo corri con qualcuno.",
  "Ogni uscita nasce da qualcuno che chiede: chi viene?",
  "Un'uscita da sola è allenamento. Insieme è Nafas.",
  "Concediti ancora una volta la possibilità di stupirti.",
];
interface Line {
  text: string;
  /** Parola in arabo dopo il testo. */
  arabic?: string;
  /** Secondi dall'inizio del saluto in cui compare (allineati alla voce). */
  at: number;
}

const COUNT_LINE = "Ci sono {n} uscite in programma. Ne scegliamo una?";

/**
 * Omino bianco che dà il benvenuto quando si apre l'app (una volta per sessione).
 * La prima volta in assoluto si presenta; poi saluta con una frase diversa.
 */
export function Welcome() {
  const { me, runs, loading } = useApp();
  const [phase, setPhase] = useState<"off" | "on" | "out">("off");
  const [first, setFirst] = useState(false);
  const [pick, setPick] = useState(0);
  const [video, setVideo] = useState(true);
  // Il telefono può bloccare l'audio finché non si tocca lo schermo: allora mostriamo "Ascolta".
  const [needTap, setNeedTap] = useState(false);
  // Quando (in secondi da adesso) parte il saluto; `run` cambia se lo si fa ripartire.
  const [run, setRun] = useState(0);
  const [offset, setOffset] = useState<number | null>(null);
  // Voce richiesta ma non ancora partita (scaricamento): un indicatore brevissimo.
  const [buffering, setBuffering] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const videoEl = useRef<HTMLVideoElement>(null);
  // Quando un tocco ha appena fatto partire la voce: quel tocco non deve anche chiudere il benvenuto.
  const startedByTap = useRef(0);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("nobenvenuto")) return;
    const force = params.has("benvenuto");
    let seen = false;
    let isFirst = false;
    try {
      seen = sessionStorage.getItem(SESSION_KEY) === "1";
      sessionStorage.setItem(SESSION_KEY, "1");
      if (localStorage.getItem(FIRST_KEY) !== "1") {
        isFirst = true;
        localStorage.setItem(FIRST_KEY, "1");
      }
    } catch {
      /* senza storage lo mostriamo comunque */
    }
    if (seen && !force) return;
    if (isFirst) {
      setFirst(true);
      // La voce si scarica subito (lo script nell'<head> l'ha già avviata alla prima visita).
      audio.current = getVoice(WELCOME_VOICE);
    }
    setPick(Math.floor(Math.random() * (LINES.length + 1)));
    // Nell'app installata aspettiamo che sparisca il logo di avvio.
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const t = setTimeout(() => setPhase("on"), standalone ? 1300 : 350);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== "on") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Le frasi seguono la voce: ripartono nell'istante in cui la voce inizia davvero a suonare.
  useEffect(() => {
    const a = audio.current;
    if (!a || !first) return;
    const onPlaying = () => {
      setBuffering(false);
      setNeedTap(false);
      setOffset(0);
      setRun((r) => r + 1);
    };
    const onWaiting = () => setBuffering(true);
    a.addEventListener("playing", onPlaying);
    a.addEventListener("waiting", onWaiting);
    return () => {
      a.removeEventListener("playing", onPlaying);
      a.removeEventListener("waiting", onWaiting);
    };
  }, [first]);

  /** Fa partire la voce adesso. Se il telefono la blocca, partirà al primo tocco. */
  function speak() {
    const a = audio.current;
    if (!a) return;
    clearTimeout(timer.current);
    if (a.readyState < 3) setBuffering(true);
    playVoice(a).catch(() => {
      setBuffering(false);
      setNeedTap(true);
      // Le frasi intanto partono senza voce; se poi la voce parte, ricominciano insieme.
      setOffset((o) => (o === null ? 0 : o));
    });
  }

  // Prima visita: la voce parte appena compare il benvenuto, senza aspettare il video.
  useEffect(() => {
    if (phase !== "on") return;
    if (first) {
      speak();
      // Primo tocco ovunque: sblocca l'audio e fa partire la voce (tranne il tasto per entrare).
      return onFirstGesture((e) => {
        const a = audio.current;
        if (!a || !a.paused || (e.target as Element | null)?.closest?.(".welcome-go")) return;
        startedByTap.current = Date.now();
        speak();
      });
    }
    // Dalla seconda volta, senza voce: le frasi aspettano che lei arrivi nel video (max 2,5 s).
    const t = setTimeout(startClock, video ? 2500 : 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, first]);

  function startClock() {
    if (first) return;
    setOffset((o) => (o === null ? (video ? VOICE_AT : 1.2) : o));
  }

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      audio.current?.pause();
    },
    [],
  );

  function listen() {
    startedByTap.current = Date.now();
    // Già partita col primo tocco (lo stesso tocco arriva anche qui): non ricominciare.
    if (audio.current && !audio.current.paused) return;
    speak();
  }

  const upcoming = useMemo(() => runs.filter((r) => new Date(r.startsAt).getTime() > Date.now()).length, [runs]);

  function close() {
    // Il tocco che ha appena acceso la voce non chiude il benvenuto.
    if (Date.now() - startedByTap.current < 700) return;
    clearTimeout(timer.current);
    audio.current?.pause();
    setPhase("out");
    setTimeout(() => setPhase("off"), 300);
  }

  if (phase === "off") return null;

  const name = me?.name.split(" ")[0];
  const hello = name ? `Hey ${name}!` : "Hey!";
  // Le frasi compaiono una alla volta sopra di lei mentre corre, negli istanti in cui la voce le dice.
  let lines: Line[];
  if (first)
    lines = [
      { text: `${hello} Benvenuto su Nafas!`, at: 0.2 },
      { text: "Grazie per essere qui!", at: 2.3 },
      { text: "Nafas significa respiro.", arabic: "نَفَس", at: 4.1 },
      { text: "Quindi respira, il resto viene correndo!", at: 6.4 },
      { text: "Concediti ancora una volta la possibilità di stupirti e meravigliarti di te stesso.", at: 9.7 },
    ];
  else
    lines = [
      { text: `${hello} Che bello rivederti.`, at: 0.4 },
      { text: pick === LINES.length && !loading && upcoming > 1 ? COUNT_LINE.replace("{n}", String(upcoming)) : LINES[pick % LINES.length], at: 3 },
    ];

  return (
    <div
      className={`welcome ${video ? "welcome-video-on" : ""} ${phase === "out" ? "welcome-out" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-hello"
      onClick={close}
    >
      {video && (
        <div className="welcome-video-wrap" aria-hidden>
          <video
            ref={videoEl}
            className="welcome-video"
            poster="/benvenuto.jpg"
            autoPlay
            muted
            playsInline
            preload="auto"
            aria-hidden
            onPlaying={startClock}
          >
            <source src="/benvenuto.webm" type="video/webm" />
            <source src={WELCOME_VIDEO} type="video/mp4" onError={() => setVideo(false)} />
          </video>
        </div>
      )}
      <div className="welcome-inner" onClick={(e) => e.stopPropagation()}>
        <h2 id="welcome-hello" className="sr-only">
          {hello}
        </h2>
        <div className="welcome-caps" aria-live="polite">
          {offset !== null &&
            lines.map((l, i) => {
              const next = lines[i + 1];
              const last = !next;
              return (
                <p
                  key={`${run}-${i}`}
                  className={`welcome-cap ${last ? "welcome-cap-last" : ""}`}
                  style={{
                    animationDelay: `${offset + l.at}s`,
                    animationDuration: last ? "0.6s" : `${next.at - l.at}s`,
                  }}
                >
                  {l.text}
                  {l.arabic && (
                    <>
                      {" "}
                      <span className="welcome-ar" lang="ar" dir="rtl">
                        {l.arabic}
                      </span>
                    </>
                  )}
                </p>
              );
            })}
        </div>
        <div className="omino-stage">{!video && <Omino3D fallback={<Omino />} />}</div>
        {(needTap || buffering) && (
          <button className="btn btn-lg welcome-listen" onClick={listen} aria-busy={buffering}>
            {buffering ? <span className="voice-loading" aria-label="Carico la voce" /> : "🔊 Ascolta"}
          </button>
        )}
        <button className="btn btn-primary btn-lg welcome-go" onClick={close} autoFocus>
          {first ? "Iniziamo" : "Corriamo"}
        </button>
      </div>
    </div>
  );
}

/** Omino bianco stilizzato (tipo manichino 3D) che saluta con la mano. */
export function Omino({ size = 170 }: { size?: number }) {
  return (
    <svg className="omino" width={size} height={size * 1.25} viewBox="0 0 160 200" aria-hidden>
      <defs>
        <radialGradient id="om-skin" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#ececef" />
          <stop offset="1" stopColor="#b9b9bf" />
        </radialGradient>
        <linearGradient id="om-limb" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c4c4ca" />
        </linearGradient>
      </defs>
      {/* ombra a terra */}
      <ellipse cx="80" cy="192" rx="42" ry="6" fill="#000" opacity="0.35" />
      {/* gambe */}
      <path className="omino-leg-l" d="M71 128 L65 186" stroke="url(#om-limb)" strokeWidth="17" strokeLinecap="round" />
      <path className="omino-leg-r" d="M89 128 L95 186" stroke="url(#om-limb)" strokeWidth="17" strokeLinecap="round" />
      {/* braccio sinistro, lungo il fianco */}
      <path d="M60 84 L48 128" stroke="url(#om-limb)" strokeWidth="15" strokeLinecap="round" />
      {/* braccio destro che saluta */}
      <g className="omino-wave">
        <path d="M100 84 L124 46" stroke="url(#om-limb)" strokeWidth="15" strokeLinecap="round" />
        <circle cx="126" cy="40" r="10" fill="url(#om-skin)" />
      </g>
      {/* busto */}
      <rect x="54" y="70" width="52" height="68" rx="24" fill="url(#om-skin)" />
      {/* testa */}
      <circle cx="80" cy="42" r="25" fill="url(#om-skin)" />
    </svg>
  );
}
