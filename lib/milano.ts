import type { LatLng } from "./types";

export const CITY = { name: "Milano", center: { lat: 45.4642, lng: 9.19 } as LatLng };

export interface Neighborhood extends LatLng {
  id: string;
  name: string;
}

export const NEIGHBORHOODS: Neighborhood[] = [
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

export interface MeetingPoint extends LatLng {
  id: string;
  name: string;
  area: string;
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
    lat: 45.4757,
    lng: 9.1724,
    loopKm: 2.8,
    notes: "Vedovelle nel parco, misto ghiaia/asfalto, illuminato in parte. Affollato nel weekend.",
  },
  {
    id: "darsena",
    name: "Darsena",
    area: "Navigli",
    lat: 45.4535,
    lng: 9.1785,
    notes: "Partenza ideale per i lunghi sull'alzaia del Naviglio Grande: piatta e sterrata dopo la città.",
  },
  {
    id: "monte-stella",
    name: "Monte Stella",
    area: "QT8",
    lat: 45.488,
    lng: 9.139,
    loopKm: 2.2,
    notes: "L'unica salita vera di Milano: perfetta per ripetute in salita. Fontanella all'ingresso di via Terzaghi.",
  },
  {
    id: "parco-nord",
    name: "Parco Nord (Bresso)",
    area: "Niguarda",
    lat: 45.528,
    lng: 9.198,
    notes: "Grandi spazi e sterrato, giri da 5 km e oltre. Bagni alla cascina. Poco illuminato la sera.",
  },
  {
    id: "idroscalo",
    name: "Idroscalo – Punta dell'Est",
    area: "Segrate",
    lat: 45.465,
    lng: 9.283,
    loopKm: 6.2,
    notes: "Anello asfaltato di circa 6 km, misurato e piatto: il classico per medi e lunghi.",
  },
  {
    id: "parco-lambro",
    name: "Parco Lambro",
    area: "Lambrate",
    lat: 45.497,
    lng: 9.244,
    notes: "Sterrato e ombra, ottimo d'estate. Collegato alla ciclabile della Martesana.",
  },
  {
    id: "martesana",
    name: "Martesana – Gorla",
    area: "NoLo / Gorla",
    lat: 45.5,
    lng: 9.224,
    notes: "Ciclopedonale lungo il naviglio verso Cassina de' Pecchi: ideale per lunghi andata e ritorno.",
  },
  {
    id: "forlanini",
    name: "Parco Forlanini",
    area: "Forlanini",
    lat: 45.46,
    lng: 9.257,
    loopKm: 3.5,
    notes: "Sterrato morbido e prati, fontanelle all'ingresso di via Corelli.",
  },
  {
    id: "arena",
    name: "Arena Civica",
    area: "Parco Sempione",
    lat: 45.476,
    lng: 9.18,
    notes: "Pista d'atletica (verificare orari e accesso): il posto per le ripetute cronometrate.",
  },
  {
    id: "biblioteca-alberi",
    name: "Biblioteca degli Alberi",
    area: "Porta Nuova",
    lat: 45.483,
    lng: 9.192,
    loopKm: 1.4,
    notes: "Ben illuminato, comodo dopo il lavoro. Anelli corti: meglio per corse facili e allunghi.",
  },
  {
    id: "parco-cave",
    name: "Parco delle Cave",
    area: "Baggio",
    lat: 45.466,
    lng: 9.096,
    loopKm: 4,
    notes: "Laghetti e sterrato, tranquillo. Si collega al Boscoincittà per lunghi nel verde.",
  },
  {
    id: "ravizza",
    name: "Parco Ravizza",
    area: "Bocconi",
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
