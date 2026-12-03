import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildSeed } from "../lib/seed";
import { romeDayAt } from "../lib/time";
import type { Run } from "../lib/types";
import { FileStore } from "../lib/store/file";
import { PostgresStore } from "../lib/store/postgres";
import type { Store } from "../lib/store/types";
import type { RunInput, RunnerInput } from "../lib/validate";

const runner = (name: string): RunnerInput => ({
  name,
  easyPace: 340,
  marathonPace: 300,
  neighborhood: "navigli",
});

const runInput = (over: Partial<RunInput> = {}): RunInput => ({
  title: "Lungo di prova",
  type: "lungo",
  startsAt: new Date(Date.now() + 3 * 86400_000).toISOString(),
  meetingPoint: "darsena",
  distanceKm: 20,
  paceMin: 320,
  paceMax: 340,
  maxParticipants: 3,
  ...over,
});

/** Le stesse regole devono valere per ogni archivio. */
function contract(name: string, make: () => Promise<Store>, teardown: () => Promise<void>) {
  describe(`archivio: ${name}`, () => {
    let store: Store;
    beforeAll(async () => {
      store = await make();
      await store.seed(buildSeed());
    });
    afterAll(teardown);

    it("restituisce i dati dimostrativi", async () => {
      const db = await store.getState();
      expect(db.runners.length).toBeGreaterThanOrEqual(10);
      const demo = db.runs.filter((r) => r.id.startsWith("demo-"));
      expect(demo).toHaveLength(22);
      const naviglio = demo.find((r) => r.meetingPoint === "darsena" && new Date(r.startsAt) > new Date())!;
      expect(naviglio.participants[0]).toBe(naviglio.organizerId);
      expect(naviglio.messages).toHaveLength(2);
    });

    it("c'ero / non c'ero: solo gli iscritti, dopo la partenza", async () => {
      const db = await store.getState();
      const past = db.runs.find((r) => r.title === "Easy serale all'Arco della Pace")!;
      const reps = db.runs.find((r) => r.title === "Ripetute al Monte Stella")!;
      const future = db.runs.find((r) => r.id.startsWith("demo-") && new Date(r.startsAt) > new Date())!;
      expect(past.checkins?.some((c) => c.runnerId === "u-paolo")).toBe(false);
      expect(reps.checkins).toContainEqual({ runnerId: "u-anna", present: false });

      const yes = await store.setCheckin(past.id, "u-paolo", true);
      expect(yes.ok && yes.value.checkins).toContainEqual({ runnerId: "u-paolo", present: true });
      const no = await store.setCheckin(past.id, "u-paolo", false);
      expect(no.ok && no.value.checkins?.filter((c) => c.runnerId === "u-paolo")).toEqual([{ runnerId: "u-paolo", present: false }]);
      expect(await store.setCheckin(past.id, "u-luca", true)).toMatchObject({ ok: false, status: 403 });
      expect(await store.setCheckin(future.id, future.participants[0], true)).toMatchObject({ ok: false, status: 400 });
      expect(await store.setCheckin("nessuna", "u-paolo", true)).toMatchObject({ ok: false, status: 404 });

      const month = await store.runsBetween(new Date(Date.now() - 30 * 86400_000), new Date());
      expect(month.find((r) => r.id === past.id)?.checkins).toContainEqual({ runnerId: "u-paolo", present: false });
    });

    it("corse registrate: collegate all'uscita, senza doppioni, private", async () => {
      const db = await store.getState();
      const past = db.runs.find((r) => r.title === "Easy serale all'Arco della Pace")!;
      const route: [number, number][] = [
        [45.47, 9.17],
        [45.471, 9.171],
      ];
      const base = { source: "gpx" as const, distanceKm: 8.12, durationSec: 2900, elevationGain: 12, route };
      const at = new Date(new Date(past.startsAt).getTime() + 4 * 60_000).toISOString();
      const linked = await store.addActivity("u-paolo", { ...base, startedAt: at });
      if (!linked.ok) throw new Error(linked.error);
      expect(linked.value).toMatchObject({ runId: past.id, distanceKm: 8.12, durationSec: 2900, route });
      // Caricarla ha confermato il "c'ero".
      const after = (await store.getRun(past.id))!;
      expect(after.checkins).toContainEqual({ runnerId: "u-paolo", present: true });

      const again = await store.addActivity("u-paolo", { ...base, startedAt: new Date(new Date(at).getTime() + 20_000).toISOString() });
      expect(again).toMatchObject({ ok: false, status: 409 });

      const solo = await store.addActivity("u-paolo", { ...base, source: "fit", startedAt: new Date(Date.now() - 20 * 86400_000).toISOString() });
      expect(solo.ok && solo.value.runId).toBeUndefined();
      // Chi non era iscritto non viene collegato all'uscita.
      const luca = await store.addActivity("u-luca", { ...base, startedAt: at });
      expect(luca.ok && luca.value.runId).toBeUndefined();

      const mine = await store.listActivities("u-paolo");
      expect(mine.map((a) => a.source)).toEqual(["gpx", "fit"]);
      expect(await store.deleteActivity("u-sara", mine[0].id)).toMatchObject({ ok: false, status: 404 });
      expect((await store.deleteActivity("u-paolo", mine[1].id)).ok).toBe(true);
      expect(await store.listActivities("u-paolo")).toHaveLength(1);
    });

    it("promemoria dopo la corsa: una volta sola per uscita", async () => {
      const from = new Date(Date.now() - 48 * 3600_000);
      const to = new Date(Date.now() - 3 * 3600_000);
      const first = await store.takeFollowups(from, to);
      expect(first.map((r) => r.title)).toContain("Easy serale all'Arco della Pace");
      expect(first.find((r) => r.title === "Easy serale all'Arco della Pace")!.checkins?.length).toBeGreaterThan(0);
      expect(await store.takeFollowups(from, to)).toHaveLength(0);
    });

    it("uscite passate di un runner e inviti", async () => {
      const past = await store.pastRunsOf("u-giulia");
      expect(past.map((r) => r.title)).toEqual(["Lungo 21 km sull'alzaia", "Easy serale all'Arco della Pace"]);
      expect(past.every((r) => new Date(r.startsAt) <= new Date())).toBe(true);

      const friend = await store.saveRunner(undefined, runner("Amica di Paolo"));
      await store.setInvitedBy(friend.id, "u-paolo");
      await store.setInvitedBy(friend.id, "u-sara"); // il primo invito resta
      await store.setInvitedBy("u-paolo", "u-paolo"); // mai sé stessi
      await store.setInvitedBy("u-luca", "nessuno"); // chi invita deve esistere
      expect(await store.invitedCount("u-paolo")).toBe(1);
      expect(await store.invitedCount("u-sara")).toBe(0);
      expect(await store.invitedCount("nessuno")).toBe(0);
    });

    it("reazioni come su Slack: chiunque, più reazioni diverse, una volta ciascuna", async () => {
      const db = await store.getState();
      const past = db.runs.find((r) => r.title === "Easy serale all'Arco della Pace")!;
      expect(past.reactions).toEqual([
        { emoji: "🔥", by: ["u-marco", "u-elena", "u-chiara"] },
        { emoji: "👏", by: ["u-luca", "u-anna"] },
        { emoji: "🥵", by: ["u-fede"] },
      ]);
      // Davide non c'era ma può reagire; due reazioni diverse, la stessa due volte conta una.
      await store.setReaction(past.id, "u-davide", "🔥", true);
      await store.setReaction(past.id, "u-davide", "🔥", true);
      const r = await store.setReaction(past.id, "u-davide", "❤️", true);
      if (!r.ok) throw new Error(r.error);
      expect(r.value.reactions?.find((x) => x.emoji === "🔥")?.by).toEqual(["u-marco", "u-elena", "u-chiara", "u-davide"]);
      expect(r.value.reactions?.map((x) => x.emoji)).toEqual(["🔥", "👏", "❤️", "🥵"]);
      const off = await store.setReaction(past.id, "u-davide", "❤️", false);
      expect(off.ok && off.value.reactions?.some((x) => x.emoji === "❤️")).toBe(false);
      expect(await store.setReaction("nessuna", "u-davide", "🔥", true)).toMatchObject({ ok: false, status: 404 });
      expect(await store.setReaction(past.id, "nessuno", "🔥", true)).toMatchObject({ ok: false, status: 400 });
      // Chi l'organizzatrice ha bloccato non può reagire.
      await store.setBlock(past.organizerId, "u-luca", true);
      expect(await store.setReaction(past.id, "u-luca", "😂", true)).toMatchObject({ ok: false, status: 403 });
      await store.setBlock(past.organizerId, "u-luca", false);
    });

    it("reazioni ai messaggi: solo chi può scrivere in quella chat", async () => {
      const db = await store.getState();
      const run = db.runs.find((r) => r.id.startsWith("demo-") && r.messages.length > 0 && new Date(r.startsAt) > new Date())!;
      const msg = run.messages[0];
      const inside = run.participants.find((p) => p !== msg.authorId)!;
      const outside = db.runners.find((r) => !run.participants.includes(r.id))!.id;
      expect((await store.setMessageReaction(msg.id, inside, "😂", true)).ok).toBe(true);
      expect((await store.setMessageReaction(msg.id, inside, "😂", true)).ok).toBe(true);
      expect((await store.setMessageReaction(msg.id, msg.authorId, "❤️", true)).ok).toBe(true);
      expect(await store.setMessageReaction(msg.id, outside, "🔥", true)).toMatchObject({ ok: false, status: 403 });
      expect(await store.setMessageReaction("nessuno", inside, "🔥", true)).toMatchObject({ ok: false, status: 404 });
      const after = (await store.getRun(run.id))!.messages.find((m) => m.id === msg.id)!;
      expect(after.reactions).toEqual([
        { emoji: "❤️", by: [msg.authorId] },
        { emoji: "😂", by: [inside] },
      ]);
      await store.setMessageReaction(msg.id, inside, "😂", false);
      expect((await store.getRun(run.id))!.messages.find((m) => m.id === msg.id)!.reactions).toEqual([{ emoji: "❤️", by: [msg.authorId] }]);

      // Gruppi: solo i membri.
      const g = await store.getGroup("navigli", "u-marco");
      const gm = g.messages[0];
      expect((await store.setMessageReaction(gm.id, "u-marco", "🔥", true)).ok).toBe(true);
      expect(await store.setMessageReaction(gm.id, "u-anna", "🔥", true)).toMatchObject({ ok: false, status: 403 });
      expect((await store.getGroup("navigli", "u-marco")).messages[0].reactions).toEqual([{ emoji: "🔥", by: ["u-marco"] }]);
    });

    it("applausi tra chi c'era, solo dopo la partenza", async () => {
      const db = await store.getState();
      const past = db.runs.find((r) => r.title === "Easy serale all'Arco della Pace")!;
      const future = db.runs.find((r) => r.id.startsWith("demo-") && new Date(r.startsAt) > new Date())!;
      expect(past.cheers).toHaveLength(4);
      expect(db.runners.find((r) => r.id === "u-paolo")!.cheersReceived).toBe(2);

      const on = await store.setCheer(past.id, "u-paolo", "u-sara", true);
      expect(on.ok && on.value.cheers?.some((c) => c.from === "u-paolo" && c.to === "u-sara")).toBe(true);
      // Due volte lo stesso applauso contano una.
      const again = await store.setCheer(past.id, "u-paolo", "u-sara", true);
      expect(again.ok && again.value.cheers?.filter((c) => c.from === "u-paolo" && c.to === "u-sara")).toHaveLength(1);
      const off = await store.setCheer(past.id, "u-paolo", "u-sara", false);
      expect(off.ok && off.value.cheers?.some((c) => c.from === "u-paolo" && c.to === "u-sara")).toBe(false);

      expect(await store.setCheer(past.id, "u-paolo", "u-paolo", true)).toMatchObject({ ok: false, status: 400 });
      expect(await store.setCheer(past.id, "u-luca", "u-sara", true)).toMatchObject({ ok: false, status: 403 });
      expect(await store.setCheer(past.id, "u-sara", "u-luca", true)).toMatchObject({ ok: false, status: 403 });
      expect(await store.setCheer(future.id, future.participants[0], future.participants[0], true)).toMatchObject({ ok: false });
      if (future.participants.length > 1)
        expect(await store.setCheer(future.id, future.participants[0], future.participants[1], true)).toMatchObject({ ok: false, status: 400 });
    });

    it("foto dell'uscita: solo chi c'era, al massimo 6 a testa", async () => {
      const db = await store.getState();
      const past = db.runs.find((r) => r.title === "Ripetute al Monte Stella")!;
      const img = "data:image/jpeg;base64,/9j/AAAA";
      const added = await store.addRunPhoto(past.id, "u-fede", img);
      if (!added.ok) throw new Error(added.error);
      const photo = added.value.photos![0];
      expect(photo.authorId).toBe("u-fede");
      expect(await store.getRunPhoto(photo.id)).toEqual({ runId: past.id, data: img });
      expect(await store.addRunPhoto(past.id, "u-giulia", img)).toMatchObject({ ok: false, status: 403 });
      for (let i = 1; i < 6; i++) expect((await store.addRunPhoto(past.id, "u-fede", img)).ok).toBe(true);
      expect(await store.addRunPhoto(past.id, "u-fede", img)).toMatchObject({ ok: false, status: 400 });
      // Un altro partecipante non può toglierla, chi organizza sì.
      expect(await store.deleteRunPhoto(past.id, photo.id, "u-anna")).toMatchObject({ ok: false, status: 403 });
      expect((await store.deleteRunPhoto(past.id, photo.id, "u-luca")).ok).toBe(true);
      expect(await store.getRunPhoto(photo.id)).toBeNull();
      expect((await store.getRun(past.id))!.photos).toHaveLength(5);
    });

    it("le uscite del mese per la sfida sono solo quelle partite", async () => {
      const now = new Date();
      const runs = await store.runsBetween(new Date(now.getTime() - 30 * 86400_000), new Date(now.getTime() + 30 * 86400_000));
      expect(runs.length).toBeGreaterThanOrEqual(3);
      for (const r of runs) expect(new Date(r.startsAt) <= now).toBe(true);
      expect(runs.find((r) => r.title === "Lungo 21 km sull'alzaia")!.participants).toHaveLength(4);
    });

    it("crea e aggiorna un profilo", async () => {
      const r = await store.saveRunner(undefined, { ...runner("Test"), goalRace: "Milano 2027" });
      expect(r.id).toMatch(/^u-/);
      const upd = await store.saveRunner(r.id, { ...runner("Test 2"), bio: "ciao" });
      expect(upd).toMatchObject({ id: r.id, name: "Test 2", bio: "ciao" });
      expect(upd.goalRace).toBeUndefined();
    });

    it("gestisce il ciclo di vita di un'uscita", async () => {
      const org = await store.saveRunner(undefined, runner("Organizzatore"));
      const a = await store.saveRunner(undefined, runner("A"));
      const b = await store.saveRunner(undefined, runner("B"));
      const c = await store.saveRunner(undefined, runner("C"));

      expect((await store.createRun("nessuno", runInput())).ok).toBe(false);
      const created = await store.createRun(org.id, runInput());
      if (!created.ok) throw new Error(created.error);
      const run = created.value;
      expect(run.participants).toEqual([org.id]);
      expect(run.description).toBeUndefined();

      const j1 = await store.setParticipation(run.id, a.id, "join");
      expect(j1.ok && j1.value.participants).toEqual([org.id, a.id]);
      // Iscriversi due volte non duplica.
      const j1b = await store.setParticipation(run.id, a.id, "join");
      expect(j1b.ok && j1b.value.participants).toHaveLength(2);
      expect((await store.setParticipation(run.id, b.id, "join")).ok).toBe(true);
      const full = await store.setParticipation(run.id, c.id, "join");
      expect(full).toMatchObject({ ok: false, status: 409 });

      expect(await store.setParticipation(run.id, org.id, "leave")).toMatchObject({ ok: false, status: 400 });
      const left = await store.setParticipation(run.id, b.id, "leave");
      expect(left.ok && left.value.participants).toEqual([org.id, a.id]);

      expect(await store.addMessage(run.id, c.id, "ciao")).toMatchObject({ ok: false, status: 403 });
      const msg = await store.addMessage(run.id, a.id, "Ci sono!");
      expect(msg.ok && msg.value.messages.map((m) => m.text)).toEqual(["Ci sono!"]);

      expect(await store.deleteRun(run.id, a.id)).toMatchObject({ ok: false, status: 403 });
      expect((await store.deleteRun(run.id, org.id)).ok).toBe(true);
      expect(await store.setParticipation(run.id, a.id, "join")).toMatchObject({ ok: false, status: 404 });
      expect((await store.getState()).runs.some((r) => r.id === run.id)).toBe(false);
    });

    it("rifiuta iscrizioni a uscite già partite", async () => {
      const org = await store.saveRunner(undefined, runner("Org passato"));
      const a = await store.saveRunner(undefined, runner("Ritardatario"));
      const created = await store.createRun(org.id, runInput({ startsAt: new Date(Date.now() + 200).toISOString() }));
      if (!created.ok) throw new Error(created.error);
      await new Promise((r) => setTimeout(r, 300));
      expect(await store.setParticipation(created.value.id, a.id, "join")).toMatchObject({ ok: false, status: 400 });
    });

    it("link di accesso: monouso, con scadenza e limite di frequenza", async () => {
      const future = new Date(Date.now() + 60_000);
      expect(await store.createLoginToken("a@test.it", "h1", future, 60_000)).toBe(true);
      // Secondo link entro un minuto: rifiutato. Un'altra email invece passa.
      expect(await store.createLoginToken("a@test.it", "h2", future, 60_000)).toBe(false);
      expect(await store.createLoginToken("b@test.it", "h3", future, 60_000)).toBe(true);
      expect(await store.consumeLoginToken("h1")).toBe("a@test.it");
      expect(await store.consumeLoginToken("h1")).toBeNull();
      expect(await store.consumeLoginToken("inesistente")).toBeNull();
      // Link scaduto.
      expect(await store.createLoginToken("c@test.it", "h4", new Date(Date.now() - 1000), 0)).toBe(true);
      expect(await store.consumeLoginToken("h4")).toBeNull();
    });

    it("account e sessioni", async () => {
      const a1 = await store.getOrCreateAccount("runner@test.it");
      const a2 = await store.getOrCreateAccount("runner@test.it");
      expect(a2.id).toBe(a1.id);
      expect(a1.runnerId).toBeUndefined();

      const exp = new Date(Date.now() + 3600_000);
      await store.createSession("s1", { accountId: a1.id }, exp);
      expect(await store.getSession("s1")).toMatchObject({ account: { email: "runner@test.it" }, runnerId: null });

      // Il profilo creato viene collegato all'account.
      const r = await store.saveRunner(undefined, runner("Con account"), a1.id);
      expect((await store.getSession("s1"))?.runnerId).toBe(r.id);
      expect(await store.isDemoRunner(r.id)).toBe(false);
      expect(await store.isDemoRunner("u-giulia")).toBe(true);
      expect(await store.isDemoRunner("inesistente")).toBe(false);

      // Sessione dimostrativa: runner senza account.
      await store.createSession("s2", { runnerId: "u-giulia" }, exp);
      expect(await store.getSession("s2")).toEqual({ account: null, runnerId: "u-giulia" });

      await store.createSession("s3", { accountId: a1.id }, new Date(Date.now() - 1000));
      expect(await store.getSession("s3")).toBeNull();
      await store.deleteSession("s1");
      expect(await store.getSession("s1")).toBeNull();
    });

    it("eliminare l'account cancella profilo, uscite, iscrizioni, messaggi e sessioni", async () => {
      const acc = await store.getOrCreateAccount("addio@test.it");
      const me = await store.saveRunner(undefined, runner("Da eliminare"), acc.id);
      const other = await store.saveRunner(undefined, runner("Altro"));
      await store.createSession("s-del", { accountId: acc.id }, new Date(Date.now() + 3600_000));

      const mine = await store.createRun(me.id, runInput({ title: "Organizzata da me" }));
      const theirs = await store.createRun(other.id, runInput({ title: "Di un altro", maxParticipants: 10 }));
      if (!mine.ok || !theirs.ok) throw new Error("setup");
      await store.setParticipation(theirs.value.id, me.id, "join");
      await store.addMessage(theirs.value.id, me.id, "Messaggio da cancellare");
      await store.addMessage(theirs.value.id, other.id, "Messaggio che resta");

      await store.deleteAccount(acc.id);

      const db = await store.getState();
      expect(db.runners.some((r) => r.id === me.id)).toBe(false);
      expect(db.runs.some((r) => r.id === mine.value.id)).toBe(false);
      const t = db.runs.find((r) => r.id === theirs.value.id)!;
      expect(t.participants).toEqual([other.id]);
      expect(t.messages.map((m) => m.text)).toEqual(["Messaggio che resta"]);
      expect(await store.getSession("s-del")).toBeNull();
      // Ci si può registrare di nuovo da zero con la stessa email.
      const again = await store.getOrCreateAccount("addio@test.it");
      expect(again.id).not.toBe(acc.id);
      expect(again.runnerId).toBeUndefined();
    });

    it("gruppi di zona: iscrizione automatica, entrare, uscire, chat solo per i membri", async () => {
      const r = await store.saveRunner(undefined, { ...runner("Zona"), neighborhood: "isola" });
      let g = await store.getGroup("isola", r.id);
      expect(g.isMember).toBe(true);
      expect(g.messages.map((m) => m.id)).toContain("demo-g4");

      // Chi non è membro vede il numero di membri ma non i messaggi.
      const out = await store.getGroup("navigli", r.id);
      expect(out.isMember).toBe(false);
      expect(out.members).toBeGreaterThan(0);
      expect(out.messages).toEqual([]);
      expect(await store.addGroupMessage("navigli", r.id, "ciao")).toMatchObject({ ok: false, status: 403 });

      expect((await store.setGroupMembership("navigli", r.id, "join")).ok).toBe(true);
      const sent = await store.addGroupMessage("navigli", r.id, "Ci sono anch'io");
      expect(sent.ok).toBe(true);
      g = await store.getGroup("navigli", r.id);
      expect(g.messages.at(-1)?.text).toBe("Ci sono anch'io");

      const list = await store.listGroups(r.id);
      const nav = list.find((x) => x.zoneId === "navigli")!;
      expect(nav).toMatchObject({ isMember: true, lastMessage: { text: "Ci sono anch'io" } });

      await store.setGroupMembership("navigli", r.id, "leave");
      expect((await store.getGroup("navigli", r.id)).isMember).toBe(false);

      // Cambiando zona nel profilo si entra nel nuovo gruppo.
      await store.saveRunner(r.id, { ...runner("Zona"), neighborhood: "monza" });
      expect((await store.getGroup("monza", r.id)).isMember).toBe(true);
    });

    it("segnalazioni: nascoste a chi segnala, a tutti dopo 3 segnalazioni", async () => {
      const author = await store.saveRunner(undefined, { ...runner("Autore"), neighborhood: "bicocca" });
      const readers = await Promise.all([1, 2, 3, 4].map((i) => store.saveRunner(undefined, { ...runner(`L${i}`), neighborhood: "bicocca" })));
      const sent = await store.addGroupMessage("bicocca", author.id, "messaggio sgradito");
      if (!sent.ok) throw new Error(sent.error);
      const id = sent.value.id;

      expect(await store.reportMessage(id, author.id, "Altro")).toMatchObject({ ok: false, status: 400 });
      expect(await store.reportMessage("inesistente", readers[0].id, "Altro")).toMatchObject({ ok: false, status: 404 });
      expect((await store.reportMessage(id, readers[0].id, "Spam o pubblicità")).ok).toBe(true);
      expect((await store.reportMessage(id, readers[0].id, "Spam o pubblicità")).ok).toBe(true); // doppia: ignorata
      expect((await store.getGroup("bicocca", readers[0].id)).messages.some((m) => m.id === id)).toBe(false);
      expect((await store.getGroup("bicocca", readers[3].id)).messages.some((m) => m.id === id)).toBe(true);
      expect((await store.getModeration(readers[0].id)).reported).toContain(id);

      await store.reportMessage(id, readers[1].id, "Altro");
      await store.reportMessage(id, readers[2].id, "Altro");
      expect((await store.getGroup("bicocca", readers[3].id)).messages.some((m) => m.id === id)).toBe(false);
      expect((await store.getGroup("bicocca", author.id)).messages.some((m) => m.id === id)).toBe(false);
    });

    it("segnalazioni anche nelle chat delle uscite", async () => {
      const org = await store.saveRunner(undefined, runner("Org chat"));
      const others = await Promise.all([1, 2, 3].map((i) => store.saveRunner(undefined, runner(`C${i}`))));
      const created = await store.createRun(org.id, runInput({ maxParticipants: 10 }));
      if (!created.ok) throw new Error(created.error);
      const run = created.value;
      const sent = await store.addMessage(run.id, org.id, "da nascondere");
      if (!sent.ok) throw new Error(sent.error);
      const msgId = sent.value.messages.at(-1)!.id;
      for (const o of others) expect((await store.reportMessage(msgId, o.id, "Altro")).ok).toBe(true);
      const state = await store.getState();
      expect(state.runs.find((r) => r.id === run.id)!.messages.some((m) => m.id === msgId)).toBe(false);
    });

    it("blocco: i messaggi dell'utente bloccato spariscono solo per chi blocca", async () => {
      const a = await store.saveRunner(undefined, { ...runner("A blocco"), neighborhood: "lambrate" });
      const b = await store.saveRunner(undefined, { ...runner("B blocco"), neighborhood: "lambrate" });
      const c = await store.saveRunner(undefined, { ...runner("C blocco"), neighborhood: "lambrate" });
      await store.addGroupMessage("lambrate", b.id, "messaggio di B");
      expect(await store.setBlock(a.id, a.id, true)).toMatchObject({ ok: false, status: 400 });
      expect(await store.setBlock(a.id, "nessuno", true)).toMatchObject({ ok: false, status: 404 });
      expect((await store.setBlock(a.id, b.id, true)).ok).toBe(true);
      expect((await store.getModeration(a.id)).blocked).toEqual([b.id]);
      expect((await store.getGroup("lambrate", a.id)).messages.some((m) => m.authorId === b.id)).toBe(false);
      expect((await store.getGroup("lambrate", c.id)).messages.some((m) => m.authorId === b.id)).toBe(true);
      await store.setBlock(a.id, b.id, false);
      expect((await store.getGroup("lambrate", a.id)).messages.some((m) => m.authorId === b.id)).toBe(true);
    });

    it("sogno e uscite di preparazione vengono salvati", async () => {
      const r = await store.saveRunner(undefined, { ...runner("Sogno"), dreamId: "milano-marathon", goalRace: "Milano Marathon" });
      expect(await store.getRunner(r.id)).toMatchObject({ dreamId: "milano-marathon", goalRace: "Milano Marathon" });
      await store.saveRunner(r.id, { ...runner("Sogno"), goalRace: "Berlino" });
      const after = await store.getRunner(r.id);
      expect(after?.dreamId).toBeUndefined();
      expect(after?.goalRace).toBe("Berlino");
      const created = await store.createRun(r.id, runInput({ forRace: "milano-marathon" }));
      if (!created.ok) throw new Error(created.error);
      const inState = (await store.getState()).runs.find((x) => x.id === created.value.id)!;
      expect(inState.forRace).toBe("milano-marathon");
      const plain = await store.createRun(r.id, runInput());
      if (!plain.ok) throw new Error(plain.error);
      expect((await store.getState()).runs.find((x) => x.id === plain.value.id)!.forRace).toBeUndefined();
    });

    it("solo donne: crea e si iscrive solo chi ha indicato donna", async () => {
      const lei = await store.saveRunner(undefined, { ...runner("Lei"), gender: "donna" });
      const lui = await store.saveRunner(undefined, { ...runner("Lui"), gender: "uomo" });
      const anon = await store.saveRunner(undefined, runner("Anonima"));
      expect(await store.getRunner(lei.id)).toMatchObject({ gender: "donna" });
      expect((await store.createRun(lui.id, runInput({ womenOnly: true }))).ok).toBe(false);
      const created = await store.createRun(lei.id, runInput({ womenOnly: true, meetingDetail: "Sotto l'arco" }));
      if (!created.ok) throw new Error(created.error);
      expect(created.value).toMatchObject({ womenOnly: true, meetingDetail: "Sotto l'arco" });
      const no = await store.setParticipation(created.value.id, lui.id, "join");
      expect(no.ok ? 0 : no.status).toBe(403);
      expect((await store.setParticipation(created.value.id, anon.id, "join")).ok).toBe(false);
      const amica = await store.saveRunner(undefined, { ...runner("Amica"), gender: "donna" });
      expect((await store.setParticipation(created.value.id, amica.id, "join")).ok).toBe(true);
      // Le uscite normali non hanno i badge.
      const plain = await store.createRun(lui.id, runInput());
      if (!plain.ok) throw new Error(plain.error);
      expect(plain.value.womenOnly).toBeUndefined();
      expect(plain.value.noDrop).toBeUndefined();
    });

    it("chi è bloccato dall'organizzatore non può iscriversi", async () => {
      const org = await store.saveRunner(undefined, runner("Organizza"));
      const molesto = await store.saveRunner(undefined, runner("Molesto"));
      const created = await store.createRun(org.id, runInput());
      if (!created.ok) throw new Error(created.error);
      await store.setBlock(org.id, molesto.id, true);
      const res = await store.setParticipation(created.value.id, molesto.id, "join");
      expect(res.ok ? 0 : res.status).toBe(403);
      await store.setBlock(org.id, molesto.id, false);
      expect((await store.setParticipation(created.value.id, molesto.id, "join")).ok).toBe(true);
    });

    it("nessuno resta indietro: un solo chiudifila, tra gli iscritti", async () => {
      const org = await store.saveRunner(undefined, runner("Guida"));
      const a = await store.saveRunner(undefined, runner("Chiudifila"));
      const b = await store.saveRunner(undefined, runner("Altro"));
      const normal = await store.createRun(org.id, runInput());
      if (!normal.ok) throw new Error(normal.error);
      expect((await store.setSweeper(normal.value.id, org.id, true)).ok).toBe(false);
      const created = await store.createRun(org.id, runInput({ beginner: true, noDrop: true }));
      if (!created.ok) throw new Error(created.error);
      const id = created.value.id;
      expect(created.value).toMatchObject({ beginner: true, noDrop: true });
      expect((await store.setSweeper(id, a.id, true)).ok).toBe(false); // non iscritto
      await store.setParticipation(id, a.id, "join");
      await store.setParticipation(id, b.id, "join");
      const took = await store.setSweeper(id, a.id, true);
      expect(took.ok && took.value.sweeperId).toBe(a.id);
      const taken = await store.setSweeper(id, b.id, true);
      expect(taken.ok ? 0 : taken.status).toBe(409);
      // Chi esce dall'uscita lascia anche il ruolo.
      await store.setParticipation(id, a.id, "leave");
      expect((await store.getState()).runs.find((r) => r.id === id)!.sweeperId).toBeUndefined();
      const bTook = await store.setSweeper(id, b.id, true);
      expect(bTook.ok && bTook.value.sweeperId).toBe(b.id);
      const released = await store.setSweeper(id, b.id, false);
      expect(released.ok && released.value.sweeperId).toBeUndefined();
    });

    it("segnalare utenti e uscite", async () => {
      const me = await store.saveRunner(undefined, runner("Segnala"));
      const other = await store.saveRunner(undefined, runner("Segnalato"));
      const created = await store.createRun(other.id, runInput());
      if (!created.ok) throw new Error(created.error);
      expect((await store.reportContent("runner", other.id, me.id, "Altro")).ok).toBe(true);
      expect((await store.reportContent("runner", other.id, me.id, "Altro")).ok).toBe(true); // una volta sola, senza errori
      expect((await store.reportContent("run", created.value.id, me.id, "Spam o pubblicità")).ok).toBe(true);
      expect((await store.reportContent("runner", me.id, me.id, "Altro")).ok).toBe(false);
      expect((await store.reportContent("run", created.value.id, other.id, "Altro")).ok).toBe(false);
      expect((await store.reportContent("runner", "nessuno", me.id, "Altro")).ok).toBe(false);
      expect((await store.reportContent("run", "nessuna", me.id, "Altro")).ok).toBe(false);
    });

    it("lista d'attesa: solo se al completo, e chi si libera fa entrare il primo", async () => {
      const org = await store.saveRunner(undefined, runner("Org attesa"));
      const a = await store.saveRunner(undefined, runner("Dentro"));
      const w1 = await store.saveRunner(undefined, runner("Attesa 1"));
      const w2 = await store.saveRunner(undefined, runner("Attesa 2"));
      const created = await store.createRun(org.id, runInput({ maxParticipants: 2 }));
      if (!created.ok) throw new Error(created.error);
      const id = created.value.id;
      expect(await store.setParticipation(id, w1.id, "wait")).toMatchObject({ ok: false, status: 400 });
      await store.setParticipation(id, a.id, "join");
      expect(await store.setParticipation(id, w1.id, "join")).toMatchObject({ ok: false, status: 409 });
      await store.setParticipation(id, w1.id, "wait");
      const both = await store.setParticipation(id, w2.id, "wait");
      expect(both.ok && both.value.waitlist).toEqual([w1.id, w2.id]);
      // Due volte in lista: nessun doppione.
      const again = await store.setParticipation(id, w2.id, "wait");
      expect(again.ok && again.value.waitlist).toEqual([w1.id, w2.id]);
      // Chi è in attesa può uscire dalla lista: nessuno entra al suo posto.
      const out = await store.setParticipation(id, w2.id, "leave");
      expect(out.ok && out.value.waitlist).toEqual([w1.id]);
      expect(out.ok && out.value.participants).toEqual([org.id, a.id]);
      // Esce un iscritto: entra il primo in attesa.
      const freed = await store.setParticipation(id, a.id, "leave");
      if (!freed.ok) throw new Error(freed.error);
      expect(freed.value.participants).toEqual([org.id, w1.id]);
      expect(freed.value.waitlist).toBeUndefined();
      expect((await store.getRun(id))?.participants).toEqual([org.id, w1.id]);
      expect(await store.getRun("nessuna")).toBeNull();
    });

    it("uscite ogni settimana: una serie, si annulla una data o tutte le successive", async () => {
      const org = await store.saveRunner(undefined, runner("Serie"));
      const created = await store.createRun(org.id, runInput({ repeatWeeks: 4 }));
      if (!created.ok) throw new Error(created.error);
      const series = (await store.getState()).runs
        .filter((r) => r.seriesId === created.value.id)
        .sort((x, y) => x.startsAt.localeCompare(y.startsAt));
      expect(series).toHaveLength(4);
      expect(series[0].id).toBe(created.value.id);
      expect(new Date(series[1].startsAt).getTime() - new Date(series[0].startsAt).getTime()).toBeGreaterThanOrEqual(7 * 86400_000 - 3600_000);
      expect(series.every((r) => r.participants.join() === org.id)).toBe(true);
      const one = await store.deleteRun(series[1].id, org.id);
      expect(one.ok && one.value.map((r) => r.id)).toEqual([series[1].id]);
      const rest = await store.deleteRun(series[2].id, org.id, "series");
      expect(rest.ok && rest.value.map((r) => r.id)).toEqual([series[2].id, series[3].id]);
      const left = (await store.getState()).runs.filter((r) => r.seriesId === created.value.id);
      expect(left.map((r) => r.id)).toEqual([series[0].id]);
      const single = await store.createRun(org.id, runInput());
      expect(single.ok && single.value.seriesId).toBeUndefined();
    });

    it("gruppi di ritmo: salvati con la serie, sceglie solo chi è iscritto, tra i gruppi dell'uscita", async () => {
      const db = await store.getState();
      const nord = db.runs.find((r) => r.id.startsWith("demo-") && r.title.startsWith("Easy 10 km a Parco Nord") && !r.id.includes("-w"))!;
      expect(nord.paceGroups).toEqual([330, 360, 390]);
      expect(nord.paceChoices).toEqual([{ runnerId: "u-sara", pace: 360 }]);
      expect(db.runs.filter((r) => r.seriesId === nord.id).every((r) => r.paceGroups?.join() === "330,360,390")).toBe(true);

      const org = await store.saveRunner(undefined, runner("Gruppi"));
      const created = await store.createRun(org.id, runInput({ paceMin: 300, paceMax: 360, paceGroups: [300, 330, 360], repeatWeeks: 4 }));
      if (!created.ok) throw new Error(created.error);
      expect(created.value.paceGroups).toEqual([300, 330, 360]);
      const other = await store.saveRunner(undefined, runner("Altro"));
      expect(await store.setPaceGroup(created.value.id, other.id, 330)).toMatchObject({ ok: false, status: 403 });
      await store.setParticipation(created.value.id, other.id, "join");
      expect(await store.setPaceGroup(created.value.id, other.id, 345)).toMatchObject({ ok: false, status: 400 });
      const picked = await store.setPaceGroup(created.value.id, other.id, 330);
      expect(picked.ok && picked.value.paceChoices).toEqual([{ runnerId: other.id, pace: 330 }]);
      const changed = await store.setPaceGroup(created.value.id, other.id, 360);
      expect(changed.ok && changed.value.paceChoices).toEqual([{ runnerId: other.id, pace: 360 }]);
      expect(await store.setPaceGroup("nessuna", other.id, 330)).toMatchObject({ ok: false, status: 404 });
      const single = await store.createRun(org.id, runInput());
      expect(single.ok && single.value.paceGroups).toBeUndefined();
    });

    it("percorsi del club: pubblica, collega a un'uscita, toglie solo l'autore", async () => {
      const demo = await store.listClubRoutes();
      expect(demo.map((r) => r.id)).toEqual(["demo-route-idroscalo", "demo-route-stella", "demo-route-alzaia", "demo-route-sempione"]);
      const sempione = (await store.getState()).runs.find((r) => r.title.startsWith("Uscita facile Parco Sempione"))!;
      expect(sempione.routeId).toBe("demo-route-sempione");

      const me = await store.saveRunner(undefined, runner("Percorsi"));
      const route: [number, number][] = Array.from({ length: 12 }, (_, i) => [45.47 + i * 0.001, 9.17]);
      const added = await store.addClubRoute(me.id, { name: "Mio giro", meetingPoint: "arco-pace", distanceKm: 5.2, route });
      if (!added.ok) throw new Error(added.error);
      expect(added.value).toMatchObject({ name: "Mio giro", authorId: me.id, distanceKm: 5.2, route });
      expect((await store.getClubRoute(added.value.id))?.route).toEqual(route);
      expect((await store.listClubRoutes())[0].id).toBe(added.value.id);
      expect(await store.addClubRoute("nessuno", { name: "X giro", meetingPoint: "arco-pace", distanceKm: 1, route })).toMatchObject({ ok: false, status: 400 });

      const onRoute = await store.createRun(me.id, runInput({ routeId: added.value.id }));
      expect(onRoute.ok && onRoute.value.routeId).toBe(added.value.id);
      const unknown = await store.createRun(me.id, runInput({ routeId: "non-esiste" }));
      expect(unknown.ok && unknown.value.routeId).toBeUndefined();

      const other = await store.saveRunner(undefined, runner("Altro autore"));
      expect(await store.deleteClubRoute(added.value.id, other.id)).toMatchObject({ ok: false, status: 403 });
      expect((await store.deleteClubRoute(added.value.id, me.id)).ok).toBe(true);
      expect(await store.getClubRoute(added.value.id)).toBeNull();
      expect(onRoute.ok && (await store.getRun(onRoute.value.id))?.routeId).toBeUndefined();
      expect(await store.deleteClubRoute(added.value.id, me.id)).toMatchObject({ ok: false, status: 404 });
    });

    it("eventi del club e gare insieme", async () => {
      await store.seed(buildSeed());
      const db = await store.getState();
      expect(db.events?.map((e) => e.id)).toEqual(["demo-ev-test5", "demo-ev-aperitivo", "demo-ev-stramilano"]);
      const aperitivo = db.events!.find((e) => e.id === "demo-ev-aperitivo")!;
      expect(aperitivo.goers[0]).toBe("u-marco");
      expect(aperitivo.goers).toContain("u-sara");
      const stramilano = db.raceGoers!.filter((g) => g.raceId === "stramilano");
      expect(stramilano).toHaveLength(4);
      expect(stramilano.find((g) => g.runnerId === "u-giulia")).toEqual({ raceId: "stramilano", runnerId: "u-giulia", distanceKm: 21.1, targetSec: 6300 });
      expect(stramilano.find((g) => g.runnerId === "u-paolo")!.targetSec).toBeUndefined();

      const startsAt = new Date(Date.now() + 5 * 86400_000).toISOString();
      const made = await store.createEvent("u-sara", { kind: "social", title: "Colazione", startsAt, place: "Bar Basso" });
      if (!made.ok) throw new Error(made.error);
      expect(made.value).toMatchObject({ organizerId: "u-sara", goers: ["u-sara"], kind: "social" });
      expect(made.value.raceId).toBeUndefined();
      expect((await store.getEvent(made.value.id))?.title).toBe("Colazione");

      const join = await store.setEventGoing(made.value.id, "u-paolo", true);
      expect(join.ok && join.value.goers).toEqual(["u-sara", "u-paolo"]);
      expect((await store.setEventGoing(made.value.id, "u-paolo", true)).ok).toBe(true);
      expect((await store.getEvent(made.value.id))?.goers).toEqual(["u-sara", "u-paolo"]);
      expect(await store.setEventGoing(made.value.id, "u-sara", false)).toMatchObject({ ok: false, status: 400 });
      const leave = await store.setEventGoing(made.value.id, "u-paolo", false);
      expect(leave.ok && leave.value.goers).toEqual(["u-sara"]);
      expect(await store.setEventGoing("non-esiste", "u-paolo", true)).toMatchObject({ ok: false, status: 404 });
      expect(await store.deleteEvent(made.value.id, "u-paolo")).toMatchObject({ ok: false, status: 403 });
      expect((await store.deleteEvent(made.value.id, "u-sara")).ok).toBe(true);
      expect(await store.getEvent(made.value.id)).toBeNull();

      expect((await store.setRaceGoing("stramilano", "u-sara", true, 10, 3300)).ok).toBe(true);
      expect((await store.setRaceGoing("stramilano", "u-sara", true, 21.1)).ok).toBe(true);
      let goers = (await store.getState()).raceGoers!.filter((g) => g.runnerId === "u-sara");
      expect(goers).toEqual([{ raceId: "stramilano", runnerId: "u-sara", distanceKm: 21.1 }]);
      expect((await store.setRaceGoing("stramilano", "u-sara", false)).ok).toBe(true);
      goers = (await store.getState()).raceGoers!.filter((g) => g.runnerId === "u-sara");
      expect(goers).toEqual([]);
      await store.seed(buildSeed());
    });

    it("sono a casa e garantisco io: solo chi c'era, verificato con 2 conferme", async () => {
      // Un'uscita serale partita alle 18:30 più recenti (sempre nelle ultime 24 ore).
      const now = new Date();
      let start = romeDayAt(now, 0, 18, 30);
      if (start > now) start = romeDayAt(now, -1, 18, 30);
      const seed = buildSeed();
      const evening: Run = {
        id: "casa-test",
        title: "Serale di prova",
        type: "easy",
        startsAt: start.toISOString(),
        meetingPoint: "arco-pace",
        distanceKm: 6,
        paceMin: 330,
        paceMax: 360,
        maxParticipants: 10,
        organizerId: "u-giulia",
        participants: ["u-giulia", "u-sara", "u-paolo"],
        checkins: [
          { runnerId: "u-giulia", present: true },
          { runnerId: "u-paolo", present: false },
        ],
        messages: [],
        createdAt: start.toISOString(),
      };
      await store.seed({ ...seed, runs: [...seed.runs, evening] });

      const home = await store.setHome(evening.id, "u-sara", true);
      if (!home.ok) throw new Error(home.error);
      expect(home.value.homeSafe).toEqual(["u-sara"]);
      // Segnalare "a casa" conferma anche il "c'ero" a chi non l'aveva detto.
      expect(home.value.checkins?.find((c) => c.runnerId === "u-sara")?.present).toBe(true);
      expect(await store.setHome(evening.id, "u-marco", true)).toMatchObject({ ok: false, status: 403 });
      const off = await store.setHome(evening.id, "u-sara", false);
      expect(off.ok && off.value.homeSafe).toBeUndefined();
      const morning = (await store.getState()).runs.find((r) => r.title === "Lungo 21 km sull'alzaia")!;
      expect(await store.setHome(morning.id, morning.participants[0], true)).toMatchObject({ ok: false, status: 400 });

      // Garantisco io: Sara è già a 1 (Giulia, nei dati demo).
      const before = (await store.getState()).runners.find((r) => r.id === "u-sara")!;
      expect(before.vouches).toBe(1);
      expect((await store.getState()).runners.find((r) => r.id === "u-giulia")!.vouches).toBe(2);
      // Paolo ha detto "non c'ero": non può garantire. Marco non era iscritto.
      expect(await store.setVouch(evening.id, "u-paolo", "u-sara", true)).toMatchObject({ ok: false, status: 403 });
      expect(await store.setVouch(evening.id, "u-marco", "u-sara", true)).toMatchObject({ ok: false, status: 403 });
      expect(await store.setVouch(evening.id, "u-giulia", "u-giulia", true)).toMatchObject({ ok: false, status: 400 });
      expect(await store.setVouch(evening.id, "u-giulia", "u-marco", true)).toMatchObject({ ok: false, status: 403 });
      // Giulia aveva già garantito per Sara: non conta due volte.
      expect((await store.setVouch(evening.id, "u-giulia", "u-sara", true)).ok).toBe(true);
      expect((await store.setVouch(evening.id, "u-giulia", "u-paolo", true)).ok).toBe(true);
      expect(await store.vouchedBy("u-giulia")).toEqual(["u-sara", "u-paolo"]);
      const runners = (await store.getState()).runners;
      expect(runners.find((r) => r.id === "u-sara")!.vouches).toBe(1);
      expect(runners.find((r) => r.id === "u-paolo")!.vouches).toBe(1);
      expect((await store.setVouch(evening.id, "u-giulia", "u-paolo", false)).ok).toBe(true);
      expect((await store.getState()).runners.find((r) => r.id === "u-paolo")!.vouches).toBeUndefined();
      await store.seed(buildSeed());
    });

    it("notifiche: abbonamenti, preferenze e promemoria una volta sola", async () => {
      const me = await store.saveRunner(undefined, runner("Notifiche"));
      expect(await store.getNotifyPrefs(me.id)).toEqual({ zone: true, dream: true, reminder: true, devices: 0 });
      const sub = { endpoint: `https://fcm.googleapis.com/fcm/send/${me.id}`, p256dh: "p", auth: "a" };
      await store.savePushSubscription(me.id, sub);
      await store.savePushSubscription(me.id, { ...sub, auth: "b" }); // stesso dispositivo: sostituisce
      await store.setNotifyPrefs(me.id, { zone: false, dream: true, reminder: false });
      expect(await store.getNotifyPrefs(me.id)).toEqual({ zone: false, dream: true, reminder: false, devices: 1 });
      const targets = await store.listPushTargets([me.id]);
      expect(targets).toEqual([{ runnerId: me.id, sub: { ...sub, auth: "b" }, prefs: { zone: false, dream: true, reminder: false } }]);
      expect((await store.listPushTargets()).some((t) => t.runnerId === me.id)).toBe(true);
      expect(await store.listPushTargets([])).toEqual([]);
      await store.deletePushSubscription(sub.endpoint);
      expect(await store.listPushTargets([me.id])).toEqual([]);

      const start = new Date(Date.now() + 30 * 86400_000);
      const created = await store.createRun(me.id, runInput({ startsAt: start.toISOString() }));
      if (!created.ok) throw new Error(created.error);
      const from = new Date(start.getTime() - 3600_000);
      const to = new Date(start.getTime() + 3600_000);
      expect((await store.takeReminders(from, to)).map((r) => r.id)).toContain(created.value.id);
      expect((await store.takeReminders(from, to)).map((r) => r.id)).not.toContain(created.value.id);
    });

    it("chi mi ha bloccato (solo per uso interno)", async () => {
      const a = await store.saveRunner(undefined, runner("Bloccante"));
      const b = await store.saveRunner(undefined, runner("Bloccata"));
      await store.setBlock(a.id, b.id, true);
      expect(await store.blockedBy(b.id)).toEqual([a.id]);
      expect(await store.blockedBy(a.id)).toEqual([]);
    });

    it("foto profilo", async () => {
      const r = await store.saveRunner(undefined, runner("Foto"));
      expect(await store.getAvatar(r.id)).toBeNull();
      const img = "data:image/jpeg;base64,AAAA";
      await store.setAvatar(r.id, img);
      expect(await store.getAvatar(r.id)).toBe(img);
      expect((await store.getRunner(r.id))?.avatarVersion).toBeTruthy();
      // La foto non viaggia con l'elenco dei runner.
      const inState = (await store.getState()).runners.find((x) => x.id === r.id) as unknown as Record<string, unknown>;
      expect(inState.avatar).toBeUndefined();
      await store.setAvatar(r.id, null);
      expect(await store.getAvatar(r.id)).toBeNull();
      expect((await store.getRunner(r.id))?.avatarVersion).toBeUndefined();
    });

    it("eliminare l'account cancella anche messaggi di gruppo, iscrizioni, foto, segnalazioni e blocchi", async () => {
      const acc = await store.getOrCreateAccount("gruppi-addio@test.it");
      const me = await store.saveRunner(undefined, { ...runner("Addio gruppi"), neighborhood: "corvetto" }, acc.id);
      const other = await store.saveRunner(undefined, { ...runner("Resta"), neighborhood: "corvetto" });
      await store.addGroupMessage("corvetto", me.id, "da cancellare");
      const keep = await store.addGroupMessage("corvetto", other.id, "resta");
      if (!keep.ok) throw new Error(keep.error);
      await store.reportMessage(keep.value.id, me.id, "Altro");
      await store.setBlock(me.id, other.id, true);
      await store.setAvatar(me.id, "data:image/png;base64,AAAA");

      await store.deleteAccount(acc.id);

      const g = await store.getGroup("corvetto", other.id);
      expect(g.messages.map((m) => m.text)).toContain("resta");
      expect(g.messages.some((m) => m.authorId === me.id)).toBe(false);
      expect(g.sampleMembers).not.toContain(me.id);
      expect(await store.getAvatar(me.id)).toBeNull();
      expect(await store.getModeration(me.id)).toEqual({ blocked: [], reported: [] });
    });

    it("rinfrescare i dati dimostrativi non tocca quelli veri", async () => {
      const org = await store.saveRunner(undefined, runner("Vero"));
      const created = await store.createRun(org.id, runInput());
      if (!created.ok) throw new Error(created.error);
      await store.seed(buildSeed());
      const db = await store.getState();
      expect(db.runs.some((r) => r.id === created.value.id)).toBe(true);
      expect(db.runs.filter((r) => r.id.startsWith("demo-"))).toHaveLength(22);
    });
  });
}

