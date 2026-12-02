import Link from "next/link";

export const TAGLINE = "Nafas è il respiro di chi si concede, ancora una volta, la possibilità di stupirsi.";

/** La scintilla arancio dell'icona. */
export function Spark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2.5C12.7 8.4 15.6 11.3 21.5 12C15.6 12.7 12.7 15.6 12 21.5C11.3 15.6 8.4 12.7 2.5 12C8.4 11.3 11.3 8.4 12 2.5Z" fill="#ff8a3d" />
    </svg>
  );
}

/** Logo: scintilla, "Nafas" grande e "Run Club" più piccolo sotto. */
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Nafas Run Club, torna alle uscite">
      <Spark />
      <span className="brand-word" aria-hidden>
        <b>Nafas</b>
        <small>Run Club</small>
      </span>
    </Link>
  );
}
