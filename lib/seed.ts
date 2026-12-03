import { getDream } from "./dreams";
import { fromRome, romeDayAt, romeParts } from "./time";
import { demoLoop, demoOutAndBack, routeLength } from "./routes";
import type { ClubEvent, ClubRoute, Db, RaceGoer, Run, Runner } from "./types";

/** Dati dimostrativi: runner e uscite di Milano nelle prossime due settimane. */
export function buildSeed(now = new Date()): Db {
  const createdAt = now.toISOString();
  const r = (
    id: string,
    name: string,
    easy: number,
    mp: number,
    neighborhood: string,
    goalRace?: string,
    bio?: string,
  ): Runner => ({ id, name, easyPace: easy, marathonPace: mp, neighborhood, goalRace, bio, createdAt });

  const runners: Runner[] = [
    r("u-giulia", "Giulia R.", 335, 300, "isola", "Milano Marathon 2027", "Obiettivo sub 3h30, cerco compagni per i lunghi."),
    r("u-marco", "Marco T.", 315, 280, "navigli", "Milano Marathon 2027", "Alzaia del Naviglio è casa mia."),
    r("u-sara", "Sara B.", 380, 345, "porta-venezia", "Mezza di Milano", "Seconda mezza, corro con calma."),
    r("u-luca", "Luca F.", 290, 255, "citylife", "Berlin Marathon 2027", "Ripetute al Monte Stella il martedì."),
    r("u-chiara", "Chiara M.", 355, 320, "citta-studi", "Milano Marathon 2027"),
    r("u-paolo", "Paolo D.", 400, 365, "lambrate", "Prima maratona!", "Prima maratona, tutto nuovo."),
    r("u-elena", "Elena V.", 325, 290, "porta-romana", "Valencia 2027"),
    r("u-davide", "Davide C.", 345, 310, "nolo", "Milano Marathon 2027", "Lunghi sulla Martesana la domenica."),
    r("u-anna", "Anna G.", 370, 335, "sesto-san-giovanni", undefined, "Corro al Parco Nord e a Monza."),
    r("u-fede", "Federico L.", 305, 270, "san-siro", "Milano Marathon 2027"),
  ];

  let n = 0;
  const run = (
    dayOffset: number,
    hour: number,
    minute: number,
    data: Omit<Run, "id" | "startsAt" | "messages" | "createdAt"> & { messages?: [string, string][] },
  ): Run => {
    const id = `demo-${++n}`;
    const startsAt = romeDayAt(now, dayOffset, hour, minute);
    return {
      ...data,
      id,
      startsAt: startsAt.toISOString(),
      createdAt,
      messages: (data.messages ?? []).map(([authorId, text], i) => ({
        id: `${id}-m${i}`,
        authorId,
        text,
        at: new Date(now.getTime() - (10 - i) * 3600_000).toISOString(),
      })),
    };
  };

  // Il prossimo sabato/domenica rispetto a oggi (a Milano).
  const today = romeDayAt(now, 0, 12).getUTCDay();
  const toSunday = (7 - today) % 7 || 7;
  const toSaturday = toSunday - 1 || 7;

  const runs: Run[] = [
    run(toSunday, 8, 0, {
      title: "Lungo 28 km sull'alzaia del Naviglio Grande",
      type: "lungo",
      meetingPoint: "darsena",
      distanceKm: 28,
      paceMin: 320,
      paceMax: 340,
      maxParticipants: 12,
      organizerId: "u-marco",
      participants: ["u-marco", "u-giulia", "u-fede"],
      description: "Andata verso Abbiategrasso e ritorno. Rifornimento al km 14 (portate un gel). Ritmo costante, nessuno resta indietro.",
      messages: [
        ["u-marco", "Ritrovo alle 7:50 davanti alla Darsena, lato piazza XXIV Maggio."],
        ["u-giulia", "Ci sono! Porto acqua in più per il ritorno."],
      ],
    }),
    run(toSunday, 8, 30, {
      title: "Lungo tranquillo Martesana 22 km",
      type: "lungo",
      meetingPoint: "martesana",
      distanceKm: 22,
      paceMin: 345,
      paceMax: 375,
      maxParticipants: 10,
      organizerId: "u-davide",
      participants: ["u-davide", "u-chiara"],
      description: "Fino a Cernusco e ritorno. Ritmo chiacchierato, perfetto per chi prepara la prima maratona.",
    }),
    run(toSunday, 9, 0, {
      title: "Giri dell'Idroscalo – 3 × 6,2 km",
      type: "medio",
      meetingPoint: "idroscalo",
      distanceKm: 18.6,
      paceMin: 285,
      paceMax: 300,
      maxParticipants: 8,
      organizerId: "u-elena",
      participants: ["u-elena"],
      description: "Primo giro di riscaldamento, poi due giri a ritmo maratona.",
    }),
    run(toSaturday, 9, 0, {
      title: "Easy 10 km a Parco Nord",
      type: "easy",
      meetingPoint: "parco-nord",
      distanceKm: 10,
      paceMin: 330,
      paceMax: 390,
      // Tre gruppi di ritmo, stesso ritrovo. Sara ha scelto il gruppo delle 6:00; gli altri vanno nel più vicino.
      paceGroups: [330, 360, 390],
      paceChoices: [{ runnerId: "u-sara", pace: 360 }],
      maxParticipants: 15,
      organizerId: "u-anna",
      participants: ["u-anna", "u-paolo", "u-sara"],
      description: "Giro sullo sterrato, caffè alla fine.",
    }),
    run(toSaturday, 8, 0, {
      title: "Uscita facile Parco Sempione + allunghi",
      type: "easy",
      meetingPoint: "arco-pace",
      distanceKm: 8,
      paceMin: 330,
      paceMax: 350,
      maxParticipants: 12,
      organizerId: "u-giulia",
      participants: ["u-giulia", "u-elena"],
      reactions: [
        { emoji: "🔥", by: ["u-chiara", "u-sara"] },
        { emoji: "☕", by: ["u-elena"] },
      ],
    }),
    run(1, 19, 0, {
      title: "Ripetute in salita al Monte Stella",
      type: "ripetute",
      meetingPoint: "monte-stella",
      distanceKm: 10,
      paceMin: 250,
      paceMax: 280,
      maxParticipants: 8,
      organizerId: "u-luca",
      participants: ["u-luca", "u-fede", "u-marco"],
      description: "2 km di riscaldamento, 8 × 300 m in salita con recupero in discesa, defaticamento.",
    }),
    run(1, 18, 45, {
      title: "Easy dopo il lavoro – Biblioteca degli Alberi",
      type: "easy",
      meetingPoint: "biblioteca-alberi",
      distanceKm: 7,
      paceMin: 345,
      paceMax: 370,
      maxParticipants: 10,
      organizerId: "u-chiara",
      participants: ["u-chiara", "u-sara"],
      description: "Zona ben illuminata, ritmo tranquillo. Ideale anche per chi ha appena iniziato.",
    }),
    run(2, 7, 0, {
      title: "Alba al Forlanini",
      type: "easy",
      meetingPoint: "forlanini",
      distanceKm: 9,
      paceMin: 340,
      paceMax: 365,
      maxParticipants: 8,
      organizerId: "u-chiara",
      participants: ["u-chiara"],
    }),
    run(3, 19, 30, {
      title: "Ripetute in pista – 6 × 1000",
      type: "ripetute",
      meetingPoint: "arena",
      distanceKm: 11,
      paceMin: 255,
      paceMax: 285,
      maxParticipants: 10,
      organizerId: "u-fede",
      participants: ["u-fede", "u-luca", "u-elena"],
      description: "1000 m a ritmo 10 km con recupero di 2 minuti. Verificate di avere accesso alla pista.",
    }),
    run(3, 13, 0, {
      title: "Corsa in pausa pranzo – Parco Ravizza",
      type: "easy",
      meetingPoint: "ravizza",
      distanceKm: 6,
      paceMin: 330,
      paceMax: 360,
      maxParticipants: 6,
      organizerId: "u-elena",
      participants: ["u-elena", "u-giulia", "u-marco", "u-chiara", "u-davide", "u-fede"],
    }),
    run(4, 19, 0, {
      title: "Medio 12 km al Parco Lambro",
      type: "medio",
      meetingPoint: "parco-lambro",
      distanceKm: 12,
      paceMin: 300,
      paceMax: 320,
      maxParticipants: 10,
      organizerId: "u-davide",
      participants: ["u-davide", "u-giulia"],
      description: "3 km facili, 8 km a ritmo maratona, 1 km facile.",
    }),
    run(toSaturday, 8, 30, {
      title: "Giro lungo nel Parco di Monza – 16 km",
      type: "lungo",
      meetingPoint: "parco-monza",
      distanceKm: 16,
      paceMin: 350,
      paceMax: 375,
      maxParticipants: 12,
      organizerId: "u-anna",
      participants: ["u-anna", "u-davide"],
      description: "Due giri del parco tra viali e sterrato. Ritrovo davanti alla Villa Reale, lato giardini.",
    }),
    run(toSunday + 7, 8, 0, {
      title: "Lungo 32 km – Parco delle Cave e Boscoincittà",
      type: "lungo",
      meetingPoint: "parco-cave",
      distanceKm: 32,
      paceMin: 315,
      paceMax: 335,
      maxParticipants: 10,
      organizerId: "u-fede",
      participants: ["u-fede"],
      description: "Il lungo più lungo del blocco. Percorso nel verde, giro da 8 km da ripetere 4 volte (punto acqua alla partenza).",
    }),
  ];

  // Il sogno di ogni runner di esempio (Berlino e Valencia restano scritti a mano).
  const DREAM_OF: Record<string, string> = {
    "u-giulia": "milano-marathon",
    "u-marco": "milano-marathon",
    "u-chiara": "milano-marathon",
    "u-davide": "milano-marathon",
    "u-fede": "milano-marathon",
    "u-sara": "stramilano",
    "u-paolo": "goal-marathon",
    "u-anna": "deejay-ten",
  };
  for (const r of runners) {
    const d = getDream(DREAM_OF[r.id]);
    if (d) {
      r.dreamId = d.id;
      r.goalRace = d.name;
    }
  }
  // Uscite di preparazione.
  const PREP: [string, string][] = [
    ["Naviglio Grande", "milano-marathon"],
    ["Martesana 22", "milano-marathon"],
    ["Idroscalo", "milano-marathon"],
    ["32 km", "milano-marathon"],
    ["Parco di Monza", "stramilano"],
  ];
  for (const run of runs) {
    const match = PREP.find(([t]) => run.title.includes(t));
    if (match) run.forRace = match[1];
  }

  // Sicurezza e fiducia: genere (privato), punto esatto, badge e chiudifila.
  const WOMEN = new Set(["u-giulia", "u-sara", "u-chiara", "u-elena", "u-anna"]);
  for (const r of runners) r.gender = WOMEN.has(r.id) ? "donna" : "uomo";
  const SAFETY: [string, Partial<Run>][] = [
    [
      "Naviglio Grande",
      { noDrop: true, sweeperId: "u-fede", meetingDetail: "Darsena, lato piazza XXIV Maggio, sotto la scritta della Darsena." },
    ],
    [
      "Parco Nord",
      { beginner: true, noDrop: true, sweeperId: "u-sara", meetingDetail: "Ingresso di via Clerici, vicino al bar del parco." },
    ],
    ["Parco Sempione", { womenOnly: true, meetingDetail: "Sotto l'Arco della Pace, lato piazza Sempione." }],
    ["Martesana 22", { meetingDetail: "Inizio ciclabile Martesana, angolo via Melchiorre Gioia." }],
  ];
  for (const run of runs) {
    const match = SAFETY.find(([t]) => run.title.includes(t));
    if (match) Object.assign(run, match[1]);
  }

  // Lista d'attesa: le ripetute al Monte Stella sono al completo.
  const stella = runs.find((r) => r.title.includes("Monte Stella"));
  if (stella) {
    stella.maxParticipants = stella.participants.length;
    stella.waitlist = ["u-elena"];
  }
  // Uscite fisse: si ripetono ogni settimana.
  for (const title of ["Biblioteca degli Alberi", "Easy 10 km a Parco Nord"]) {
    const weekly = runs.find((r) => r.title.includes(title));
    if (!weekly) continue;
    weekly.seriesId = weekly.id;
    for (const w of [1, 2, 3]) {
      const p = romeParts(new Date(weekly.startsAt));
      const { paceChoices: _c, ...copy } = weekly;
      runs.push({
        ...copy,
        id: `${weekly.id}-w${w + 1}`,
        startsAt: fromRome(p.year, p.month, p.day + 7 * w, p.hour, p.minute).toISOString(),
        participants: [weekly.organizerId],
        messages: [],
      });
    }
  }


  // Uscite già fatte nei giorni scorsi: applausi tra chi c'era e km per la sfida del mese.
  const cheers = (pairs: [string, string][]) => pairs.map(([from, to]) => ({ from, to }));
  const checkins = (present: string[], absent: string[] = []) => [
    ...present.map((runnerId) => ({ runnerId, present: true })),
    ...absent.map((runnerId) => ({ runnerId, present: false })),
  ];
  runs.push(
    run(-1, 19, 0, {
      title: "Easy serale all'Arco della Pace",
      type: "easy",
      meetingPoint: "arco-pace",
      distanceKm: 8,
      paceMin: 350,
      paceMax: 380,
      maxParticipants: 12,
      organizerId: "u-giulia",
      participants: ["u-giulia", "u-chiara", "u-sara", "u-paolo", "u-fede"],
      description: "Tre giri del parco con calma, poi stretching.",
      // Paolo non ha ancora confermato: nella demo vede "Eri all'uscita?".
      checkins: checkins(["u-giulia", "u-chiara", "u-sara", "u-fede"]),
      // Uscita serale: tre sono già a casa, Sara e Paolo non l'hanno ancora segnalato.
      homeSafe: ["u-giulia", "u-chiara", "u-fede"],
      reactions: [
        { emoji: "🔥", by: ["u-marco", "u-elena", "u-chiara"] },
        { emoji: "👏", by: ["u-luca", "u-anna"] },
        { emoji: "🥵", by: ["u-fede"] },
      ],
      cheers: cheers([
        ["u-giulia", "u-paolo"],
        ["u-chiara", "u-paolo"],
        ["u-sara", "u-giulia"],
        ["u-fede", "u-sara"],
      ]),
      messages: [["u-paolo", "Grazie a tutti per avermi aspettato al terzo giro!"]],
    }),
    run(-3, 8, 0, {
      title: "Lungo 21 km sull'alzaia",
      type: "lungo",
      meetingPoint: "darsena",
      distanceKm: 21,
      paceMin: 330,
      paceMax: 350,
      maxParticipants: 12,
      organizerId: "u-marco",
      participants: ["u-marco", "u-elena", "u-giulia", "u-davide"],
      checkins: checkins(["u-marco", "u-elena", "u-giulia", "u-davide"]),
      reactions: [
        { emoji: "💪", by: ["u-paolo", "u-sara", "u-luca", "u-chiara"] },
        { emoji: "🔥", by: ["u-fede"] },
        { emoji: "☕", by: ["u-marco", "u-elena"] },
      ],
      cheers: cheers([
        ["u-marco", "u-elena"],
        ["u-davide", "u-marco"],
      ]),
    }),
    run(-6, 18, 45, {
      title: "Ripetute al Monte Stella",
      type: "ripetute",
      meetingPoint: "monte-stella",
      distanceKm: 10,
      paceMin: 270,
      paceMax: 300,
      maxParticipants: 10,
      organizerId: "u-luca",
      participants: ["u-luca", "u-fede", "u-anna"],
      checkins: checkins(["u-luca", "u-fede"], ["u-anna"]),
    }),
  );

  // Qualche messaggio nei gruppi di zona.
  const g = (id: string, zoneId: string, authorId: string, hoursAgo: number, text: string) => ({
    id: `demo-g${id}`,
    zoneId,
    authorId,
    text,
    at: new Date(now.getTime() - hoursAgo * 3600_000).toISOString(),
  });
  const groupMessages = [
    g("1", "navigli", "u-marco", 26, "Ciao a tutti! Domenica lungo sull'alzaia, chi c'è?"),
    g("2", "navigli", "u-elena", 25, "Io ci sono, ritmo tranquillo però 🙂"),
    g("3", "navigli", "u-marco", 3, "Ricordo: ritrovo alle 7:50 in Darsena, lato piazza XXIV Maggio."),
    g("4", "isola", "u-giulia", 20, "Qualcuno corre la sera alla Biblioteca degli Alberi?"),
    g("5", "isola", "u-chiara", 18, "Io il martedì e il giovedì verso le 18:45!"),
    g("6", "sesto-san-giovanni", "u-anna", 30, "Sabato giro al Parco di Monza, partenza dalla Villa Reale."),
  ];

  // Percorsi del club di esempio, pubblicati da alcuni runner.
  const route = (id: string, name: string, authorId: string, meetingPoint: string, points: [number, number][], daysAgo: number, elevationGain?: number): ClubRoute => ({
    id: `demo-route-${id}`,
    name,
    authorId,
    meetingPoint,
    distanceKm: Math.round(routeLength(points) * 10) / 10,
    elevationGain,
    route: points,
    createdAt: new Date(now.getTime() - daysAgo * 86400_000).toISOString(),
  });
  const clubRoutes: ClubRoute[] = [
    route("sempione", "Giro lungo del Sempione", "u-giulia", "arco-pace", demoLoop(45.4727, 9.1765, 5.6, 1.4, 0.1, 2), 20, 12),
    route(
      "alzaia",
      "Alzaia Naviglio Grande fino a Corsico",
      "u-marco",
      "darsena",
      demoOutAndBack([
        [45.4535, 9.1785],
        [45.4512, 9.1676],
        [45.4468, 9.1532],
        [45.4421, 9.1390],
        [45.4365, 9.1235],
        [45.4335, 9.1120],
      ]),
      12,
      8,
    ),
    route("stella", "Monte Stella con salita", "u-luca", "monte-stella", demoLoop(45.488, 9.139, 4.4, 1.1, 0.14, 4), 8, 64),
    route("idroscalo", "Anello dell'Idroscalo", "u-davide", "idroscalo", demoLoop(45.4615, 9.2835, 6.2, 2.6, 0.04, 1), 4, 5),
  ];
  const sempione = runs.find((r) => r.title.startsWith("Uscita facile Parco Sempione"));
  if (sempione) sempione.routeId = "demo-route-sempione";

  // "Garantisco io" dopo aver corso insieme: Giulia, Marco e Luca sono verificati, Sara ha una conferma su due.
  const serale = runs.find((r) => r.title === "Easy serale all'Arco della Pace")!.id;
  const vouches = [
    { from: "u-chiara", to: "u-giulia", runId: serale },
    { from: "u-sara", to: "u-giulia", runId: serale },
    { from: "u-giulia", to: "u-sara", runId: serale },
    { from: "u-elena", to: "u-marco", runId: serale },
    { from: "u-luca", to: "u-marco", runId: serale },
    { from: "u-marco", to: "u-luca", runId: serale },
    { from: "u-fede", to: "u-luca", runId: serale },
  ];

  const ev = (id: string, e: Omit<ClubEvent, "id" | "createdAt">): ClubEvent => ({ id: `demo-ev-${id}`, ...e, createdAt });
  const events: ClubEvent[] = [
    ev("test5", {
      kind: "speciale",
      title: "Test 5 km in pista",
      startsAt: romeDayAt(now, 3, 19, 0).toISOString(),
      place: "Arena Civica, Parco Sempione",
      description: "5 km a tutta, con cronometro e lepri. Poi defaticamento insieme.",
      organizerId: "u-luca",
      goers: ["u-luca", "u-giulia", "u-fede", "u-elena"],
    }),
    ev("aperitivo", {
      kind: "social",
      title: "Aperitivo di Natale",
      startsAt: romeDayAt(now, 15, 19, 30).toISOString(),
      place: "Darsena, lato Viale Gorizia",
      description: "Corsetta facile di 5 km e poi brindisi. Porta un amico.",
      organizerId: "u-marco",
      goers: ["u-marco", "u-sara", "u-chiara", "u-davide", "u-anna", "u-paolo"],
    }),
    ev("stramilano", {
      kind: "gara",
      title: "Ritrovo Stramilano",
      startsAt: fromRome(2027, 3, 21, 8, 15).toISOString(),
      place: "Piazza Castello, davanti alla fontana",
      description: "Foto di gruppo prima della partenza, poi ognuno nella sua griglia.",
      organizerId: "u-giulia",
      raceId: "stramilano",
      goers: ["u-giulia", "u-chiara", "u-paolo"],
    }),
  ];
  const raceGoers: RaceGoer[] = [
    { raceId: "stramilano", runnerId: "u-giulia", distanceKm: 21.1, targetSec: 6300 },
    { raceId: "stramilano", runnerId: "u-chiara", distanceKm: 21.1, targetSec: 6900 },
    { raceId: "stramilano", runnerId: "u-paolo", distanceKm: 10 },
    { raceId: "stramilano", runnerId: "u-anna", distanceKm: 5 },
    { raceId: "milano-marathon", runnerId: "u-giulia", distanceKm: 42.2, targetSec: 12600 },
    { raceId: "milano-marathon", runnerId: "u-marco", distanceKm: 42.2, targetSec: 11700 },
    { raceId: "milano-marathon", runnerId: "u-davide", distanceKm: 42.2 },
    { raceId: "run-for-life", runnerId: "u-elena", distanceKm: 10, targetSec: 2700 },
  ];

  return { runners, runs, groupMessages, clubRoutes, vouches, events, raceGoers };
}
