/** Il percorso di una corsa come piccolo disegno (senza mappa: niente vie, niente indirizzi). */
export function RouteShape({ route, size = 56, stroke = 2.4 }: { route: [number, number][]; size?: number; stroke?: number }) {
  if (route.length < 2) {
    return (
      <svg className="route-shape" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2 2.5" />
      </svg>
    );
  }
  const k = Math.cos((route[0][0] * Math.PI) / 180);
  const xs = route.map((p) => p[1] * k);
  const ys = route.map((p) => -p[0]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1e-6;
  const pad = stroke * 2;
  const s = (size - pad * 2) / span;
  const offX = pad + (size - pad * 2 - (Math.max(...xs) - minX) * s) / 2;
  const offY = pad + (size - pad * 2 - (Math.max(...ys) - minY) * s) / 2;
  const d = xs.map((x, i) => `${i ? "L" : "M"}${(offX + (x - minX) * s).toFixed(1)} ${(offY + (ys[i] - minY) * s).toFixed(1)}`).join("");
  return (
    <svg className="route-shape" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <path d={d} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
