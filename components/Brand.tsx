import Link from "next/link";

export const TAGLINE = "Nafas è per chi si concede, ancora una volta, la possibilità di stupirsi.";
export const SUBTITLE = "Trova chi corre verso il tuo stesso sogno.";

/** Tratti della figura che corre (riquadro 24×24), condivisi da logo e icone. */
export const RUNNER_PATHS = [
  "M14.2 8 Q12.4 10.8 11 13.8",
  "M13.8 8.6 Q16.4 10.6 19.2 9.4",
  "M13.6 8.6 Q10.2 8.8 8 11.4",
  "M11 13.8 Q14.8 14.8 15.6 19.8",
  "M11 13.8 Q9.2 17.6 4.8 17.8",
];

/** Il simbolo di Nafas: figura che corre a linea singola. Prende il colore del testo. */
export function RunnerMark({ size = 28, stroke = 1.7 }: { size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="16" cy="4.2" r="2" />
      {RUNNER_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Logo ufficiale: la figura insieme alla scritta "Nafas Run Club". */
export function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={`logo logo-${size}`}>
      <RunnerMark size={size === "lg" ? 64 : 30} stroke={size === "lg" ? 1.5 : 1.7} />
      <span className="logo-word">
        <b>Nafas</b>
        <small>Run Club</small>
      </span>
    </span>
  );
}

/** Logo nell'intestazione, con link alla home. */
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Nafas Run Club, torna alle uscite">
      <Logo />
    </Link>
  );
}
