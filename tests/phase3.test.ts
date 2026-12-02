import { describe, expect, it } from "vitest";
import { newRunAudience, newRunMessage, reminderWindow } from "../lib/notify";
import { validSubscription } from "../lib/push";
import { nextInSeries, seriesLabel, waitPosition } from "../lib/series";
import { weeklyDates } from "../lib/store/types";
import { romeParts } from "../lib/time";
import { DEFAULT_NOTIFY, type NotifyPrefs, type Run, type Runner } from "../lib/types";
import { validateRun } from "../lib/validate";
import { forecastsFor, weatherKind } from "../lib/weather";

const runner = (id: string, extra: Partial<Runner> = {}): Runner => ({
  id,
  name: id,
  easyPace: 330,
  marathonPace: 300,
  neighborhood: "navigli",
  createdAt: "2026-01-01T00:00:00Z",
  ...extra,
});

const run = (extra: Partial<Run> = {}): Run => ({
  id: "r1",
  title: "Lungo",
  type: "lungo",
  startsAt: "2027-03-07T07:00:00Z",
  meetingPoint: "darsena",
  distanceKm: 20,
  paceMin: 320,
  paceMax: 340,
  maxParticipants: 10,
  organizerId: "org",
  participants: ["org"],
  messages: [],
  createdAt: "2026-01-01T00:00:00Z",
  ...extra,
});

describe("chi avvisare di una nuova uscita", () => {
  const prefs = (ids: string[], p: NotifyPrefs = DEFAULT_NOTIFY) => new Map(ids.map((id) => [id, p]));

  it("zona vicina e stesso sogno; il sogno vale di più", () => {
    const runners = [
      runner("org"),
      runner("vicino"),
      runner("lontano", { neighborhood: "sesto-san-giovanni" }),
      runner("sogno", { neighborhood: "sesto-san-giovanni", dreamId: "milano-marathon" }),
      runner("entrambi", { dreamId: "milano-marathon" }),
      runner("senza-notifiche"),
    ];
    const a = newRunAudience(run({ forRace: "milano-marathon" }), runners, prefs(["org", "vicino", "lontano", "sogno", "entrambi"]), new Set());
    expect(Object.fromEntries(a)).toEqual({ vicino: "zone", sogno: "dream", entrambi: "dream" });
  });

  it("rispetta preferenze, iscritti, blocchi e uscite solo donne", () => {
    const runners = [runner("lei", { gender: "donna" }), runner("lui", { gender: "uomo" }), runner("iscritta", { gender: "donna" }), runner("bloccata", { gender: "donna" })];
    const r = run({ womenOnly: true, participants: ["org", "iscritta"] });
    const a = newRunAudience(r, runners, prefs(runners.map((x) => x.id)), new Set(["bloccata"]));
    expect([...a.keys()]).toEqual(["lei"]);
    const off = newRunAudience(r, runners, prefs(["lei"], { zone: false, dream: true, reminder: true }), new Set());
    expect(off.size).toBe(0);
  });

  it("testi brevi con link all'uscita", () => {
    const m = newRunMessage(run({ forRace: "milano-marathon" }), "dream");
    expect(m.title).toMatch(/^Nuova uscita verso /);
    expect(m.body).toContain("Darsena");
    expect(m.url).toBe("/uscite/r1");
  });

  it("promemoria: tutto il giorno di domani a Milano", () => {
    const { from, to } = reminderWindow(new Date("2027-03-06T17:00:00Z"));
    expect(from.toISOString()).toBe("2027-03-06T23:00:00.000Z");
    expect(to.toISOString()).toBe("2027-03-07T23:00:00.000Z");
  });
});

describe("abbonamenti push", () => {
  const keys = { p256dh: "BElz", auth: "abc" };
  it("accetta solo i servizi push dei browser", () => {
    expect(validSubscription({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys })).toMatchObject({ auth: "abc" });
    expect(validSubscription({ endpoint: "https://web.push.apple.com/abc", keys })).not.toBeNull();
    expect(validSubscription({ endpoint: "https://updates.push.services.mozilla.com/wpush/v2/x", keys })).not.toBeNull();
    expect(validSubscription({ endpoint: "https://evil.example.com/x", keys })).toBeNull();
    expect(validSubscription({ endpoint: "http://fcm.googleapis.com/x", keys })).toBeNull();
    expect(validSubscription({ endpoint: "https://fcm.googleapis.com/x" })).toBeNull();
    expect(validSubscription(null)).toBeNull();
  });
});

