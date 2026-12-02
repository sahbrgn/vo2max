import fs from "node:fs";
import path from "node:path";
import { buildSeed } from "../seed";
import type { Db, GroupDetail, GroupMessage, GroupSummary, Run, Runner } from "../types";
import {
  ERR,
  REPORT_HIDE_THRESHOLD,
  newId,
  ok,
  runnerFields,
  type Account,
  type SessionInfo,
  type Store,
} from "./types";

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

interface MemberRow {
  zoneId: string;
  runnerId: string;
  joinedAt: string;
}

interface ReportRow {
  messageId: string;
  reporterId: string;
  reason: string;
  at: string;
}

interface ContentReportRow {
  target: string;
  reporterId: string;
  reason: string;
  at: string;
}

interface BlockRow {
  blockerId: string;
  blockedId: string;
}

interface FileDb {
  runners: Runner[];
  runs: Run[];
  accounts: Account[];
  sessions: SessionRow[];
  loginTokens: TokenRow[];
  groupMembers: MemberRow[];
  groupMessages: GroupMessage[];
  reports: ReportRow[];
  blocks: BlockRow[];
  contentReports: ContentReportRow[];
  /** Foto profilo come data URL, per id del runner. */
  avatars: Record<string, string>;
}

const EMPTY = { accounts: [], sessions: [], loginTokens: [], groupMembers: [], groupMessages: [], reports: [], blocks: [], contentReports: [], avatars: {} };

/**
 * Archivio su file JSON locale, precaricato con dati di esempio al primo avvio.
 * Adatto allo sviluppo; online usare Postgres (vedi lib/store/postgres.ts).
 */
export class FileStore implements Store {
  constructor(private readonly file: string) {}

