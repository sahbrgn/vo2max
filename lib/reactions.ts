import type { Reaction } from "./types";

/** Le reazioni alle uscite, come su Slack: si possono mettere più reazioni diverse. */
export const REACTIONS = ["🔥", "💪", "👏", "❤️", "😂", "🥵", "🏃", "☕"] as const;

export const validReaction = (v: unknown): v is string => typeof v === "string" && (REACTIONS as readonly string[]).includes(v);

/** Da righe (chi, quale) a gruppi per reazione, nell'ordine dell'elenco. */
export function groupReactions(rows: { runnerId: string; emoji: string }[]): Reaction[] {
  return REACTIONS.map((emoji) => ({ emoji, by: rows.filter((r) => r.emoji === emoji).map((r) => r.runnerId) })).filter((r) => r.by.length > 0);
}
