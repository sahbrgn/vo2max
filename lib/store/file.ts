import fs from "node:fs";
import path from "node:path";
import { buildSeed } from "../seed";
import { DUPLICATE_MS, matchRun, type ActivityInput } from "../activity";
import { groupReactions } from "../reactions";
import type { ClubRouteInput } from "../routes";
import type { EventInput } from "../events";
import { homeWindowOpen, isEveningRun } from "../safehome";
import { DEFAULT_NOTIFY, type Activity, type ClubEvent, type ClubRoute, type Db, type RaceGoer, type GroupDetail, type GroupMessage, type GroupSummary, type NotifyPrefs, type PushSub, type Run, type Runner } from "../types";
import {
  ERR,
  MAX_PHOTOS_EACH,
  REPORT_HIDE_THRESHOLD,
  newId,
  wasThere,
  ok,
  runnerFields,
  weeklyDates,
  type Account,
  type Participation,
  type PushTarget,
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
  pushSubs: (PushSub & { runnerId: string; createdAt: string })[];
  notifyPrefs: Record<string, NotifyPrefs>;
  /** Uscite per cui il promemoria è già partito. */
  reminded: string[];
  cheers: { runId: string; from: string; to: string; at: string }[];
  /** Foto delle uscite come data URL. */
  runPhotos: { id: string; runId: string; authorId: string; data: string; at: string }[];
  checkins: { runId: string; runnerId: string; present: boolean; at: string }[];
  activities: Activity[];
  followedUp: string[];
  reactions: { runId: string; runnerId: string; emoji: string; at: string }[];
  messageReactions: { messageId: string; runnerId: string; emoji: string; at: string }[];
  invitedBy: Record<string, string>;
  clubRoutes: ClubRoute[];
  home: { runId: string; runnerId: string; at: string }[];
  vouches: { from: string; to: string; runId: string; at: string }[];
  events: ClubEvent[];
  raceGoers: (RaceGoer & { at: string })[];
}