// File JSON locale.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nafas-"));
contract(
  "file JSON",
  async () => new FileStore(path.join(tmp, "db.json")),
  async () => fs.rmSync(tmp, { recursive: true, force: true }),
);

// Postgres: gira solo se TEST_DATABASE_URL è impostata (il database viene svuotato!).
const pgUrl = process.env.TEST_DATABASE_URL;
let pg: PostgresStore | undefined;
const resetPg = async () => {
  pg = new PostgresStore(pgUrl!);
  await pg.sql.unsafe("drop table if exists race_goers, event_goers, club_events, vouches, run_home, club_routes, run_pace_choices, message_reactions, run_reactions, activities, run_checkins, run_photos, run_cheers, notify_prefs, push_subscriptions, run_waitlist, content_reports, blocks, message_reports, group_messages, group_members, sessions, login_tokens, accounts, messages, run_participants, runs, runners cascade");
  await pg.sql.unsafe(fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8"));
  return pg;
};

if (pgUrl) {
  contract("Postgres", resetPg, async () => pg?.close());

  describe("Postgres: concorrenza", () => {
    let store: PostgresStore;
    beforeAll(async () => {
      store = await resetPg();
    });
    afterAll(async () => store.close());

    it("20 iscrizioni simultanee non superano i posti disponibili", async () => {
      const org = await store.saveRunner(undefined, runner("Org"));
      const people = await Promise.all(Array.from({ length: 20 }, (_, i) => store.saveRunner(undefined, runner(`P${i}`))));
      const created = await store.createRun(org.id, runInput({ maxParticipants: 5 }));
      if (!created.ok) throw new Error(created.error);
      const results = await Promise.all(people.map((p) => store.setParticipation(created.value.id, p.id, "join")));
      expect(results.filter((r) => r.ok)).toHaveLength(4);
      const run = (await store.getState()).runs.find((r) => r.id === created.value.id)!;
      expect(run.participants).toHaveLength(5);
    });
  });
} else {
  describe.skip("Postgres (imposta TEST_DATABASE_URL per eseguire)", () => {
    it("salta", () => {});
  });
}
