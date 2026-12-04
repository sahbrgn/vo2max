"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GUIDE_STEPS, GUIDE_TIPS, nextStep, type GuideStepId } from "../lib/guide";
import { getVoice, guideVoice, onGesture, playVoice } from "../lib/voice";
import { useApp } from "./AppState";
import { Icon } from "./Icon";
import { Omino } from "./Welcome";

const OFF_KEY = "nafas.guida.off";
const LAST_KEY = "nafas.guida.passo";
const TIP_KEY = (k: string) => `nafas.guida.tip.${k}`;
const SAID_KEY = (k: string) => `nafas.guida.detto.${k}`;
const MUTE_KEY = "nafas.guida.muto";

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

type Gesture = "indica" | "ok" | "parla";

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
  const showTip = !!tip && !!me && !tipSeen[tip.key] && get(TIP_KEY(tip.key)) !== "1";
  // Dove c'è una barra fissa in basso (scheda uscita, creazione) la guida non copre i bottoni.
  const routeHidden = /^\/(uscite|gruppi|gare|eventi)\/[^/]+/.test(path) || path.startsWith("/nuova") || path.startsWith("/accedi");
  const mode: "cheer" | "tip" | "step" | null =
    !ready || off || stepId === undefined || routeHidden ? null : cheer ? "cheer" : showTip ? "tip" : step ? "step" : null;
  // Quale frase dice l'omina (file in /public/guida).
  const voiceKey = mode === "cheer" ? (step ? "fatto" : "fine") : mode === "tip" ? tip!.key : mode === "step" ? step!.id : null;

  // Spazio in fondo alla pagina finché il fumetto è aperto, così non copre l'ultima card.
  useEffect(() => {
    document.body.classList.toggle("has-guide", !!mode);
    return () => document.body.classList.remove("has-guide");
  }, [mode]);

  // La voce: ogni frase una volta sola. L'invito "Tocca per ascoltare" è nel fumetto da subito;
  // sparisce se la voce parte da sola o al primo tocco in qualsiasi punto.
  const [muted, setMuted] = useState(false);
  const [heard, setHeard] = useState<Record<string, boolean>>({});
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => setMuted(get(MUTE_KEY) === "1"), []);
  // Precarico la prossima frase già mentre c'è il benvenuto, così poi parte senza attesa.
  const nextKey = showTip ? tip!.key : (step?.id ?? null);
  useEffect(() => {
    if (nextKey && !muted && get(SAID_KEY(nextKey)) !== "1") getVoice(guideVoice(nextKey));
  }, [nextKey, muted]);
  // Questa frase va ancora detta? (letto durante il disegno: l'invito c'è dal primo istante)
  const toSay = !!voiceKey && !muted && !heard[voiceKey] && get(SAID_KEY(voiceKey)) !== "1";
  useEffect(() => {
    if (!toSay || !voiceKey) return;
    const key = voiceKey;
    const a = getVoice(guideVoice(key));
    audio.current = a;
    let done = false;
    const ok = () => {
      if (done) return;
      done = true;
      off();
      set(SAID_KEY(key), "1");
      setHeard((h) => ({ ...h, [key]: true }));
    };
    // Prova da sola (app installata su Android); su iPhone serve un tocco.
    playVoice(a).then(ok, () => {});
    const off = onGesture((e) => {
      if ((e.target as Element | null)?.closest?.(".guide-mute, .guide-close")) return;
      if (!a.paused) return ok();
      playVoice(a).then(ok, () => {});
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceKey, toSay]);
  // Cambia frase o la guida sparisce: la voce di prima si ferma (ma non quando è appena partita).
  useEffect(() => {
    if (!voiceKey) return;
    const a = getVoice(guideVoice(voiceKey));
    return () => a.pause();
  }, [voiceKey]);

  function toggleMute() {
    const m = !muted;
    set(MUTE_KEY, m ? "1" : "0");
    if (m) audio.current?.pause();
    setMuted(m);
  }

  if (!mode) return null;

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
  if (mode === "cheer") {
    gesture = "ok";
    body = <p className="flush">{step ? "Fatto! Ecco il prossimo passo." : "Fatto tutto: adesso sei del club. Buone corse!"}</p>;
  } else if (mode === "tip") {
    onClose = closeTip;
    gesture = "parla";
    body = (
      <>
        <p className="flush">{tip!.text}</p>
        <button type="button" className="guide-cta" onClick={closeTip}>
          Ho capito
        </button>
      </>
    );
  } else if (step!.href !== path) {
    body = (
      <>
        <small className="guide-n">
          Passo {step!.n} di {GUIDE_STEPS}
        </small>
        <p className="flush">{step!.text}</p>
        <Link href={step!.href} className="guide-cta">
          {step!.cta} <Icon name="next" size={16} />
        </Link>
      </>
    );
  } else {
    body = (
      <>
        <small className="guide-n">
          Passo {step!.n} di {GUIDE_STEPS}
        </small>
        <p className="flush">{step!.text}</p>
      </>
    );
  }
  return (
    <aside className={`guide ${mode === "cheer" ? "is-cheer" : ""}`} aria-live="polite">
      <Mini key={`${gesture}-${voiceKey}`} gesture={gesture} />
      <div className="guide-bubble">
        {body}
        <div className="guide-voice">
          {toSay && (
            <button type="button" className="guide-invite">
              🔊 Tocca per ascoltare
            </button>
          )}
          <button type="button" className="guide-mute" onClick={toggleMute} aria-label={muted ? "Attiva la voce" : "Togli la voce"} aria-pressed={muted}>
            <Icon name={muted ? "mute" : "sound"} size={16} />
          </button>
        </div>
        <button type="button" className="guide-close" onClick={onClose} aria-label={onClose === closeTip ? "Chiudi il consiglio" : "Chiudi la guida"}>
          <Icon name="close" size={16} />
        </button>
      </div>
    </aside>
  );
}
