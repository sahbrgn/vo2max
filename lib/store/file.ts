import fs from "node:fs";
import path from "node:path";
import { buildSeed } from "../seed";
import type { Db, Run, Runner } from "../types";
import { ERR, newId, ok, runnerFields, type Account, type SessionInfo, type Store } from "./types";

interface SessionRow {
  tokenHash: string;
  accountId?: string;
  runnerId?: string;
  expiresAt: string;
}

interface TokenRow {
  tokenHash: string;
  email: string;
  expiresAt: string;
  createdAt: string;
  usedAt?: string;
}

interface FileDb extends Db {
  accounts: Account[];
  sessions: SessionRow[];
  loginTokens: TokenRow[];
}

/**
 * Archivio su file JSON locale, precaricato con dati di esempio al primo avvio.
 * Adatto allo sviluppo; online usare Postgres (vedi lib/store/postgres.ts).
 */
export class FileStore implements Store {
  constructor(private readonly file: string) {}

  private read(): FileDb {
    if (!fs.existsSync(this.file)) {
      const fresh: FileDb = { ...buildSeed(), accounts: [], sessions: [], loginTokens: [] };
      this.write(fresh);
      return fresh;
    }
    const db = JSON.parse(fs.readFileSync(this.file, "utf8")) as Partial<FileDb> & Db;
    // File creati da versioni precedenti, senza account.
    return { ...db, accounts: db.accounts ?? [], sessions: db.sessions ?? [], loginTokens: db.loginTokens ?? [] };
  }

  private write(db: FileDb): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, this.file);
  }

  private update<T>(fn: (db: FileDb) => T): T {
    const db = this.read();
    const result = fn(db);
    this.write(db);
    return result;
  }

  async getState(): Promise<Db> {
    const { runners, runs } = this.read();
    return { runners, runs };
  }

  async getRunner(id: string) {
    return this.read().runners.find((r) => r.id === id) ?? null;
  }

  async saveRunner(id: string | undefined, raw: Parameters<Store["saveRunner"]>[1], accountId?: string) {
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
      if (!created.goalRace) delete created.goalRace;
      if (!created.bio) delete created.bio;
      db.runners.push(created);
      const account = accountId ? db.accounts.find((a) => a.id === accountId) : undefined;
      if (account) account.runnerId = created.id;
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

  // --- Accesso ---

  async createLoginToken(email: string, tokenHash: string, expiresAt: Date, minIntervalMs: number) {
    return this.update((db) => {
      const now = Date.now();
      db.loginTokens = db.loginTokens.filter((t) => new Date(t.expiresAt).getTime() > now - 86400_000);
      const recent = db.loginTokens.some(
        (t) => t.email === email && now - new Date(t.createdAt).getTime() < minIntervalMs,
      );
      if (recent) return false;
      db.loginTokens.push({
        tokenHash,
        email,
        expiresAt: expiresAt.toISOString(),
        createdAt: new Date(now).toISOString(),
      });
      return true;
    });
  }

  async consumeLoginToken(tokenHash: string) {
    return this.update((db) => {
      const t = db.loginTokens.find((x) => x.tokenHash === tokenHash);
      if (!t || t.usedAt || new Date(t.expiresAt) < new Date()) return null;
      t.usedAt = new Date().toISOString();
      return t.email;
    });
  }

  async getOrCreateAccount(email: string) {
    return this.update((db) => {
      const existing = db.accounts.find((a) => a.email === email);
      if (existing) return existing;
      const account: Account = { id: newId("a"), email, createdAt: new Date().toISOString() };
      db.accounts.push(account);
      return account;
    });
  }

  async createSession(tokenHash: string, who: { accountId?: string; runnerId?: string }, expiresAt: Date) {
    this.update((db) => {
      db.sessions = db.sessions.filter((s) => new Date(s.expiresAt) > new Date());
      db.sessions.push({ tokenHash, ...who, expiresAt: expiresAt.toISOString() });
    });
  }

  async getSession(tokenHash: string): Promise<SessionInfo | null> {
    const db = this.read();
    const s = db.sessions.find((x) => x.tokenHash === tokenHash);
    if (!s || new Date(s.expiresAt) < new Date()) return null;
    const account = s.accountId ? (db.accounts.find((a) => a.id === s.accountId) ?? null) : null;
    if (s.accountId && !account) return null;
    const runnerId = account ? (account.runnerId ?? null) : (s.runnerId ?? null);
    if (runnerId && !db.runners.some((r) => r.id === runnerId)) return { account, runnerId: null };
    return { account, runnerId };
  }

  async deleteSession(tokenHash: string) {
    this.update((db) => {
      db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    });
  }

  async deleteAccount(accountId: string) {
    this.update((db) => {
      const account = db.accounts.find((a) => a.id === accountId);
      if (!account) return;
      const rid = account.runnerId;
      if (rid) {
        db.runners = db.runners.filter((r) => r.id !== rid);
        db.runs = db.runs
          .filter((r) => r.organizerId !== rid)
          .map((r) => ({
            ...r,
            participants: r.participants.filter((p) => p !== rid),
            messages: r.messages.filter((m) => m.authorId !== rid),
          }));
        db.sessions = db.sessions.filter((s) => s.runnerId !== rid);
      }
      db.sessions = db.sessions.filter((s) => s.accountId !== accountId);
      db.loginTokens = db.loginTokens.filter((t) => t.email !== account.email);
      db.accounts = db.accounts.filter((a) => a.id !== accountId);
    });
  }

  async isDemoRunner(runnerId: string) {
    const db = this.read();
    return db.runners.some((r) => r.id === runnerId) && !db.accounts.some((a) => a.runnerId === runnerId);
  }
}