  private read(): FileDb {
    if (!fs.existsSync(this.file)) {
      const fresh: FileDb = { ...structuredClone(EMPTY), runners: [], runs: [] };
      applySeed(fresh, buildSeed());
      this.write(fresh);
      return fresh;
    }
    const db = JSON.parse(fs.readFileSync(this.file, "utf8")) as Partial<FileDb>;
    // File creati da versioni precedenti, senza alcune tabelle.
    return { ...structuredClone(EMPTY), runners: [], runs: [], ...db } as FileDb;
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

  /** Messaggi segnalati da abbastanza persone da essere nascosti a tutti. */
  private hiddenIds(db: FileDb): Set<string> {
    const count = new Map<string, number>();
    for (const r of db.reports) count.set(r.messageId, (count.get(r.messageId) ?? 0) + 1);
    return new Set([...count].filter(([, n]) => n >= REPORT_HIDE_THRESHOLD).map(([id]) => id));
  }

  async getState(): Promise<Db> {
    const db = this.read();
    const hidden = this.hiddenIds(db);
    return {
      runners: db.runners,
      runs: db.runs.map((r) => ({ ...r, messages: r.messages.filter((m) => !hidden.has(m.id)) })),
    };
  }

  async getRunner(id: string) {
    return this.read().runners.find((r) => r.id === id) ?? null;
  }

  async saveRunner(id: string | undefined, raw: Parameters<Store["saveRunner"]>[1], accountId?: string) {
    const input = runnerFields(raw);
    return this.update((db) => {
      const existing = id ? db.runners.find((r) => r.id === id) : undefined;
      if (existing) {
        const zoneChanged = existing.neighborhood !== input.neighborhood;
        Object.assign(existing, input);
        // In JSON un campo svuotato non va salvato come null.
        if (!existing.goalRace) delete existing.goalRace;
        if (!existing.dreamId) delete existing.dreamId;
        if (!existing.bio) delete existing.bio;
        if (!existing.gender) delete existing.gender;
        if (zoneChanged) joinGroup(db, input.neighborhood, existing.id);
        return existing;
      }
      const created: Runner = { id: newId("u"), ...input, createdAt: new Date().toISOString() };
      if (!created.goalRace) delete created.goalRace;
      if (!created.dreamId) delete created.dreamId;
      if (!created.bio) delete created.bio;
      if (!created.gender) delete created.gender;
      db.runners.push(created);
      joinGroup(db, created.neighborhood, created.id);
      const account = accountId ? db.accounts.find((a) => a.id === accountId) : undefined;
      if (account) account.runnerId = created.id;
      return created;
    });
  }

  async createRun(organizerId: string, input: Parameters<Store["createRun"]>[1]) {
    return this.update((db) => {
      const organizer = db.runners.find((r) => r.id === organizerId);
      if (!organizer) return ERR.noProfile();
      if (input.womenOnly && organizer.gender !== "donna") return ERR.womenOnlyCreate();
      const run: Run = {
        id: newId("r"),
        ...compact(input),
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
      const runner = db.runners.find((r) => r.id === runnerId);
      if (!runner) return ERR.noProfile();
      if (new Date(run.startsAt) < new Date()) return ERR.started();
      if (action === "leave") {
        if (run.organizerId === runnerId) return ERR.organizerLeave();
        run.participants = run.participants.filter((p) => p !== runnerId);
        if (run.sweeperId === runnerId) delete run.sweeperId;
        return ok(run);
      }
      if (run.participants.includes(runnerId)) return ok(run);
      if (run.womenOnly && runner.gender !== "donna") return ERR.womenOnly();
      if (db.blocks.some((b) => b.blockerId === run.organizerId && b.blockedId === runnerId)) return ERR.blockedByOrganizer();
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
    this.update((db) => applySeed(db, seed));
  }

  // --- Gruppi di zona ---

  async listGroups(viewerId: string | null): Promise<GroupSummary[]> {
    const db = this.read();
    const hidden = this.hiddenIds(db);
    const zones = new Set([...db.groupMembers.map((m) => m.zoneId), ...db.groupMessages.map((m) => m.zoneId)]);
    return [...zones].map((zoneId) => {
      const members = db.groupMembers.filter((m) => m.zoneId === zoneId);
      const isMember = !!viewerId && members.some((m) => m.runnerId === viewerId);
      const last = isMember
        ? db.groupMessages.filter((m) => m.zoneId === zoneId && !hidden.has(m.id)).sort((a, b) => a.at.localeCompare(b.at)).pop()
        : undefined;
      return {
        zoneId,
        members: members.length,
        isMember,
        lastMessage: last ? { authorId: last.authorId, text: last.text, at: last.at } : undefined,
      };
    });
  }

  async getGroup(zoneId: string, viewerId: string | null): Promise<GroupDetail> {
    const db = this.read();
    const members = db.groupMembers.filter((m) => m.zoneId === zoneId).sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
    const isMember = !!viewerId && members.some((m) => m.runnerId === viewerId);
    let messages: GroupMessage[] = [];
    if (isMember) {
      const hidden = this.hiddenIds(db);
      const blocked = new Set(db.blocks.filter((b) => b.blockerId === viewerId).map((b) => b.blockedId));
      const reported = new Set(db.reports.filter((r) => r.reporterId === viewerId).map((r) => r.messageId));
      messages = db.groupMessages
        .filter((m) => m.zoneId === zoneId && !hidden.has(m.id) && !blocked.has(m.authorId) && !reported.has(m.id))
        .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
        .slice(-200);
    }
    return { zoneId, members: members.length, isMember, sampleMembers: members.slice(0, 5).map((m) => m.runnerId), messages };
  }

  async setGroupMembership(zoneId: string, runnerId: string, action: "join" | "leave") {
    return this.update((db) => {
      if (!db.runners.some((r) => r.id === runnerId)) return ERR.noProfile();
      if (action === "join") joinGroup(db, zoneId, runnerId);
      else db.groupMembers = db.groupMembers.filter((m) => !(m.zoneId === zoneId && m.runnerId === runnerId));
      return ok(null);
    });
  }

  async addGroupMessage(zoneId: string, runnerId: string, text: string) {
    return this.update((db) => {
      if (!db.groupMembers.some((m) => m.zoneId === zoneId && m.runnerId === runnerId)) return ERR.notMember();
      const msg: GroupMessage = { id: newId("g"), zoneId, authorId: runnerId, text, at: new Date().toISOString() };
      db.groupMessages.push(msg);
      return ok(msg);
    });
  }

  // --- Segnalazioni e blocchi ---

  async reportMessage(messageId: string, reporterId: string, reason: string) {
    return this.update((db) => {
      const author =
        db.groupMessages.find((m) => m.id === messageId)?.authorId ??
        db.runs.flatMap((r) => r.messages).find((m) => m.id === messageId)?.authorId;
      if (!author) return ERR.messageNotFound();
      if (author === reporterId) return ERR.ownMessage();
      if (!db.reports.some((r) => r.messageId === messageId && r.reporterId === reporterId)) {
        db.reports.push({ messageId, reporterId, reason, at: new Date().toISOString() });
      }
      return ok(null);
    });
  }

  async setBlock(blockerId: string, blockedId: string, block: boolean) {
    return this.update((db) => {
      if (blockerId === blockedId) return ERR.selfBlock();
      if (!db.runners.some((r) => r.id === blockedId)) return ERR.runnerNotFound();
      db.blocks = db.blocks.filter((b) => !(b.blockerId === blockerId && b.blockedId === blockedId));
      if (block) db.blocks.push({ blockerId, blockedId });
      return ok(null);
    });
  }

  async reportContent(kind: "runner" | "run", targetId: string, reporterId: string, reason: string) {
    return this.update((db) => {
      if (kind === "runner") {
        if (targetId === reporterId) return ERR.ownContent();
        if (!db.runners.some((r) => r.id === targetId)) return ERR.runnerNotFound();
      } else {
        const run = db.runs.find((r) => r.id === targetId);
        if (!run) return ERR.runNotFound();
        if (run.organizerId === reporterId) return ERR.ownContent();
      }
      const target = `${kind}:${targetId}`;
      if (!db.contentReports.some((r) => r.target === target && r.reporterId === reporterId)) {
        db.contentReports.push({ target, reporterId, reason, at: new Date().toISOString() });
      }
      return ok(null);
    });
  }

  async setSweeper(runId: string, runnerId: string, take: boolean) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (!run.noDrop) return ERR.noSweeper();
      if (!run.participants.includes(runnerId)) return ERR.notParticipant();
      if (take) {
        if (run.sweeperId && run.sweeperId !== runnerId) return ERR.sweeperTaken();
        run.sweeperId = runnerId;
      } else if (run.sweeperId === runnerId) {
        delete run.sweeperId;
      }
      return ok(run);
    });
  }

  async getModeration(runnerId: string) {
    const db = this.read();
    return {
      blocked: db.blocks.filter((b) => b.blockerId === runnerId).map((b) => b.blockedId),
      reported: db.reports.filter((r) => r.reporterId === runnerId).map((r) => r.messageId),
    };
  }

  // --- Foto profilo ---

  async setAvatar(runnerId: string, dataUrl: string | null) {
    this.update((db) => {
      const runner = db.runners.find((r) => r.id === runnerId);
      if (!runner) return;
      if (dataUrl) {
        db.avatars[runnerId] = dataUrl;
        runner.avatarVersion = String(Date.now());
      } else {
        delete db.avatars[runnerId];
        delete runner.avatarVersion;
      }
    });
  }

  async getAvatar(runnerId: string) {
    return this.read().avatars[runnerId] ?? null;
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
        db.groupMembers = db.groupMembers.filter((m) => m.runnerId !== rid);
        db.groupMessages = db.groupMessages.filter((m) => m.authorId !== rid);
        db.reports = db.reports.filter((r) => r.reporterId !== rid);
        db.contentReports = db.contentReports.filter((r) => r.reporterId !== rid);
        for (const r of db.runs) if (r.sweeperId === rid) delete r.sweeperId;
        db.blocks = db.blocks.filter((b) => b.blockerId !== rid && b.blockedId !== rid);
        delete db.avatars[rid];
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

function joinGroup(db: FileDb, zoneId: string, runnerId: string) {
  if (!db.groupMembers.some((m) => m.zoneId === zoneId && m.runnerId === runnerId)) {
    db.groupMembers.push({ zoneId, runnerId, joinedAt: new Date().toISOString() });
  }
}

/** Sostituisce i dati dimostrativi: runner di esempio, uscite e messaggi `demo-*`. */
function applySeed(db: FileDb, seed: Db) {
  const seedRunnerIds = new Set(seed.runners.map((r) => r.id));
  db.runners = [...db.runners.filter((r) => !seedRunnerIds.has(r.id)), ...seed.runners];
  db.runs = [...db.runs.filter((r) => !r.id.startsWith("demo-")), ...seed.runs];
  for (const r of seed.runners) joinGroup(db, r.neighborhood, r.id);
  db.groupMessages = [...db.groupMessages.filter((m) => !m.id.startsWith("demo-")), ...(seed.groupMessages ?? [])];
  for (const m of seed.groupMessages ?? []) joinGroup(db, m.zoneId, m.authorId);
}

/** Toglie i campi vuoti o falsi, per non salvare null/false inutili nel file. */
function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== false && v !== "")) as T;
}
