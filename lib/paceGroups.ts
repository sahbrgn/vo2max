import { targetPace } from "./match";
import type { Run, Runner } from "./types";

/** Il gruppo più vicino a un ritmo (a pari distanza, il più lento: meglio non strafare). */
export function nearestGroup(groups: number[], pace: number): number {
  return groups.reduce((best, g) => (Math.abs(g - pace) <= Math.abs(best - pace) ? g : best), groups[0]);
}

/** Il gruppo di un iscritto: quello che ha scelto, o il più vicino al suo ritmo per questo tipo di uscita. */
export function groupOf(run: Pick<Run, "type" | "paceGroups" | "paceChoices">, runner: Runner): { pace: number; chosen: boolean } | null {
  const groups = run.paceGroups ?? [];
  if (!groups.length) return null;
  const choice = run.paceChoices?.find((c) => c.runnerId === runner.id && groups.includes(c.pace));
  if (choice) return { pace: choice.pace, chosen: true };
  return { pace: nearestGroup(groups, targetPace(runner, run.type)), chosen: false };
}

/** Gli iscritti divisi per gruppo, dal più veloce. */
export function paceGroupMembers(run: Run, runners: Runner[]): { pace: number; ids: string[] }[] {
  const byId = new Map(runners.map((r) => [r.id, r]));
  const out = (run.paceGroups ?? []).map((pace) => ({ pace, ids: [] as string[] }));
  for (const id of run.participants) {
    const runner = byId.get(id);
    const g = runner && groupOf(run, runner);
    if (g) out.find((x) => x.pace === g.pace)?.ids.push(id);
  }
  return out;
}