const EMPTY = { accounts: [], sessions: [], loginTokens: [], groupMembers: [], groupMessages: [], reports: [], blocks: [], contentReports: [], avatars: {}, pushSubs: [], notifyPrefs: {}, reminded: [], cheers: [], runPhotos: [], checkins: [], activities: [], followedUp: [], invitedBy: {}, reactions: [], messageReactions: [], clubRoutes: [], home: [], vouches: [], events: [], raceGoers: [] };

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
    const received = new Map<string, number>();
    for (const c of db.cheers) received.set(c.to, (received.get(c.to) ?? 0) + 1);
    const vouched = new Map<string, number>();
    for (const v of db.vouches) vouched.set(v.to, (vouched.get(v.to) ?? 0) + 1);
    return {
      runners: db.runners.map((r) => ({
        ...r,
        ...(received.has(r.id) ? { cheersReceived: received.get(r.id) } : {}),
        ...(vouched.has(r.id) ? { vouches: vouched.get(r.id) } : {}),
      })),
      runs: db.runs.map((r) =>
        this.withExtras(db, { ...r, messages: r.messages.filter((m) => !hidden.has(m.id)).map((m) => this.withMsgReactions(db, m)) }),
      ),
      events: db.events
        .filter((e) => new Date(e.startsAt).getTime() > Date.now() - 7 * 86400_000)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
      raceGoers: db.raceGoers.map(({ at: _at, ...g }) => g),
    };
  }

  private withMsgReactions<M extends { id: string }>(db: FileDb, m: M): M {
    const reactions = groupReactions(db.messageReactions.filter((r) => r.messageId === m.id));
    return reactions.length ? { ...m, reactions } : m;
  }

  /** Applausi e foto dell'uscita (salvati a parte nel file). */
  private withExtras(db: FileDb, run: Run): Run {
    const cheers = db.cheers.filter((c) => c.runId === run.id).map(({ from, to }) => ({ from, to }));
    const photos = db.runPhotos.filter((p) => p.runId === run.id).map(({ id, authorId, at }) => ({ id, authorId, at }));
    const checkins = db.checkins.filter((c) => c.runId === run.id).map(({ runnerId, present }) => ({ runnerId, present }));
    const reactions = groupReactions(db.reactions.filter((r) => r.runId === run.id));
    const homeSafe = db.home.filter((h) => h.runId === run.id).map((h) => h.runnerId);
    return {
      ...run,
      ...(homeSafe.length ? { homeSafe } : {}),
      ...(cheers.length ? { cheers } : {}),
      ...(photos.length ? { photos } : {}),
      ...(checkins.length ? { checkins } : {}),
      ...(reactions.length ? { reactions } : {}),
    };
  }

  // --- Applausi, foto delle uscite, sfida del mese ---

  async setCheer(runId: string, fromId: string, toId: string, on: boolean) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (new Date(run.startsAt) > new Date()) return ERR.notStarted();
      if (fromId === toId) return ERR.selfCheer();
      if (!wasThere(run, fromId) || !wasThere(run, toId)) return ERR.notThere();
      db.cheers = db.cheers.filter((c) => !(c.runId === runId && c.from === fromId && c.to === toId));
      if (on) db.cheers.push({ runId, from: fromId, to: toId, at: new Date().toISOString() });
      return ok(this.withExtras(db, run));
    });
  }

  async addRunPhoto(runId: string, runnerId: string, dataUrl: string) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (new Date(run.startsAt) > new Date()) return ERR.notStarted();
      if (!wasThere(run, runnerId)) return ERR.notThere();
      if (db.runPhotos.filter((p) => p.runId === runId && p.authorId === runnerId).length >= MAX_PHOTOS_EACH) return ERR.tooManyPhotos();
      db.runPhotos.push({ id: newId("p"), runId, authorId: runnerId, data: dataUrl, at: new Date().toISOString() });
      return ok(this.withExtras(db, run));
    });
  }

  async deleteRunPhoto(runId: string, photoId: string, runnerId: string) {
    return this.update((db) => {
      const photo = db.runPhotos.find((p) => p.id === photoId && p.runId === runId);
      if (!photo) return ERR.photoNotFound();
      const run = db.runs.find((r) => r.id === runId);
      if (photo.authorId !== runnerId && run?.organizerId !== runnerId) return ERR.notPhotoOwner();
      db.runPhotos = db.runPhotos.filter((p) => p.id !== photoId);
      return ok(null);
    });
  }

  async getRunPhoto(photoId: string) {
    const photo = this.read().runPhotos.find((p) => p.id === photoId);
    return photo ? { runId: photo.runId, data: photo.data } : null;
  }

  async runsBetween(from: Date, to: Date) {
    const now = new Date();
    const db = this.read();
    return db.runs
      .filter((r) => {
        const t = new Date(r.startsAt);
        return t >= from && t < to && t <= now;
      })
      .map((r) => {
        const checkins = db.checkins.filter((c) => c.runId === r.id).map(({ runnerId, present }) => ({ runnerId, present }));
        return { ...r, messages: [], ...(checkins.length ? { checkins } : {}) };
      });
  }

  // --- Tracking: "c'ero" e corse registrate ---

  async setCheckin(runId: string, runnerId: string, present: boolean) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (new Date(run.startsAt) > new Date()) return ERR.notStarted();
      if (!wasThere(run, runnerId)) return ERR.notJoined();
      setCheckinRow(db, runId, runnerId, present);
      return ok(this.withExtras(db, run));
    });
  }

  async addActivity(runnerId: string, input: ActivityInput) {
    return this.update((db) => {
      const t = new Date(input.startedAt).getTime();
      const dup = db.activities.some(
        (a) =>
          a.runnerId === runnerId &&
          ((input.externalId && a.source === input.source && a.externalId === input.externalId) ||
            Math.abs(new Date(a.startedAt).getTime() - t) < DUPLICATE_MS),
      );
      if (dup) return ERR.duplicateActivity();
      const run = matchRun(db.runs, runnerId, input.startedAt);
      const activity: Activity = compact({ id: newId("a"), runnerId, ...input, runId: run?.id, createdAt: new Date().toISOString() });
      db.activities.push(activity);
      if (run) setCheckinRow(db, run.id, runnerId, true);
      return ok(structuredClone(activity));
    });
  }

  async listActivities(runnerId: string) {
    return this.read()
      .activities.filter((a) => a.runnerId === runnerId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  async deleteActivity(runnerId: string, activityId: string) {
    return this.update((db) => {
      const a = db.activities.find((x) => x.id === activityId);
      if (!a || a.runnerId !== runnerId) return ERR.activityNotFound();
      db.activities = db.activities.filter((x) => x.id !== activityId);
      return ok(null);
    });
  }

  async getRun(id: string) {
    return (await this.getState()).runs.find((r) => r.id === id) ?? null;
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
      const { repeatWeeks, ...fields } = input;
      if (fields.routeId && !db.clubRoutes.some((r) => r.id === fields.routeId)) delete fields.routeId;
      const dates = weeklyDates(fields.startsAt, repeatWeeks ?? 0);
      const firstId = newId("r");
      const runs: Run[] = dates.map((startsAt, i) => ({
        id: i === 0 ? firstId : newId("r"),
        ...compact(fields),
        startsAt,
        ...(dates.length > 1 ? { seriesId: firstId } : {}),
        organizerId,
        participants: [organizerId],
        messages: [],
        createdAt: new Date().toISOString(),
      }));
      db.runs.push(...runs);
      return ok(runs[0]);
    });
  }

  async deleteRun(runId: string, runnerId: string, scope: "one" | "series" = "one") {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (run.organizerId !== runnerId) return ERR.notOrganizer();
      const gone = db.runs.filter(
        (r) => r.id === runId || (scope === "series" && !!run.seriesId && r.seriesId === run.seriesId && r.startsAt >= run.startsAt),
      );
      db.runs = db.runs.filter((r) => !gone.includes(r));
      const ids = new Set(gone.map((r) => r.id));
      db.cheers = db.cheers.filter((c) => !ids.has(c.runId));
      db.runPhotos = db.runPhotos.filter((p) => !ids.has(p.runId));
      db.checkins = db.checkins.filter((c) => !ids.has(c.runId));
      db.reactions = db.reactions.filter((r) => !ids.has(r.runId));
      for (const a of db.activities) if (a.runId && ids.has(a.runId)) delete a.runId;
      return ok(gone);
    });
  }

  async setParticipation(runId: string, runnerId: string, action: Participation) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      const runner = db.runners.find((r) => r.id === runnerId);
      if (!runner) return ERR.noProfile();
      if (new Date(run.startsAt) < new Date()) return ERR.started();
      const waitlist = run.waitlist ?? [];
      const done = () => {
        if (waitlist.length) run.waitlist = waitlist;
        else delete run.waitlist;
        return ok(run);
      };
      if (action === "leave") {
        if (run.organizerId === runnerId) return ERR.organizerLeave();
        const wasIn = run.participants.includes(runnerId);
        run.participants = run.participants.filter((p) => p !== runnerId);
        waitlist.splice(0, waitlist.length, ...waitlist.filter((w) => w !== runnerId));
        if (run.sweeperId === runnerId) delete run.sweeperId;
        // Si è liberato un posto: entra il primo della lista d'attesa.
        if (wasIn && waitlist.length && run.participants.length < run.maxParticipants) run.participants.push(waitlist.shift()!);
        return done();
      }
      if (run.participants.includes(runnerId)) return ok(run);
      if (run.womenOnly && runner.gender !== "donna") return ERR.womenOnly();
      if (db.blocks.some((b) => b.blockerId === run.organizerId && b.blockedId === runnerId)) return ERR.blockedByOrganizer();
      const full = run.participants.length >= run.maxParticipants;
      if (action === "wait") {
        if (!full) return ERR.notFull();
        if (!waitlist.includes(runnerId)) waitlist.push(runnerId);
        return done();
      }
      if (full) return ERR.full();
      run.participants.push(runnerId);
      waitlist.splice(0, waitlist.length, ...waitlist.filter((w) => w !== runnerId));
      return done();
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
        .slice(-200)
        .map((m) => this.withMsgReactions(db, m));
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
            ...(r.waitlist ? { waitlist: r.waitlist.filter((w) => w !== rid) } : {}),
            messages: r.messages.filter((m) => m.authorId !== rid),
            ...(r.paceChoices ? { paceChoices: r.paceChoices.filter((c) => c.runnerId !== rid) } : {}),
          }));
        db.groupMembers = db.groupMembers.filter((m) => m.runnerId !== rid);
        db.groupMessages = db.groupMessages.filter((m) => m.authorId !== rid);
        db.reports = db.reports.filter((r) => r.reporterId !== rid);
        db.contentReports = db.contentReports.filter((r) => r.reporterId !== rid);
        for (const r of db.runs) if (r.sweeperId === rid) delete r.sweeperId;
        db.blocks = db.blocks.filter((b) => b.blockerId !== rid && b.blockedId !== rid);
        delete db.avatars[rid];
        delete db.notifyPrefs[rid];
        const gone = new Set(db.runs.map((r) => r.id));
        db.cheers = db.cheers.filter((c) => c.from !== rid && c.to !== rid && gone.has(c.runId));
        db.runPhotos = db.runPhotos.filter((p) => p.authorId !== rid && gone.has(p.runId));
        db.checkins = db.checkins.filter((c) => c.runnerId !== rid && gone.has(c.runId));
        db.reactions = db.reactions.filter((r) => r.runnerId !== rid && gone.has(r.runId));
        db.messageReactions = db.messageReactions.filter((r) => r.runnerId !== rid);
        db.activities = db.activities.filter((a) => a.runnerId !== rid);
        db.home = db.home.filter((h) => h.runnerId !== rid && gone.has(h.runId));
        db.events = db.events.filter((e) => e.organizerId !== rid).map((e) => ({ ...e, goers: e.goers.filter((g) => g !== rid) }));
        db.raceGoers = db.raceGoers.filter((g) => g.runnerId !== rid);
        db.vouches = db.vouches.filter((v) => v.from !== rid && v.to !== rid);
        const routesGone = new Set(db.clubRoutes.filter((r) => r.authorId === rid).map((r) => r.id));
        db.clubRoutes = db.clubRoutes.filter((r) => r.authorId !== rid);
        for (const r of db.runs) if (r.routeId && routesGone.has(r.routeId)) delete r.routeId;
        delete db.invitedBy[rid];
        for (const [who, by] of Object.entries(db.invitedBy)) if (by === rid) delete db.invitedBy[who];
        for (const a of db.activities) if (a.runId && !gone.has(a.runId)) delete a.runId;
        db.pushSubs = db.pushSubs.filter((s) => s.runnerId !== rid);
        db.sessions = db.sessions.filter((s) => s.runnerId !== rid);
      }
      db.sessions = db.sessions.filter((s) => s.accountId !== accountId);
      db.loginTokens = db.loginTokens.filter((t) => t.email !== account.email);
      db.accounts = db.accounts.filter((a) => a.id !== accountId);
    });
  }

  async blockedBy(runnerId: string) {
    return this.read()
      .blocks.filter((b) => b.blockedId === runnerId)
      .map((b) => b.blockerId);
  }

  // --- Notifiche push e promemoria ---

  async savePushSubscription(runnerId: string, sub: PushSub) {
    this.update((db) => {
      db.pushSubs = db.pushSubs.filter((s) => s.endpoint !== sub.endpoint);
      db.pushSubs.push({ ...sub, runnerId, createdAt: new Date().toISOString() });
    });
  }

  async deletePushSubscription(endpoint: string) {
    this.update((db) => {
      db.pushSubs = db.pushSubs.filter((s) => s.endpoint !== endpoint);
    });
  }

  async getNotifyPrefs(runnerId: string) {
    const db = this.read();
    return { ...(db.notifyPrefs[runnerId] ?? DEFAULT_NOTIFY), devices: db.pushSubs.filter((s) => s.runnerId === runnerId).length };
  }

  async setNotifyPrefs(runnerId: string, prefs: NotifyPrefs) {
    this.update((db) => {
      db.notifyPrefs[runnerId] = { zone: prefs.zone, dream: prefs.dream, reminder: prefs.reminder };
    });
  }

  async listPushTargets(runnerIds?: string[]): Promise<PushTarget[]> {
    const db = this.read();
    return db.pushSubs
      .filter((s) => !runnerIds || runnerIds.includes(s.runnerId))
      .map((s) => ({
        runnerId: s.runnerId,
        sub: { endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth },
        prefs: db.notifyPrefs[s.runnerId] ?? DEFAULT_NOTIFY,
      }));
  }

  async takeReminders(from: Date, to: Date) {
    return this.update((db) => {
      const due = db.runs.filter((r) => {
        const t = new Date(r.startsAt);
        return t >= from && t < to && !db.reminded.includes(r.id);
      });
      db.reminded.push(...due.map((r) => r.id));
      return structuredClone(due);
    });
  }

  async setReaction(runId: string, runnerId: string, emoji: string, on: boolean) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (!db.runners.some((r) => r.id === runnerId)) return ERR.noProfile();
      if (db.blocks.some((b) => b.blockerId === run.organizerId && b.blockedId === runnerId)) return ERR.blockedByOrganizer();
      db.reactions = db.reactions.filter((r) => !(r.runId === runId && r.runnerId === runnerId && r.emoji === emoji));
      if (on) db.reactions.push({ runId, runnerId, emoji, at: new Date().toISOString() });
      return ok(this.withExtras(db, run));
    });
  }

  async createEvent(organizerId: string, input: EventInput) {
    return this.update((db) => {
      if (!db.runners.some((r) => r.id === organizerId)) return ERR.noProfile();
      const event: ClubEvent = { id: newId("e"), ...compact(input), organizerId, goers: [organizerId], createdAt: new Date().toISOString() };
      db.events.push(event);
      return ok(event);
    });
  }

  async getEvent(id: string) {
    return this.read().events.find((e) => e.id === id) ?? null;
  }

  async setEventGoing(eventId: string, runnerId: string, going: boolean) {
    return this.update((db) => {
      const event = db.events.find((e) => e.id === eventId);
      if (!event) return ERR.eventNotFound();
      if (!db.runners.some((r) => r.id === runnerId)) return ERR.noProfile();
      if (new Date(event.startsAt) < new Date()) return ERR.eventStarted();
      if (!going && event.organizerId === runnerId) return ERR.organizerLeaveEvent();
      event.goers = event.goers.filter((g) => g !== runnerId);
      if (going) event.goers.push(runnerId);
      return ok(event);
    });
  }

  async deleteEvent(eventId: string, runnerId: string) {
    return this.update((db) => {
      const event = db.events.find((e) => e.id === eventId);
      if (!event) return ERR.eventNotFound();
      if (event.organizerId !== runnerId) return ERR.notEventOrganizer();
      db.events = db.events.filter((e) => e.id !== eventId);
      return ok(event);
    });
  }

  async setRaceGoing(raceId: string, runnerId: string, going: boolean, distanceKm?: number, targetSec?: number) {
    return this.update((db) => {
      if (!db.runners.some((r) => r.id === runnerId)) return ERR.noProfile();
      db.raceGoers = db.raceGoers.filter((g) => !(g.raceId === raceId && g.runnerId === runnerId));
      if (going && distanceKm) db.raceGoers.push({ raceId, runnerId, distanceKm, ...(targetSec ? { targetSec } : {}), at: new Date().toISOString() });
      return ok(null);
    });
  }

  async setHome(runId: string, runnerId: string, home: boolean) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (!isEveningRun(run)) return ERR.notEvening();
      if (!homeWindowOpen(run)) return ERR.homeClosed();
      if (!wasThere(run, runnerId)) return ERR.notJoined();
      db.home = db.home.filter((h) => !(h.runId === runId && h.runnerId === runnerId));
      if (home) {
        db.home.push({ runId, runnerId, at: new Date().toISOString() });
        if (!db.checkins.some((c) => c.runId === runId && c.runnerId === runnerId)) setCheckinRow(db, runId, runnerId, true);
      }
      return ok(this.withExtras(db, run));
    });
  }

  async setVouch(runId: string, fromId: string, toId: string, on: boolean) {
    return this.update((db) => {
      if (!on) {
        db.vouches = db.vouches.filter((v) => !(v.from === fromId && v.to === toId));
        return ok(null);
      }
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (new Date(run.startsAt) > new Date()) return ERR.notStarted();
      if (fromId === toId) return ERR.selfVouch();
      const present = db.checkins.some((c) => c.runId === runId && c.runnerId === fromId && c.present);
      if (!present || !wasThere(run, fromId) || !wasThere(run, toId)) return ERR.vouchNotThere();
      if (!db.vouches.some((v) => v.from === fromId && v.to === toId)) db.vouches.push({ from: fromId, to: toId, runId, at: new Date().toISOString() });
      return ok(null);
    });
  }

  async vouchedBy(runnerId: string) {
    return this.read().vouches.filter((v) => v.from === runnerId).map((v) => v.to);
  }

  async addClubRoute(runnerId: string, input: ClubRouteInput) {
    return this.update((db) => {
      if (!db.runners.some((r) => r.id === runnerId)) return ERR.noProfile();
      const route: ClubRoute = { id: newId("pr"), ...compact(input), authorId: runnerId, createdAt: new Date().toISOString() };
      db.clubRoutes.push(route);
      return ok(route);
    });
  }

  async listClubRoutes() {
    return [...this.read().clubRoutes].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  }

  async getClubRoute(id: string) {
    return this.read().clubRoutes.find((r) => r.id === id) ?? null;
  }

  async deleteClubRoute(id: string, runnerId: string) {
    return this.update((db) => {
      const route = db.clubRoutes.find((r) => r.id === id);
      if (!route) return ERR.routeNotFound();
      if (route.authorId !== runnerId) return ERR.notRouteAuthor();
      db.clubRoutes = db.clubRoutes.filter((r) => r.id !== id);
      for (const r of db.runs) if (r.routeId === id) delete r.routeId;
      return ok(null);
    });
  }

  async setPaceGroup(runId: string, runnerId: string, pace: number) {
    return this.update((db) => {
      const run = db.runs.find((r) => r.id === runId);
      if (!run) return ERR.runNotFound();
      if (new Date(run.startsAt) < new Date()) return ERR.started();
      if (!run.participants.includes(runnerId)) return ERR.joinFirst();
      if (!(run.paceGroups ?? []).includes(pace)) return ERR.badPaceGroup();
      run.paceChoices = [...(run.paceChoices ?? []).filter((c) => c.runnerId !== runnerId), { runnerId, pace }];
      return ok(this.withExtras(db, run));
    });
  }

  async setMessageReaction(messageId: string, runnerId: string, emoji: string, on: boolean) {
    return this.update((db) => {
      const group = db.groupMessages.find((m) => m.id === messageId);
      const run = group ? undefined : db.runs.find((r) => r.messages.some((m) => m.id === messageId));
      if (!group && !run) return ERR.messageNotFound();
      const allowed = group
        ? db.groupMembers.some((m) => m.zoneId === group.zoneId && m.runnerId === runnerId)
        : run!.participants.includes(runnerId) || run!.organizerId === runnerId;
      if (!allowed) return ERR.cantReact();
      db.messageReactions = db.messageReactions.filter((r) => !(r.messageId === messageId && r.runnerId === runnerId && r.emoji === emoji));
      if (on) db.messageReactions.push({ messageId, runnerId, emoji, at: new Date().toISOString() });
      return ok(null);
    });
  }

  async takeFollowups(from: Date, to: Date) {
    return this.update((db) => {
      const due = db.runs.filter((r) => {
        const t = new Date(r.startsAt);
        return t >= from && t < to && !db.followedUp.includes(r.id);
      });
      db.followedUp.push(...due.map((r) => r.id));
      return due.map((r) => this.withExtras(db, structuredClone(r)));
    });
  }

  async pastRunsOf(runnerId: string) {
    const db = this.read();
    const now = new Date();
    return db.runs
      .filter((r) => new Date(r.startsAt) <= now && r.participants.includes(runnerId))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map((r) => this.withExtras(db, { ...r, messages: [] }));
  }

  async setInvitedBy(runnerId: string, inviterId: string) {
    this.update((db) => {
      if (runnerId === inviterId || db.invitedBy[runnerId]) return;
      if (!db.runners.some((r) => r.id === inviterId) || !db.runners.some((r) => r.id === runnerId)) return;
      db.invitedBy[runnerId] = inviterId;
    });
  }

  async invitedCount(runnerId: string) {
    const db = this.read();
    return Object.entries(db.invitedBy).filter(([who, by]) => by === runnerId && db.runners.some((r) => r.id === who)).length;
  }

  async isDemoRunner(runnerId: string) {
    const db = this.read();
    return db.runners.some((r) => r.id === runnerId) && !db.accounts.some((a) => a.runnerId === runnerId);
  }
}

