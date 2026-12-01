import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildSeed } from "../lib/seed";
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
      expect(demo).toHaveLength(12);
      const naviglio = demo.find((r) => r.meetingPoint === "darsena")!;
      expect(naviglio.participants[0]).toBe(naviglio.organizerId);
      expect(naviglio.messages).toHaveLength(2);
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

    it("rinfrescare i dati dimostrativi non tocca quelli veri", async () => {
      const org = await store.saveRunner(undefined, runner("Vero"));
      const created = await store.createRun(org.id, runInput());
      if (!created.ok) throw new Error(created.error);
      await store.seed(buildSeed());
      const db = await store.getState();
      expect(db.runs.some((r) => r.id === created.value.id)).toBe(true);
      expect(db.runs.filter((r) => r.id.startsWith("demo-"))).toHaveLength(12);
    });
  });
}

// File JSON locale.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vo2max-"));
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
  await pg.sql.unsafe("drop table if exists messages, run_participants, runs, runners cascade");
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
