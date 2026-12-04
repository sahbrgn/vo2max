/**
 * Voce del benvenuto e della guida: un solo elemento <audio> per file, creato il prima possibile
 * (anche dallo script nell'<head>, prima che React parta) e riusato quando serve suonarlo.
 * I file sono mp3 mono a 40 kbps senza silenzio iniziale e il service worker li tiene in cache.
 */

export const WELCOME_VOICE = "/benvenuto-voce.mp3";
export const guideVoice = (key: string) => `/guida/${key}.mp3`;

type VoiceWindow = Window & { __nafasVoice?: Record<string, HTMLAudioElement> };

/** L'elemento audio per `src`, già in caricamento. Sempre lo stesso per lo stesso file. */
export function getVoice(src: string): HTMLAudioElement {
  const w = window as VoiceWindow;
  const all = (w.__nafasVoice ??= {});
  let a = all[src];
  if (!a) {
    a = new Audio(src);
    a.preload = "auto";
    a.load();
    all[src] = a;
  }
  return a;
}

/** Suona dall'inizio. La promessa fallisce se il telefono blocca l'audio senza un tocco. */
export function playVoice(a: HTMLAudioElement): Promise<void> {
  try {
    a.currentTime = 0;
  } catch {
    /* non ancora caricato: parte comunque da 0 */
  }
  return a.play();
}

/** Ferma tutte le voci in corso. */
export function stopVoices() {
  const all = (window as VoiceWindow).__nafasVoice;
  if (all) for (const a of Object.values(all)) a.pause();
}

/**
 * Chiama `cb` al primo tocco o tasto (un gesto che sblocca l'audio sul telefono), una volta sola.
 * Restituisce la funzione per smettere di ascoltare.
 */
export function onFirstGesture(cb: (e: Event) => void): () => void {
  const events = ["pointerup", "touchend", "keydown"] as const;
  let done = false;
  const handler = (e: Event) => {
    if (done) return;
    done = true;
    off();
    cb(e);
  };
  const off = () => events.forEach((ev) => window.removeEventListener(ev, handler, true));
  events.forEach((ev) => window.addEventListener(ev, handler, { capture: true, passive: true }));
  return off;
}

/**
 * Script per l'<head>: alla prima visita inizia a scaricare la voce del benvenuto
 * prima ancora che la pagina diventi interattiva. Le chiavi sono quelle del benvenuto.
 */
export const PRELOAD_VOICE_SCRIPT = `try{if(location.search.indexOf('nobenvenuto')<0&&sessionStorage.getItem('nafas.welcome')!=='1'&&localStorage.getItem('nafas.welcome.first')!=='1'){var a=new Audio('${WELCOME_VOICE}');a.preload='auto';a.load();window.__nafasVoice={'${WELCOME_VOICE}':a}}}catch(e){}`;
