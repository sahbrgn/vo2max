import { distanceKm } from "./geo";
import { filterRuns } from "./match";
import { getMeetingPoint, type Neighborhood } from "./milano";
import type { Run } from "./types";

/** Raggio entro cui un'uscita conta come "della zona": più stretto in città, più largo nei comuni. */
export function zoneRadiusKm(zone: Neighborhood): number {
  return zone.kind === "quartiere" ? 3.5 : 6;
}

/** Prossime uscite con il ritrovo vicino al centro della zona, dalla più vicina nel tempo. */
export function zoneRuns(zone: Neighborhood, runs: Run[], now = new Date(), limit = 5): Run[] {
  const radius = zoneRadiusKm(zone);
  return filterRuns(runs, { now, includeFull: true })
    .filter((r) => {
      const mp = getMeetingPoint(r.meetingPoint);
      return !!mp && distanceKm(zone, mp) <= radius;
    })
    .slice(0, limit);
}

export const REPORT_REASONS = ["Offensivo o molesto", "Spam o pubblicità", "Contenuto inappropriato", "Altro"];

const AVATAR_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
/** Le foto vengono ridotte nel telefono a ~192 px: oltre questo limite qualcosa non va. */
export const AVATAR_MAX_CHARS = 250_000;

export function validAvatar(input: unknown): input is string {
  return typeof input === "string" && input.length <= AVATAR_MAX_CHARS && AVATAR_RE.test(input);
}

export function parseAvatar(dataUrl: string): { type: string; bytes: Buffer } {
  const [head, b64] = dataUrl.split(",", 2);
  return { type: head.slice(5, head.indexOf(";")), bytes: Buffer.from(b64, "base64") };
}

/** Le foto delle uscite arrivano ridotte nel telefono (lato lungo 1280 px). */
export const RUN_PHOTO_MAX_CHARS = 900_000;

export function validRunPhoto(input: unknown): input is string {
  return typeof input === "string" && input.length <= RUN_PHOTO_MAX_CHARS && AVATAR_RE.test(input);
}
