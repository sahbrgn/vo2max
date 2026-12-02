"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "./AppState";
import { Omino3D } from "./Omino3D";

/** Video del benvenuto (generato con Kling). Se non si carica, si usa l'omino 3D disegnato dal browser. */
const WELCOME_VIDEO = "/benvenuto.mp4";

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
  /** Secondi di pausa in più prima della riga. */
  pause?: number;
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

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("nobenvenuto")) return;
    const force = params.has("benvenuto");
    let seen = false;
    try {
      seen = sessionStorage.getItem(SESSION_KEY) === "1";
      sessionStorage.setItem(SESSION_KEY, "1");
      if (localStorage.getItem(FIRST_KEY) !== "1") {
        setFirst(true);
        localStorage.setItem(FIRST_KEY, "1");
      }
    } catch {
      /* senza storage lo mostriamo comunque */
    }
    if (seen && !force) return;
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

  const upcoming = useMemo(() => runs.filter((r) => new Date(r.startsAt).getTime() > Date.now()).length, [runs]);

  function close() {
    setPhase("out");
    setTimeout(() => setPhase("off"), 300);
  }

  if (phase === "off") return null;

  const name = me?.name.split(" ")[0];
  const hello = name ? `Hey ${name}!` : "Hey!";
  // Le righe compaiono una alla volta; `pause` aggiunge una pausa prima della riga.
  let lines: Line[];
  if (first)
    lines = [
      { text: "Benvenuto su Nafas!" },
      { text: "Grazie per essere qui!" },
      { text: "Nafas significa respiro.", arabic: "نَفَس", pause: 0.6 },
      { text: "Quindi respira, il resto viene correndo!", pause: 1.4 },
      { text: "Concediti ancora una volta la possibilità di stupirti e meravigliarti di te stesso.", pause: 0.6 },
    ];
  else if (pick === LINES.length)
    lines = [{ text: "Che bello rivederti." }, { text: !loading && upcoming > 1 ? COUNT_LINE.replace("{n}", String(upcoming)) : LINES[0] }];
  else lines = [{ text: "Che bello rivederti." }, { text: LINES[pick] }];
  let at = video ? 4.5 : 2.3;
  const delays = lines.map((l) => (at += 0.9 + (l.pause ?? 0)) - 0.9);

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
          <video className="welcome-video" poster="/benvenuto.jpg" autoPlay muted playsInline preload="auto" aria-hidden>
            <source src="/benvenuto.webm" type="video/webm" />
            <source src={WELCOME_VIDEO} type="video/mp4" onError={() => setVideo(false)} />
          </video>
        </div>
      )}
      <div className="welcome-inner" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-bubble">
          <b id="welcome-hello">{hello}</b>
          {lines.map((l, i) => (
            <p key={i} className="welcome-line" style={{ animationDelay: `${delays[i]}s` }}>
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
          ))}
        </div>
        <div className="omino-stage">{!video && <Omino3D fallback={<Omino />} />}</div>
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
