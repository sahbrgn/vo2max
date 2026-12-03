import { getDream } from "./dreams";
import type { ClubEvent, EventKind } from "./types";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type EventInput = Pick<ClubEvent, "kind" | "title" | "startsAt" | "place" | "description" | "raceId">;

const KINDS: EventKind[] = ["gara", "social", "speciale"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function validateEvent(body: Record<string, unknown>, now = new Date()): Result<EventInput> {
  const kind = body.kind as EventKind;
  if (!KINDS.includes(kind)) return { ok: false, error: "Tipo di evento non valido." };
  const title = str(body.title, 80);
  if (title.length < 3) return { ok: false, error: "Dai un titolo all'evento." };
  const startsAt = new Date(String(body.startsAt));
  if (Number.isNaN(startsAt.getTime())) return { ok: false, error: "Data e ora non valide." };
  if (startsAt < now) return { ok: false, error: "L'evento deve essere nel futuro." };
  if (startsAt.getTime() > now.getTime() + 400 * 86400_000) return { ok: false, error: "L'evento è troppo lontano nel tempo." };
  const place = str(body.place, 120);
  if (place.length < 3) return { ok: false, error: "Scrivi dove vi trovate." };
  const raceId = str(body.raceId, 40) || undefined;
  if (raceId && getDream(raceId)?.kind !== "gara") return { ok: false, error: "Gara non valida." };
  if (kind === "gara" && !raceId) return { ok: false, error: "Scegli la gara." };
  return {
    ok: true,
    value: { kind, title, startsAt: startsAt.toISOString(), place, description: str(body.description, 600) || undefined, raceId: kind === "gara" ? raceId : undefined },
  };
}

/** "1:45" o "45:30" o "3:29:00" → secondi. Tra 10 minuti e 8 ore. */
export function parseTarget(v: unknown): number | undefined | null {
  if (v === undefined || v === null || v === "") return undefined;
  if (typeof v !== "string") return null;
  const parts = v.trim().split(":").map((x) => Number(x));
  if (parts.some((n) => !Number.isInteger(n) || n < 0) || parts.length < 2 || parts.length > 3) return null;
  // Con due numeri: ore:minuti se il primo è piccolo (1:45), altrimenti minuti:secondi (45:30).
  const sec = parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] < 10 ? parts[0] * 3600 + parts[1] * 60 : parts[0] * 60 + parts[1];
  if (parts.slice(1).some((n) => n >= 60)) return null;
  return sec >= 600 && sec <= 8 * 3600 ? sec : null;
}

/** 6300 → "1:45:00", 2730 → "45:30". */
export function formatTarget(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

/** Calendario (.ics) per un evento del club. */
export function eventIcs(e: ClubEvent): string {
  const t = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = new Date(e.startsAt);
  const end = new Date(start.getTime() + 2 * 3600_000);
  const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nafas Run Club//IT",
    "BEGIN:VEVENT",
    `UID:${e.id}@nafas`,
    `DTSTAMP:${t(new Date())}`,
    `DTSTART:${t(start)}`,
    `DTEND:${t(end)}`,
    `SUMMARY:${esc(e.title)}`,
    `LOCATION:${esc(e.place)}`,
    ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/** Eventi non ancora finiti (fino a 3 ore dopo l'inizio), dal più vicino. */
export function upcomingEvents(events: ClubEvent[], now = new Date()): ClubEvent[] {
  return events.filter((e) => new Date(e.startsAt).getTime() > now.getTime() - 3 * 3600_000).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function eventsForRace(events: ClubEvent[], raceId: string, now = new Date()): ClubEvent[] {
  return upcomingEvents(events, now).filter((e) => e.raceId === raceId);
}
