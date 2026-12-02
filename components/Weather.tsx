"use client";

import { useEffect, useState } from "react";
import type { Run } from "../lib/types";
import { WEATHER_LABEL, weatherKind, type Forecast } from "../lib/weather";
import { Icon } from "./Icon";

// Una sola richiesta per pagina, condivisa da tutte le schede.
let cache: Record<string, Forecast> | null = null;
let pending: Promise<Record<string, Forecast>> | null = null;

function loadWeather(): Promise<Record<string, Forecast>> {
  if (cache) return Promise.resolve(cache);
  pending ??= fetch("/api/weather")
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((d: Record<string, Forecast>) => (cache = d));
  return pending;
}

export function useForecast(runId: string): Forecast | null {
  const [f, setF] = useState<Forecast | null>(cache?.[runId] ?? null);
  useEffect(() => {
    let alive = true;
    loadWeather().then((d) => alive && setF(d[runId] ?? null));
    return () => {
      alive = false;
    };
  }, [runId]);
  return f;
}

/** Piccola etichetta nella scheda: icona, gradi e pioggia (se probabile). */
export function WeatherChip({ run }: { run: Run }) {
  const f = useForecast(run.id);
  if (!f) return null;
  const kind = weatherKind(f.code);
  return (
    <span className="wx" title={WEATHER_LABEL[kind]}>
      <Icon name={kind} size={16} label={WEATHER_LABEL[kind]} /> {f.t}°{f.rain >= 30 && <small> · {f.rain}%</small>}
    </span>
  );
}

/** Riga del meteo nella pagina dell'uscita. */
export function WeatherRow({ run }: { run: Run }) {
  const f = useForecast(run.id);
  if (!f) return null;
  const kind = weatherKind(f.code);
  return (
    <div className="info-row">
      <span className="option-ico">
        <Icon name={kind} size={20} />
      </span>
      <div>
        <b>
          {WEATHER_LABEL[kind]} · {f.t}°
        </b>
        <small>
          Pioggia {f.rain}% alla partenza · previsioni Open-Meteo
        </small>
      </div>
    </div>
  );
}
