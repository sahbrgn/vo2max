/** Tutti gli orari dell'app sono espressi nel fuso di Milano. */
export const TZ = "Europe/Rome";

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface RomeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 0 = domenica. */
  weekday: number;
}

export function romeParts(date: Date): RomeParts {
  const p = Object.fromEntries(partsFmt.formatToParts(date).map((x) => [x.type, x.value]));
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
    weekday: WEEKDAYS.indexOf(p.weekday),
  };
}

/** Converte una data/ora "da orologio di Milano" in un istante UTC. */
export function fromRome(year: number, month: number, day: number, hour: number, minute: number): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  // Differenza tra l'ora che Milano mostra per `guess` e quella voluta: è l'offset del fuso.
  const p = romeParts(guess);
  const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  return new Date(guess.getTime() - (shown - guess.getTime()));
}

/** Data/ora di Milano tra `dayOffset` giorni rispetto a `now`. */
export function romeDayAt(now: Date, dayOffset: number, hour: number, minute = 0): Date {
  const p = romeParts(now);
  const base = new Date(Date.UTC(p.year, p.month - 1, p.day + dayOffset));
  return fromRome(base.getUTCFullYear(), base.getUTCMonth() + 1, base.getUTCDate(), hour, minute);
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("it-IT", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDayShort(iso: string): string {
  return new Date(iso).toLocaleDateString("it-IT", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("it-IT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
}

/** Valore per <input type="datetime-local"> nel fuso di Milano. */
export function toRomeInputValue(date: Date): string {
  const p = romeParts(date);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** Interpreta il valore di <input type="datetime-local"> come ora di Milano. */
export function fromRomeInputValue(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  return fromRome(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]));
}

/** Orario di un messaggio: solo l'ora se è di oggi, altrimenti anche il giorno. */
export function formatStamp(iso: string, now = new Date()): string {
  const a = romeParts(new Date(iso));
  const b = romeParts(now);
  const sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
  return sameDay ? formatTime(iso) : `${formatDayShort(iso)}, ${formatTime(iso)}`;
}

/** "02.12.26": data compatta di Milano, per le card. */
export function shortDate(iso: string): string {
  const p = romeParts(new Date(iso));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(p.day)}.${two(p.month)}.${two(p.year % 100)}`;
}
