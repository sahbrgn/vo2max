"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GUIDE_STEPS, GUIDE_TIPS, nextStep, type GuideStepId } from "../lib/guide";
import { useApp } from "./AppState";
import { Icon } from "./Icon";
import { Omino } from "./Welcome";

const OFF_KEY = "nafas.guida.off";
const LAST_KEY = "nafas.guida.passo";
const TIP_KEY = (k: string) => `nafas.guida.tip.${k}`;

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* senza storage la guida riparte: va bene */
  }
};

type Gesture = "indica" | "ok";

/** L'omina che indica o fa il pollice in su. Senza video, quella disegnata. */
function Mini({ gesture }: { gesture: Gesture }) {
  const [video, setVideo] = useState(true);
  const el = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    el.current?.load();
    el.current?.play().catch(() => {});
  }, [gesture]);
  return (
    <span className="guide-omina" aria-hidden>
      {video ? (
        <video ref={el} key={gesture} muted playsInline autoPlay preload="auto" poster="/guida.jpg" onError={() => setVideo(false)}>
          <source src={`/guida-${gesture}.webm`} type="video/webm" />
          <source src={`/guida-${gesture}.mp4`} type="video/mp4" onError={() => setVideo(false)} />
        </video>
      ) : (
        <Omino size={54} />
      )}
    </span>
  );
}

/**
 * La guida: l'omina del benvenuto dice il prossimo passo, uno alla volta.
 * Quando un passo è fatto fa il pollice in su. La prima volta su alcune pagine dà un consiglio.
 */
export function Guide() {
  const { me, runs, loading, error } = useApp();
  const path = usePathname() ?? "/";
  const [ready, setReady] = useState(false);
  const [off, setOff] = useState(true);
  const [cheer, setCheer] = useState(false);
  const [tipSeen, setTipSeen] = useState<Record<string, boolean>>({});

  // Si fa vedere solo dopo il benvenuto. Con ?noguida resta nascosta.
  useEffect(() => {
    if (new URLSearchParams(location.search).has("noguida")) return;
    setOff(get(OFF_KEY) === "1");
    const t = setInterval(() => {
      if (!document.querySelector(".welcome")) {
        setReady(true);
        clearInterval(t);
      }
    }, 700);
    return () => clearInterval(t);
  }, []);

  const step = loading || error ? undefined : nextStep(me, runs);
  const stepId: GuideStepId | "fine" | undefined = step === undefined ? undefined : (step?.id ?? "fine");

  // Passo nuovo rispetto all'ultima volta: pollice in su per quello fatto.
  useEffect(() => {
    if (!stepId || off) return;
    const last = get(LAST_KEY);
    set(LAST_KEY, stepId);
    if (last && last !== stepId) {
      setCheer(true);
      const t = setTimeout(() => setCheer(false), 4200);
      return () => clearTimeout(t);
    }
  }, [stepId, off]);

  const tip = GUIDE_TIPS.find((t) => t.match(path));
  const visible = useRef(false);
  // Spazio in fondo alla pagina finché il fumetto è aperto, così non copre l'ultima card.
  useEffect(() => {
    document.body.classList.toggle("has-guide", visible.current);
  });
  useEffect(() => () => document.body.classList.remove("has-guide"), []);
  const showTip = !!tip && !!me && !tipSeen[tip.key] && get(TIP_KEY(tip.key)) !== "1";

  visible.current = false;
  if (!ready || off || stepId === undefined) return null;
  // Dove c'è una barra fissa in basso (scheda uscita, creazione) la guida non copre i bottoni.
  if (/^\/(uscite|gruppi|gare|eventi)\/[^/]+/.test(path) || path.startsWith("/nuova") || path.startsWith("/accedi")) return null;

  function closeAll() {
    set(OFF_KEY, "1");
    setOff(true);
  }
  function closeTip() {
    if (!tip) return;
    set(TIP_KEY(tip.key), "1");
    setTipSeen((s) => ({ ...s, [tip.key]: true }));
  }

  let body: React.ReactNode;
  let gesture: Gesture = "indica";
  let onClose = closeAll;
  if (cheer) {
    gesture = "ok";
    body = <p className="flush">{step ? "Fatto! Ecco il prossimo passo." : "Fatto tutto: adesso sei del club. Buone corse!"}</p>;
  } else if (showTip) {
    onClose = closeTip;
    body = (
      <>
        <p className="flush">{tip!.text}</p>
        <button type="button" className="guide-cta" onClick={closeTip}>
          Ho capito
        </button>
      </>
    );
  } else if (step && !(step.href === path)) {
    body = (
      <>
        <small className="guide-n">
          Passo {step.n} di {GUIDE_STEPS}
        </small>
        <p className="flush">{step.text}</p>
        <Link href={step.href} className="guide-cta">
          {step.cta} <Icon name="next" size={16} />
        </Link>
      </>
    );
  } else if (step) {
    body = (
      <>
        <small className="guide-n">
          Passo {step.n} di {GUIDE_STEPS}
        </small>
        <p className="flush">{step.text}</p>
      </>
    );
  } else {
    return null;
  }

  visible.current = true;
  return (
    <aside className={`guide ${cheer ? "is-cheer" : ""}`} aria-live="polite">
      <Mini key={`${gesture}-${showTip ? tip!.key : (step?.id ?? "fine")}`} gesture={gesture} />
      <div className="guide-bubble">
        {body}
        <button type="button" className="guide-close" onClick={onClose} aria-label={onClose === closeTip ? "Chiudi il consiglio" : "Chiudi la guida"}>
          <Icon name="close" size={16} />
        </button>
      </div>
    </aside>
  );
}
