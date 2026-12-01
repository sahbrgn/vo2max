import type { LatLng } from "./types";

export const CITY = { name: "Milano", center: { lat: 45.4642, lng: 9.19 } as LatLng };

export type ZoneKind = "quartiere" | "comune";

/** Una zona di riferimento del runner: un quartiere di Milano o un comune dell'hinterland. */
export interface Neighborhood extends LatLng {
  id: string;
  name: string;
  kind: ZoneKind;
}

type Zone = Omit<Neighborhood, "kind">;

const MILANO_QUARTIERI: Zone[] = [
  { id: "duomo", name: "Centro / Duomo", lat: 45.4642, lng: 9.19 },
  { id: "brera", name: "Brera", lat: 45.472, lng: 9.187 },
  { id: "isola", name: "Isola / Garibaldi", lat: 45.487, lng: 9.189 },
  { id: "porta-venezia", name: "Porta Venezia", lat: 45.474, lng: 9.205 },
  { id: "citta-studi", name: "Città Studi", lat: 45.478, lng: 9.227 },
  { id: "nolo", name: "NoLo", lat: 45.496, lng: 9.216 },
  { id: "navigli", name: "Navigli", lat: 45.452, lng: 9.176 },
  { id: "porta-romana", name: "Porta Romana", lat: 45.451, lng: 9.203 },
  { id: "citylife", name: "CityLife / Fiera", lat: 45.478, lng: 9.155 },
  { id: "san-siro", name: "San Siro", lat: 45.478, lng: 9.124 },
  { id: "bicocca", name: "Bicocca", lat: 45.515, lng: 9.211 },
  { id: "lambrate", name: "Lambrate", lat: 45.484, lng: 9.238 },
  { id: "bovisa", name: "Bovisa", lat: 45.503, lng: 9.162 },
  { id: "corvetto", name: "Corvetto", lat: 45.438, lng: 9.224 },
  { id: "lorenteggio", name: "Lorenteggio", lat: 45.45, lng: 9.126 },
];

/** Comuni dell'hinterland, soprattutto della prima cintura. Coordinate del centro comunale. */
const COMUNI_VICINI: Zone[] = [
  { id: "arese", name: "Arese", lat: 45.5531, lng: 9.0775 },
  { id: "assago", name: "Assago", lat: 45.4067, lng: 9.1253 },
  { id: "bollate", name: "Bollate", lat: 45.5469, lng: 9.1197 },
  { id: "bresso", name: "Bresso", lat: 45.5383, lng: 9.1883 },
  { id: "buccinasco", name: "Buccinasco", lat: 45.4194, lng: 9.1186 },
  { id: "cernusco-sul-naviglio", name: "Cernusco sul Naviglio", lat: 45.5253, lng: 9.3325 },
  { id: "cinisello-balsamo", name: "Cinisello Balsamo", lat: 45.5581, lng: 9.2147 },
  { id: "cologno-monzese", name: "Cologno Monzese", lat: 45.5286, lng: 9.2778 },
  { id: "cormano", name: "Cormano", lat: 45.545, lng: 9.1683 },
  { id: "corsico", name: "Corsico", lat: 45.4319, lng: 9.1106 },
  { id: "cusano-milanino", name: "Cusano Milanino", lat: 45.55, lng: 9.1833 },
  { id: "garbagnate-milanese", name: "Garbagnate Milanese", lat: 45.5764, lng: 9.0767 },
  { id: "monza", name: "Monza", lat: 45.5836, lng: 9.2736 },
  { id: "novate-milanese", name: "Novate Milanese", lat: 45.5306, lng: 9.1361 },
  { id: "opera", name: "Opera", lat: 45.3772, lng: 9.2125 },
  { id: "paderno-dugnano", name: "Paderno Dugnano", lat: 45.5689, lng: 9.1667 },
  { id: "pero", name: "Pero", lat: 45.5097, lng: 9.0871 },
  { id: "peschiera-borromeo", name: "Peschiera Borromeo", lat: 45.4339, lng: 9.3133 },
  { id: "pioltello", name: "Pioltello", lat: 45.4983, lng: 9.3289 },
  { id: "rho", name: "Rho", lat: 45.531, lng: 9.0396 },
  { id: "rozzano", name: "Rozzano", lat: 45.3818, lng: 9.1555 },
  { id: "san-donato-milanese", name: "San Donato Milanese", lat: 45.4142, lng: 9.2669 },
  { id: "san-giuliano-milanese", name: "San Giuliano Milanese", lat: 45.3969, lng: 9.2892 },
  { id: "segrate", name: "Segrate", lat: 45.49, lng: 9.2953 },
  { id: "sesto-san-giovanni", name: "Sesto San Giovanni", lat: 45.5336, lng: 9.2347 },
  { id: "settimo-milanese", name: "Settimo Milanese", lat: 45.4783, lng: 9.0569 },
];

export const NEIGHBORHOODS: Neighborhood[] = [
  ...MILANO_QUARTIERI.map((z) => ({ ...z, kind: "quartiere" as const })),
  ...COMUNI_VICINI.map((z) => ({ ...z, kind: "comune" as const })),
];

/** Gruppi per i menu a tendina: prima i quartieri, poi i comuni vicini. */
export const ZONE_GROUPS: { kind: ZoneKind; label: string }[] = [
  { kind: "quartiere", label: "Quartieri di Milano" },
  { kind: "comune", label: "Comuni vicini" },
];