function setCheckinRow(db: FileDb, runId: string, runnerId: string, present: boolean) {
  db.checkins = db.checkins.filter((c) => !(c.runId === runId && c.runnerId === runnerId));
  db.checkins.push({ runId, runnerId, present, at: new Date().toISOString() });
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
  db.runs = [...db.runs.filter((r) => !r.id.startsWith("demo-")), ...seed.runs.map(({ cheers: _c, photos: _p, checkins: _k, reactions: _r, homeSafe: _h, ...r }) => r)];
  db.home = [
    ...db.home.filter((h) => !h.runId.startsWith("demo-")),
    ...seed.runs.flatMap((r) => (r.homeSafe ?? []).map((runnerId) => ({ runId: r.id, runnerId, at: r.startsAt }))),
  ];
  const seedIds = new Set(seed.runners.map((r) => r.id));
  db.events = [...db.events.filter((e) => !e.id.startsWith("demo-")), ...(seed.events ?? [])];
  db.raceGoers = [
    ...db.raceGoers.filter((g) => !seedIds.has(g.runnerId)),
    ...(seed.raceGoers ?? []).map((g) => ({ ...g, at: new Date().toISOString() })),
  ];
  db.vouches = [
    ...db.vouches.filter((v) => !(seedIds.has(v.from) && seedIds.has(v.to))),
    ...(seed.vouches ?? []).map((v) => ({ ...v, at: new Date().toISOString() })),
  ];
  db.cheers = [
    ...db.cheers.filter((c) => !c.runId.startsWith("demo-")),
    ...seed.runs.flatMap((r) => (r.cheers ?? []).map((c) => ({ runId: r.id, ...c, at: r.startsAt }))),
  ];
  db.runPhotos = db.runPhotos.filter((p) => !p.runId.startsWith("demo-"));
  db.checkins = [
    ...db.checkins.filter((c) => !c.runId.startsWith("demo-")),
    ...seed.runs.flatMap((r) => (r.checkins ?? []).map((c) => ({ runId: r.id, ...c, at: r.startsAt }))),
  ];
  db.reactions = [
    ...db.reactions.filter((r) => !r.runId.startsWith("demo-")),
    ...seed.runs.flatMap((r) => (r.reactions ?? []).flatMap((x) => x.by.map((runnerId) => ({ runId: r.id, runnerId, emoji: x.emoji, at: r.startsAt })))),
  ];
  for (const r of seed.runners) joinGroup(db, r.neighborhood, r.id);
  db.groupMessages = [...db.groupMessages.filter((m) => !m.id.startsWith("demo-")), ...(seed.groupMessages ?? [])];
  for (const m of seed.groupMessages ?? []) joinGroup(db, m.zoneId, m.authorId);
  db.clubRoutes = [...db.clubRoutes.filter((r) => !r.id.startsWith("demo-")), ...(seed.clubRoutes ?? [])];
}

/** Toglie i campi vuoti o falsi, per non salvare null/false inutili nel file. */
function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== false && v !== "")) as T;
}
