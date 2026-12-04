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
 * Chiama `cb` a ogni tocco o tasto (i gesti che sbloccano l'audio sul telefono) finché non
 * si chiama la funzione restituita. Su iPhone alcuni eventi dello stesso tocco non sbloccano
 * l'audio e altri sì: per questo si ascoltano tutti e si smette solo quando la voce è partita.
 */
export function onGesture(cb: (e: Event) => void): () => void {
  const events = ["pointerup", "touchend", "click", "keydown"] as const;
  const off = () => events.forEach((ev) => window.removeEventListener(ev, cb, true));
  events.forEach((ev) => window.addEventListener(ev, cb, { capture: true, passive: true }));
  return off;
}

export const WELCOME_SESSION_KEY = "nafas.welcome";
export const WELCOME_FIRST_KEY = "nafas.welcome.first";

/**
 * Script per l'<head>, eseguito prima che la pagina compaia. Decide se mostrare il benvenuto
 * (già presente nell'HTML del server) e il logo di avvio, scrivendolo su <html>:
 * data-welcome = "first" (prima volta, con voce) | "again" (nuova sessione, senza voce) | "off".
 * Senza script o senza storage il benvenuto resta visibile, come prima volta.
 * Alla prima visita inizia subito a scaricare la voce.
 */
export const BOOT_SCRIPT = `try{var d=document.documentElement,p=new URLSearchParams(location.search),m='off',ss=sessionStorage,ls=localStorage;var seen=ss.getItem('${WELCOME_SESSION_KEY}')==='1';ss.setItem('${WELCOME_SESSION_KEY}','1');if(!p.has('nobenvenuto')&&(!seen||p.has('benvenuto'))){if(ls.getItem('${WELCOME_FIRST_KEY}')!=='1'){m='first';ls.setItem('${WELCOME_FIRST_KEY}','1')}else m='again'}d.setAttribute('data-welcome',m);if(m==='first'){var a=new Audio('${WELCOME_VOICE}');a.preload='auto';a.load();window.__nafasVoice={'${WELCOME_VOICE}':a}}var sa=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;if(p.has('avvio')||(sa&&ss.getItem('nafas.splash')!=='1'))d.setAttribute('data-splash','on');ss.setItem('nafas.splash','1')}catch(e){}`;

/** Come l'<head> ha deciso il benvenuto (vedi BOOT_SCRIPT). */
export function welcomeMode(): "first" | "again" | "off" {
  const m = document.documentElement.getAttribute("data-welcome");
  return m === "off" || m === "again" ? m : "first";
}
