import { DREAMS, formatRaceDate } from "../lib/dreams";

/** Scelta del sogno: una gara, un traguardo personale, oppure "Altro" da scrivere a mano. */
export function DreamSelect({ value, onChange, allowNone = true }: { value: string; onChange: (v: string) => void; allowNone?: boolean }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {allowNone && <option value="">Nessuno per ora</option>}
      <optgroup label="Gare a Milano e dintorni">
        {DREAMS.filter((d) => d.kind === "gara").map((d) => (
          <option key={d.id} value={d.id}>
            {d.name} · {d.date ? formatRaceDate(d.date) : ""}
          </option>
        ))}
      </optgroup>
      <optgroup label="Traguardi personali">
        {DREAMS.filter((d) => d.kind === "traguardo").map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </optgroup>
      <option value="altro">Altro: lo scrivo io</option>
    </select>
  );
}
