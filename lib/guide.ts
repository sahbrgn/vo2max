import { presentIds } from "./activity";
import type { Run, Runner } from "./types";

/** I passi della guida, in ordine: l'omina mostra sempre il primo che manca. */
export type GuideStepId = "profilo" | "gara" | "uscita" | "cero";

export interface GuideStep {
  id: GuideStepId;
  /** Numero del passo (1-4) per "Passo 2 di 4". */
  n: number;
  text: string;
  cta: string;
  href: string;
}

export const GUIDE_STEPS = 4;

/** Il prossimo passo da fare, o null se hai fatto tutto. */
export function nextStep(me: Runner | null, runs: Run[], now = new Date()): GuideStep | null {
  if (!me) return { id: "profilo", n: 1, text: "Ciao! Per iniziare crea il tuo profilo: nome, ritmo e quartiere.", cta: "Crea il profilo", href: "/profilo" };
  if (!me.dreamId)
    return { id: "gara", n: 2, text: "Qual è la gara che sogni? Sceglila e trovi chi si prepara con te.", cta: "Scegli la gara", href: "/gare" };
  const mine = runs.filter((r) => r.participants.includes(me.id));
  if (mine.length === 0)
    return { id: "uscita", n: 3, text: "Adesso scegli un'uscita vicino a te e tocca Partecipo.", cta: "Vedi le uscite", href: "/" };
  // Un'uscita già corsa senza "c'ero": serve per il profilo verificato e la tessera.
  const toConfirm = mine
    .filter((r) => new Date(r.startsAt) < now && now.getTime() - new Date(r.startsAt).getTime() < 7 * 86400_000)
    .filter((r) => !r.checkins?.some((c) => c.runnerId === me.id) && !presentIds(r).has(me.id))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
  if (toConfirm) return { id: "cero", n: 4, text: "Com'è andata? Conferma che c'eri: attiva la tessera e gli applausi.", cta: "Conferma", href: `/uscite/${toConfirm.id}` };
  return null;
}

/** Consigli brevi la prima volta che apri una pagina. */
export const GUIDE_TIPS: { match: (path: string) => boolean; key: string; text: string }[] = [
  { key: "eventi", match: (p) => p === "/eventi", text: "Qui trovi gare insieme, ritrovi e allenamenti speciali. Tocca un evento e premi Ci sono." },
  { key: "percorsi", match: (p) => p === "/percorsi", text: "Percorsi provati dal club. Puoi organizzare un'uscita su uno di questi." },
  { key: "sconti", match: (p) => p === "/sconti", text: "Mostra questa tessera in cassa. L'orologio che scorre dice che è vera." },
  { key: "gare", match: (p) => p === "/gare", text: "Tocca una gara per vedere chi del club ci va. Con «È il mio sogno» diventa il tuo obiettivo." },
  { key: "fisse", match: (p) => p === "/fisse", text: "Le uscite di ogni settimana. Iscriviti una volta e sei dentro a tutte." },
  { key: "statistiche", match: (p) => p === "/statistiche", text: "I tuoi km settimana per settimana. Tocca una barra per il dettaglio." },
];
