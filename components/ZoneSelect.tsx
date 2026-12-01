import { ZONE_GROUPS, zonesOf } from "../lib/milano";

/** Menu delle zone: quartieri di Milano e comuni vicini, in due gruppi separati. */
export function ZoneSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Scegli…</option>
      {ZONE_GROUPS.map((g) => (
        <optgroup key={g.kind} label={g.label}>
          {zonesOf(g.kind).map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
