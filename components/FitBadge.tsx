import type { Fit } from "../lib/match";
import { Icon } from "./Icon";

const LABEL: Record<Fit, string> = {
  perfetto: "Il tuo ritmo",
  adatto: "Ritmo vicino",
  fuori: "Fuori ritmo",
};

export function FitBadge({ fit }: { fit: Fit }) {
  return (
    <span className={`badge fit-${fit}`}>
      {fit === "perfetto" && <Icon name="check" size={13} stroke={3} />}
      {LABEL[fit]}
    </span>
  );
}
