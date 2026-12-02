import Link from "next/link";

export const TAGLINE = "Nafas è il respiro di chi si concede, ancora una volta, la possibilità di stupirsi.";

/** Nome dell'app con la scintilla arancio dell'icona. */
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Nafas, torna alle uscite">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 2.5C12.7 8.4 15.6 11.3 21.5 12C15.6 12.7 12.7 15.6 12 21.5C11.3 15.6 8.4 12.7 2.5 12C8.4 11.3 11.3 8.4 12 2.5Z" fill="#ff8a3d" />
      </svg>
      Nafas
    </Link>
  );
}
