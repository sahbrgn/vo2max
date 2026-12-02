import type { Run, Runner } from "./types";

export type SafetyTag = "womenOnly" | "beginner" | "noDrop";

export const SAFETY_LABEL: Record<SafetyTag, string> = {
  womenOnly: "Solo donne",
  beginner: "Principianti",
  noDrop: "Nessuno resta indietro",
};

export const SAFETY_ICON = { womenOnly: "shield", beginner: "sprout", noDrop: "hands" } as const;

/** I badge di sicurezza e fiducia di un'uscita, nell'ordine in cui mostrarli. */
export function safetyTags(run: Run): SafetyTag[] {
  return (["womenOnly", "beginner", "noDrop"] as const).filter((t) => run[t]);
}

/** Vero se l'uscita è solo donne e chi guarda non può iscriversi. */
export function womenOnlyLocked(run: Run, me: Runner | null): boolean {
  return !!run.womenOnly && !!me && me.gender !== "donna";
}

/** Le uscite organizzate da chi ho bloccato non le vedo. */
export function visibleRuns(runs: Run[], blocked: Set<string>): Run[] {
  return blocked.size ? runs.filter((r) => !blocked.has(r.organizerId)) : runs;
}
