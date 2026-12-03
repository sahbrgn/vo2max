import { presentIds } from "./activity";
import type { Run } from "./types";

export interface Buddy {
  runnerId: string;
  /** Uscite in cui c'eravate entrambi. */
  together: number;
  /** L'ultima volta insieme (partenza dell'uscita). */
  lastAt: string;
}

/** Con chi ho corso di più: contano solo le uscite in cui entrambi abbiamo detto "c'ero". */
export function buddiesOf(runs: Run[], me: string, now = new Date()): Buddy[] {
  const map = new Map<string, Buddy>();
  for (const run of runs) {
    if (new Date(run.startsAt) > now) continue;
    const there = presentIds(run);
    if (!there.has(me)) continue;
    for (const id of there) {
      if (id === me) continue;
      const b = map.get(id) ?? { runnerId: id, together: 0, lastAt: run.startsAt };
      b.together += 1;
      if (run.startsAt > b.lastAt) b.lastAt = run.startsAt;
      map.set(id, b);
    }
  }
  return [...map.values()].sort((a, b) => b.together - a.together || b.lastAt.localeCompare(a.lastAt));
}

/** "Marco", "Marco e Anna", "Marco, Anna e altri 2". */
export function namesLine(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return names.length === 3 ? `${names[0]}, ${names[1]} e ${names[2]}` : `${names[0]}, ${names[1]} e altri ${names.length - 2}`;
}
