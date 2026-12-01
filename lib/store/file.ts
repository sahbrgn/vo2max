import fs from "node:fs";
import path from "node:path";
import { buildSeed } from "../seed";
import type { Db, Run, Runner } from "../types";
import { ERR, newId, ok, runnerFields, type Store } from "./types";

/**
 * Archivio su file JSON locale, precaricato con dati di esempio al primo avvio.
 * Adatto allo sviluppo; online usare Postgres (vedi lib/store/postgres.ts).
 */
export class FileStore implements Store {
  constructor(private readonly file: string) {}

  private read(): Db {
    if (!fs.existsSync(this.file)) {
      const seed = buildSeed();
      this.write(seed);
      return seed;
    }
    return JSON.parse(fs.readFileSync(this.file, "utf8")) as Db;
  }

  private write(db: Db): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, this.file);
  }

  private update<T>(fn: (db: Db) => T): T {
    const db = this.read();
    const result = fn(db);
    this.write(db);
    return result;
  }

  async getState() {
    return this.read();
  }

  async saveRunner(id: string | undefined, raw: Parameters<Store["saveRunner"]>[1]) {
    const input = runnerFields(raw);
    return this.update((db) => {
      const existing = id ? db.runners.find((r) => r.id === id) : undefined;
      if (existing) {
        Object.assign(existing, input);
        // In JSON un campo svuotato non va salvato come null.
        if (!existing.goalRace) delete existing.goalRace;
        if (!existing.bio) delete existing.bio;
        return existing;
      }
      const created: Runner = { id: newId("u"), ...input, createdAt: new Date().toISOString() };
      db.runners.push(created);
      return created;
    });
  }

  async createRun(organizerId: string, input: Parameters<Store["createRun"]>[1]) {
    return this.update((db) => {
      if (!db.runners.some((r) => r.id === organizerId)) return ERR.noProfile();
      const run: Run = {
        id: newId("r"),
        ...input,
        organizerId,
        participants: [organizerId],
        messages: [],
        createdAt: new Date().toISOString(),
      };
      db.runs.push(run);
      return ok(run);
    });
  }

  async deleteRun(runId: string, runnerId: string) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (run.organizerId !== runnerId) return ERR.notOrganizer();
      db.runs = db.runs.filter((r) => r.id !== runId);
      return ok(null);
    });
  }

  async setParticipation(runId: string, runnerId: string, action: "join" | "leave") {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (!db.runners.some((r) => r.id === runnerId)) return ERR.noProfile();
      if (new Date(run.startsAt) < new Date()) return ERR.started();
      if (action === "leave") {
        if (run.organizerId === runnerId) return ERR.organizerLeave();
        run.participants = run.participants.filter((p) => p !== runnerId);
        return ok(run);
      }
      if (run.participants.includes(runnerId)) return ok(run);
      if (run.participants.length >= run.maxParticipants) return ERR.full();
      run.participants.push(runnerId);
      return ok(run);
    });
  }

  async addMessage(runId: string, runnerId: string, text: string) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (!run.participants.includes(runnerId)) return ERR.notParticipant();
      run.messages.push({ id: newId("m"), authorId: runnerId, text, at: new Date().toISOString() });
      return ok(run);
    });
  }

  async seed(seed: Db) {
    this.update((db) => {
      const seedRunnerIds = new Set(seed.runners.map((r) => r.id));
      db.runners = [...db.runners.filter((r) => !seedRunnerIds.has(r.id)), ...seed.runners];
      db.runs = [...db.runs.filter((r) => !r.id.startsWith("demo-")), ...seed.runs];
    });
  }
}
