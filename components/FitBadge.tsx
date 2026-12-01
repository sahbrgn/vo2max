import type { Fit } from "../lib/match";

const LABEL: Record<Fit, string> = {
  perfetto: "Il tuo ritmo",
  adatto: "Ritmo vicino",
  fuori: "Fuori ritmo",
};

export function FitBadge({ fit }: { fit: Fit }) {
  return <span className={`tag fit-${fit}`}>{LABEL[fit]}</span>;
}
