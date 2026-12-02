import Link from "next/link";

export const TAGLINE = "Nafas è per chi si concede, ancora una volta, la possibilità di stupirsi.";

/** Tratti della figura che corre (riquadro 24×24), condivisi da logo e icone. */
export const RUNNER_PATHS = [
  "M14.2 8 Q12.4 10.8 11 13.8",
  "M13.8 8.6 Q16.4 10.6 19.2 9.4",
  "M13.6 8.6 Q10.2 8.8 8 11.4",
  "M11 13.8 Q14.8 14.8 15.6 19.8",
  "M11 13.8 Q9.2 17.6 4.8 17.8",
];

/** Il simbolo di Nafas: una figura che corre, in arancio. */
export function RunnerMark({ size = 24, color = "#ff8a3d" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="16" cy="4" r="2.4" fill={color} />
      <g fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {RUNNER_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** Logo: figura che corre, "Nafas" grande e "Run Club" più piccolo sotto. */
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Nafas Run Club, torna alle uscite">
      <RunnerMark size={26} />
      <span className="brand-word" aria-hidden>
        <b>Nafas</b>
        <small>Run Club</small>
      </span>
    </Link>
  );
}
