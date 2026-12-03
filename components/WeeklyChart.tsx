"use client";

import { useState } from "react";
import type { WeekBar } from "../lib/stats";
import { TZ } from "../lib/time";

const W = 340;
const H = 170;
const PAD = { top: 26, right: 4, bottom: 22, left: 30 };
const fmt = (km: number) => km.toLocaleString("it-IT", { maximumFractionDigits: 1 });
const dayMonth = (d: Date) => d.toLocaleDateString("it-IT", { timeZone: TZ, day: "numeric", month: "short" });

/** Un passo "tondo" per l'asse: 5, 10, 20, 25, 50… */
function niceStep(max: number): number {
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  return ([1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow) || 5;
}

/** Barra con gli angoli in alto arrotondati (4px) e la base dritta sull'asse. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`;
}

/** Km a settimana, ultime 12 settimane. Tocca una barra per il dettaglio. */
export function WeeklyChart({ weeks }: { weeks: WeekBar[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(...weeks.map((w) => w.km), 1);
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / weeks.length;
  const gap = 2;
  const barW = Math.min(18, slot - gap * 2 - 4);
  const y = (km: number) => PAD.top + plotH - (km / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const active = sel ?? weeks.length - 1;
  const a = weeks[active];
  const aStart = new Date(a.start);
  const aEnd = new Date(aStart.getTime() + 6 * 86400_000);
  // Il dettaglio della settimana scelta sta in alto, al centro del grafico.
  const tipX = (PAD.left + W - PAD.right) / 2;

  return (
    <figure className="weekly-chart" onMouseLeave={() => setSel(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Chilometri a settimana nelle ultime 12 settimane">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className={t === 0 ? "axis" : "grid"} />
            <text x={PAD.left - 6} y={y(t) + 3.5} textAnchor="end" className="tick">
              {t}
            </text>
          </g>
        ))}
        {weeks.map((w, i) => {
          const x = PAD.left + slot * i + (slot - barW) / 2;
          const h = (w.km / top) * plotH;
          return (
            <g key={w.start}>
              {w.km > 0 && <path d={barPath(x, y(w.km), barW, h)} className={`bar ${i === active ? "on" : ""}`} />}
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={plotH + PAD.bottom}
                fill="transparent"
                onMouseEnter={() => setSel(i)}
                onClick={() => setSel(i)}
              >
                <title>
                  {`Settimana del ${dayMonth(new Date(w.start))}: ${fmt(w.km)} km, ${w.runs} ${w.runs === 1 ? "corsa" : "corse"}`}
                </title>
              </rect>
            </g>
          );
        })}
        {[0, 4, 8].map((i) => (
          <text key={i} x={PAD.left + slot * i + slot / 2} y={H - 6} textAnchor="middle" className="tick">
            {dayMonth(new Date(weeks[i].start))}
          </text>
        ))}
        <text x={PAD.left + slot * (weeks.length - 1) + slot / 2} y={H - 6} textAnchor="middle" className="tick">
          Ora
        </text>
        <line x1={PAD.left + slot * active + slot / 2} x2={PAD.left + slot * active + slot / 2} y1={PAD.top - 4} y2={y(a.km)} className="crosshair" />
        <text x={tipX} y={14} textAnchor="middle" className="tip">
          <tspan className="tip-strong">{fmt(a.km)} km</tspan>
          <tspan dx="6">
            · {a.runs} {a.runs === 1 ? "corsa" : "corse"} · {dayMonth(aStart)}–{dayMonth(aEnd)}
          </tspan>
        </text>
      </svg>
    </figure>
  );
}