describe("uscite ogni settimana", () => {
  it("stessa ora di Milano anche con il cambio dell'ora legale", () => {
    // L'ora legale 2027 inizia domenica 28 marzo.
    const dates = weeklyDates("2027-03-21T07:00:00Z", 3);
    expect(dates).toEqual(["2027-03-21T07:00:00.000Z", "2027-03-28T06:00:00.000Z", "2027-04-04T06:00:00.000Z"]);
    expect(dates.map((d) => romeParts(new Date(d)).hour)).toEqual([8, 8, 8]);
    expect(weeklyDates("2027-03-21T07:00:00Z", 0)).toHaveLength(1);
  });

  it("etichetta, prossime date e posizione in lista d'attesa", () => {
    const a = run({ id: "a", seriesId: "a", startsAt: "2027-03-07T07:00:00Z", waitlist: ["x", "y"] });
    const b = run({ id: "b", seriesId: "a", startsAt: "2027-03-14T07:00:00Z" });
    expect(seriesLabel(a)).toBe("Ogni domenica");
    expect(seriesLabel(run())).toBeNull();
    expect(nextInSeries([b, a], a).map((r) => r.id)).toEqual(["b"]);
    expect(waitPosition(a, "y")).toBe(2);
    expect(waitPosition(a, "z")).toBe(0);
  });

  it("si accettano solo 4, 8 o 12 settimane", () => {
    const base = { title: "Easy", type: "easy", startsAt: "2099-01-01T08:00:00Z", meetingPoint: "darsena", distanceKm: 8, paceMin: 330, paceMax: 360, maxParticipants: 10 };
    const v = (w: unknown) => {
      const r = validateRun({ ...base, repeatWeeks: w });
      return r.ok ? r.value.repeatWeeks : "errore";
    };
    expect([v(4), v(8), v(12), v(5), v(52), v(undefined)]).toEqual([4, 8, 12, undefined, undefined, undefined]);
  });
});

describe("meteo", () => {
  it("codici WMO", () => {
    expect([0, 2, 3, 45, 61, 81, 73, 95].map(weatherKind)).toEqual(["sun", "partly", "cloud", "fog", "rain", "rain", "snow", "storm"]);
  });

  it("una richiesta per tutti i ritrovi, previsione all'ora di partenza", async () => {
    const now = new Date("2027-03-05T10:00:00Z");
    const runs = [
      run({ id: "a", startsAt: "2027-03-07T07:00:00Z" }),
      run({ id: "b", startsAt: "2027-03-07T08:20:00Z" }),
      run({ id: "c", meetingPoint: "idroscalo", startsAt: "2027-03-06T17:00:00Z" }),
      run({ id: "lontana", startsAt: "2027-04-30T07:00:00Z" }),
    ];
    const urls: string[] = [];
    const point = (t: number) => ({
      hourly: {
        time: ["2027-03-06T17:00", "2027-03-07T07:00", "2027-03-07T08:00"],
        temperature_2m: [t, 9.6, 11.2],
        precipitation_probability: [70, 10, 20],
        weather_code: [61, 0, 2],
      },
    });
    const fetcher = (async (u: string) => {
      urls.push(u);
      return new Response(JSON.stringify([point(5), point(4.4)]));
    }) as unknown as typeof fetch;
    const f = await forecastsFor(runs, now, fetcher);
    expect(urls).toHaveLength(1);
    expect(f).toEqual({
      a: { t: 10, rain: 10, code: 0 },
      b: { t: 11, rain: 20, code: 2 },
      c: { t: 4, rain: 70, code: 61 },
    });
  });
});

describe("elenco con le uscite al completo", () => {
  it("si vedono di base, si possono nascondere", async () => {
    const { combineFilters } = await import("../lib/ui");
    expect(combineFilters("tutte", {}).includeFull).toBe(true);
    expect(combineFilters("tutte", { hideFull: true }).includeFull).toBe(false);
    expect("hideFull" in combineFilters("tutte", { hideFull: true })).toBe(false);
  });
});