export function zonesOf(kind: ZoneKind): Neighborhood[] {
  return NEIGHBORHOODS.filter((n) => n.kind === kind);
}

export interface MeetingPoint extends LatLng {
  id: string;
  name: string;
  area: string;
  /** Comune in cui si trova il ritrovo. */
  city: string;
  /** Info pratiche per chi corre: acqua, bagni, luce, fondo. */
  notes: string;
  /** Giro tipico dal punto di ritrovo, in km. */
  loopKm?: number;
}

export const MEETING_POINTS: MeetingPoint[] = [
  {
    id: "arco-pace",
    name: "Arco della Pace",
    area: "Parco Sempione",
    city: "Milano",
    lat: 45.4757,
    lng: 9.1724,
    loopKm: 2.8,
    notes: "Vedovelle nel parco, misto ghiaia/asfalto, illuminato in parte. Affollato nel weekend.",
  },
  {
    id: "darsena",
    name: "Darsena",
    area: "Navigli",
    city: "Milano",
    lat: 45.4535,
    lng: 9.1785,
    notes: "Partenza ideale per i lunghi sull'alzaia del Naviglio Grande: piatta e sterrata dopo la città.",
  },
  {
    id: "monte-stella",
    name: "Monte Stella",
    area: "QT8",
    city: "Milano",
    lat: 45.488,
    lng: 9.139,
    loopKm: 2.2,
    notes: "L'unica salita vera di Milano: perfetta per ripetute in salita. Fontanella all'ingresso di via Terzaghi.",
  },
  {
    id: "parco-nord",
    name: "Parco Nord – ingresso Bresso",
    area: "Parco Nord",
    city: "Bresso",
    lat: 45.528,
    lng: 9.198,
    notes: "Grandi spazi e sterrato, giri da 5 km e oltre. Bagni alla cascina. Poco illuminato la sera.",
  },
  {
    id: "idroscalo",
    name: "Idroscalo – Punta dell'Est",
    area: "Idroscalo",
    city: "Segrate",
    lat: 45.465,
    lng: 9.283,
    loopKm: 6.2,
    notes: "Anello asfaltato di circa 6 km, misurato e piatto: il classico per medi e lunghi.",
  },
  {
    id: "parco-lambro",
    name: "Parco Lambro",
    area: "Lambrate",
    city: "Milano",
    lat: 45.497,
    lng: 9.244,
    notes: "Sterrato e ombra, ottimo d'estate. Collegato alla ciclabile della Martesana.",
  },
  {
    id: "martesana",
    name: "Martesana – Gorla",
    area: "NoLo / Gorla",
    city: "Milano",
    lat: 45.5,
    lng: 9.224,
    notes: "Ciclopedonale lungo il naviglio verso Cassina de' Pecchi: ideale per lunghi andata e ritorno.",
  },
  {
    id: "forlanini",
    name: "Parco Forlanini",
    area: "Forlanini",
    city: "Milano",
    lat: 45.46,
    lng: 9.257,
    loopKm: 3.5,
    notes: "Sterrato morbido e prati, fontanelle all'ingresso di via Corelli.",
  },
  {
    id: "arena",
    name: "Arena Civica",
    area: "Parco Sempione",
    city: "Milano",
    lat: 45.476,
    lng: 9.18,
    notes: "Pista d'atletica (verificare orari e accesso): il posto per le ripetute cronometrate.",
  },
  {
    id: "biblioteca-alberi",
    name: "Biblioteca degli Alberi",
    area: "Porta Nuova",
    city: "Milano",
    lat: 45.483,
    lng: 9.192,
    loopKm: 1.4,
    notes: "Ben illuminato, comodo dopo il lavoro. Anelli corti: meglio per corse facili e allunghi.",
  },
  {
    id: "parco-cave",
    name: "Parco delle Cave",
    area: "Baggio",
    city: "Milano",
    lat: 45.466,
    lng: 9.096,
    loopKm: 4,
    notes: "Laghetti e sterrato, tranquillo. Si collega al Boscoincittà per lunghi nel verde.",
  },
  {
    id: "parco-monza",
    name: "Parco di Monza – Villa Reale",
    area: "Parco di Monza",
    city: "Monza",
    lat: 45.5942,
    lng: 9.2735,
    notes: "Uno dei parchi recintati più grandi d'Europa: viali asfaltati e sterrati, giri da 5 km in su. Chiude al tramonto.",
  },
  {
    id: "ravizza",
    name: "Parco Ravizza",
    area: "Bocconi",
    city: "Milano",
    lat: 45.448,
    lng: 9.193,
    loopKm: 1,
    notes: "Piccolo ma illuminato e vicino al centro: buono per uscite brevi serali.",
  },
];

export function getNeighborhood(id: string): Neighborhood | undefined {
  return NEIGHBORHOODS.find((n) => n.id === id);
}

export function getMeetingPoint(id: string): MeetingPoint | undefined {
  return MEETING_POINTS.find((m) => m.id === id);
}

/** "Parco Sempione" per Milano, "Idroscalo · Segrate" per un comune vicino. */
export function meetingPointPlace(mp: MeetingPoint): string {
  return mp.city === "Milano" ? mp.area : `${mp.area} · ${mp.city}`;
}

/** Dettaglio da affiancare al nome del ritrovo, senza ripetere parole già presenti nel nome. */
export function meetingPointDetail(mp: MeetingPoint): string {
  const parts = [mp.area, mp.city === "Milano" ? "" : mp.city].filter((p) => p && !mp.name.includes(p));
  return parts.join(" · ");
}
