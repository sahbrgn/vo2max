import { getMeetingPoint } from "./milano";
import type { Run } from "./types";

/** Previsione per l'ora di partenza di un'uscita. */
export interface Forecast {
  /** Temperatura, °C (arrotondata). */
  t: number;
  /** Probabilità di pioggia, %. */
  rain: number;
  /** Codice meteo WMO. */
  code: number;
}

export type WeatherKind = "sun" | "partly" | "cloud" | "fog" | "rain" | "snow" | "storm";

export function weatherKind(code: number): WeatherKind {
  if (code === 0) return "sun";
  if (code <= 2) return "partly";
  if (code === 3) return "cloud";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "rain";
}

export const WEATHER_LABEL: Record<WeatherKind, string> = {
  sun: "Sereno",
  partly: "Poco nuvoloso",
  cloud: "Nuvoloso",
  fog: "Nebbia",
  rain: "Pioggia",
  snow: "Neve",
  storm: "Temporale",
};

/** Le previsioni arrivano fino a 16 giorni. */
const HORIZON_MS = 15.5 * 24 * 3600_000;

interface OpenMeteoPoint {
  hourly?: { time: string[]; temperature_2m: number[]; precipitation_probability: (number | null)[]; weather_code: number[] };
}

/** Coordinate arrotondate: uscite allo stesso ritrovo condividono la richiesta. */
const key = (lat: number, lng: number) => `${lat.toFixed(3)},${lng.toFixed(3)}`;

/**
 * Previsioni Open-Meteo (gratuite, senza chiave) per le uscite future,
 * con una sola richiesta per tutti i ritrovi. Gli orari sono in UTC.
 */
export async function forecastsFor(runs: Run[], now = new Date(), fetcher: typeof fetch = fetch): Promise<Record<string, Forecast>> {
  const upcoming = runs.filter((r) => {
    const t = new Date(r.startsAt).getTime() - now.getTime();
    return t > -3600_000 && t < HORIZON_MS && getMeetingPoint(r.meetingPoint);
  });
  if (!upcoming.length) return {};
  const points = new Map<string, { lat: number; lng: number }>();
  for (const r of upcoming) {
    const mp = getMeetingPoint(r.meetingPoint)!;
    points.set(key(mp.lat, mp.lng), { lat: mp.lat, lng: mp.lng });
  }
  const list = [...points.entries()];
  const base = process.env.WEATHER_API_URL || "https://api.open-meteo.com/v1/forecast";
  const qs = new URLSearchParams({
    latitude: list.map(([, p]) => p.lat.toFixed(3)).join(","),
    longitude: list.map(([, p]) => p.lng.toFixed(3)).join(","),
    hourly: "temperature_2m,precipitation_probability,weather_code",
    timezone: "UTC",
    forecast_days: "16",
  });
  const res = await fetcher(`${base}?${qs}`, { next: { revalidate: 3600 } } as RequestInit);
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const data = (await res.json()) as OpenMeteoPoint | OpenMeteoPoint[];
  const byPoint = new Map(list.map(([k], i) => [k, (Array.isArray(data) ? data[i] : data)?.hourly]));
  const out: Record<string, Forecast> = {};
  for (const r of upcoming) {
    const mp = getMeetingPoint(r.meetingPoint)!;
    const h = byPoint.get(key(mp.lat, mp.lng));
    if (!h) continue;
    // Ora intera più vicina alla partenza, nel formato di Open-Meteo ("2027-03-07T08:00").
    const d = new Date(Math.round(new Date(r.startsAt).getTime() / 3600_000) * 3600_000);
    const i = h.time.indexOf(d.toISOString().slice(0, 13) + ":00");
    if (i < 0 || h.temperature_2m[i] == null) continue;
    out[r.id] = { t: Math.round(h.temperature_2m[i]), rain: h.precipitation_probability[i] ?? 0, code: h.weather_code[i] };
  }
  return out;
}
