"use client";

import { useEffect, useState } from "react";
import { formatPace, parsePace } from "../lib/pace";

/** Campo ritmo in formato min:sec. Restituisce i secondi al km, o null se non valido. */
export function PaceInput({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number | null;
  onChange: (seconds: number | null) => void;
}) {
  const [text, setText] = useState(value ? formatPace(value) : "");

  useEffect(() => {
    // Riallinea il testo se il valore cambia dall'esterno (es. caricamento del profilo).
    if (value != null && parsePace(text) !== value) setText(formatPace(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const invalid = text !== "" && parsePace(text) === null;

  return (
    <label className="field">
      <span>{label}</span>
      <div className="pace-input">
        <input
          inputMode="numeric"
          placeholder="5:30"
          value={text}
          aria-invalid={invalid}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parsePace(e.target.value));
          }}
        />
        <span className="suffix">/km</span>
      </div>
      {invalid ? <small className="error-text">Formato min:sec, es. 5:30</small> : hint && <small>{hint}</small>}
    </label>
  );
}
