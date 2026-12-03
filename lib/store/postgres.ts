import postgres from "postgres";
import {
  DEFAULT_NOTIFY,
  type Activity,
  type ActivitySource,
  type Checkin,
  type PaceChoice,
  type ClubRoute,
  type ClubEvent,
  type EventKind,
  type Reaction,
  type Cheer,
  type Db,
  type GroupDetail,
  type GroupMessage,
  type GroupSummary,
  type Message,
  type NotifyPrefs,
  type PushSub,
  type Run,
  type Runner,
  type RunPhoto,
  type RunType,
} from "../types";
import type { RunInput, RunnerInput } from "../validate";
import { groupReactions } from "../reactions";
import { DUPLICATE_MS, LINK_AFTER_MS, LINK_BEFORE_MS, matchRun, type ActivityInput } from "../activity";
import type { ClubRouteInput } from "../routes";
import type { EventInput } from "../events";
import { homeWindowOpen, isEveningRun } from "../safehome";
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
  type StoreResult,
} from "./types";

type Sql = postgres.Sql | postgres.TransactionSql;
type Row = Record<string, unknown>;

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v));
const opt = (v: unknown) => (v == null ? undefined : String(v));

function toRunner(r: Row): Runner {
  return {
    id: String(r.id),
    name: String(r.name),
    easyPace: Number(r.easyPace),
    marathonPace: Number(r.marathonPace),
    neighborhood: String(r.neighborhood),
    dreamId: opt(r.dreamId),
    gender: (opt(r.gender) as Runner["gender"]) ?? undefined,
    goalRace: opt(r.goalRace),
    bio: opt(r.bio),
    avatarVersion: r.avatarUpdatedAt ? String(new Date(iso(r.avatarUpdatedAt)).getTime()) : undefined,
    createdAt: iso(r.createdAt),
  };
}

/** Colonne del profilo, senza la foto (che può essere pesante). */
const RUNNER_COLS = "id, name, easy_pace, marathon_pace, neighborhood, dream_id, goal_race, bio, gender, avatar_updated_at, created_at";

const toGroupMessage = (m: Row): GroupMessage => ({
  id: String(m.id),
  zoneId: String(m.zoneId),
  authorId: String(m.authorId),
  text: String(m.text),
  at: iso(m.at),
});

function toRun(r: Row, participants: string[], messages: Message[], waitlist: string[], cheers: Cheer[] = [], photos: RunPhoto[] = [], checkins: Checkin[] = [], reactions: Reaction[] = [], paceChoices: PaceChoice[] = [], homeSafe: string[] = []): Run {
  const paceGroups = Array.isArray(r.paceGroups) && r.paceGroups.length ? (r.paceGroups as unknown[]).map(Number) : undefined;
  return {
    id: String(r.id),
    title: String(r.title),
    type: r.type as RunType,
    startsAt: iso(r.startsAt),
    meetingPoint: String(r.meetingPoint),
    distanceKm: Number(r.distanceKm),
    paceMin: Number(r.paceMin),
    paceMax: Number(r.paceMax),
    maxParticipants: Number(r.maxParticipants),
    organizerId: String(r.organizerId),
    description: opt(r.description),
    forRace: opt(r.forRace),
    womenOnly: r.womenOnly ? true : undefined,
    beginner: r.beginner ? true : undefined,
    noDrop: r.noDrop ? true : undefined,
    sweeperId: opt(r.sweeperId),
    meetingDetail: opt(r.meetingDetail),
    seriesId: opt(r.seriesId),
    routeId: opt(r.routeId),
    waitlist: waitlist.length ? waitlist : undefined,
    cheers: cheers.length ? cheers : undefined,
    photos: photos.length ? photos : undefined,
    checkins: checkins.length ? checkins : undefined,
    reactions: reactions.length ? reactions : undefined,
    homeSafe: homeSafe.length ? homeSafe : undefined,
    paceGroups,
    paceChoices: paceGroups && paceChoices.length ? paceChoices : undefined,
    createdAt: iso(r.createdAt),
    participants,
    messages,
  };
}

const toClubRoute = (r: Row): ClubRoute => ({
  id: String(r.id),
  name: String(r.name),
  authorId: String(r.authorId),
  meetingPoint: String(r.meetingPoint),
  distanceKm: Number(r.distanceKm),
  elevationGain: r.elevationGain == null ? undefined : Number(r.elevationGain),
  route: (typeof r.route === "string" ? JSON.parse(r.route) : r.route) as [number, number][],
  createdAt: iso(r.createdAt),
});

const toEvent = (e: Row, goers: string[]): ClubEvent => ({
  id: String(e.id),
  kind: e.kind as EventKind,
  title: String(e.title),
  startsAt: iso(e.startsAt),
  place: String(e.place),
  description: opt(e.description),
  organizerId: String(e.organizerId),
  raceId: opt(e.raceId),
  goers,
  createdAt: iso(e.createdAt),
});

const toActivity = (a: Row): Activity => ({
  id: String(a.id),
  runnerId: String(a.runnerId),
  source: a.source as ActivitySource,
  externalId: opt(a.externalId),
  startedAt: iso(a.startedAt),
  distanceKm: Number(a.distanceKm),
  durationSec: Number(a.durationSec),
  elevationGain: a.elevationGain == null ? undefined : Number(a.elevationGain),
  route: (typeof a.route === "string" ? JSON.parse(a.route) : a.route) as [number, number][],
  runId: opt(a.runId),
  createdAt: iso(a.createdAt),
});

const withReactions = <M extends { id: string }>(m: M, map: Map<string, Reaction[]>): M => {
  const reactions = map.get(m.id);
  return reactions?.length ? { ...m, reactions } : m;
};

const toAccount = (a: Row): Account => ({
  id: String(a.id),
  email: String(a.email),
  runnerId: opt(a.runnerId),
  createdAt: iso(a.createdAt),
});

const toMessage = (m: Row): Message => ({
  id: String(m.id),
  authorId: String(m.authorId),
  text: String(m.text),
  at: iso(m.at),
});

/**
 * Archivio Postgres. Funziona con qualsiasi Postgres; con Supabase usare la
 * stringa di connessione del "Transaction pooler" (porta 6543).
 */
export class PostgresStore implements Store {
  readonly sql: postgres.Sql;

  constructor(url: string) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    this.sql = postgres(url, {
      // Il pooler di Supabase in modalità transazione non supporta i prepared statement.
      prepare: false,
      ssl: local ? false : "require",
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      idle_timeout: 20,
      transform: { ...postgres.camel, undefined: null },
    });
  }

  private async runsWithDetails(sql: Sql, rows: Row[]): Promise<Run[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => String(r.id));
    const parts = await sql`
      select run_id, runner_id from run_participants
      where run_id in ${sql(ids)} order by joined_at, runner_id`;
    const msgs = await sql`
      select id, run_id, author_id, text, at from messages
      where run_id in ${sql(ids)}
        and (select count(*) from message_reports r where r.message_id = messages.id) < ${REPORT_HIDE_THRESHOLD}
      order by at, id`;
    const waits = await sql`
      select run_id, runner_id from run_waitlist where run_id in ${sql(ids)} order by added_at, runner_id`;
    const cheers = await sql`select run_id, from_id, to_id from run_cheers where run_id in ${sql(ids)} order by at`;
    const photos = await sql`select id, run_id, author_id, at from run_photos where run_id in ${sql(ids)} order by at, id`;
    const checkins = await this.checkinsOf(sql, ids);
    const reacts = await sql`select run_id, runner_id, emoji from run_reactions where run_id in ${sql(ids)} order by at, runner_id`;
    const msgReacts = await this.messageReactionsOf(sql, msgs.map((m) => String(m.id)));
    const choices = await sql`select run_id, runner_id, pace from run_pace_choices where run_id in ${sql(ids)} order by runner_id`;
    const home = await sql`select run_id, runner_id from run_home where run_id in ${sql(ids)} order by at, runner_id`;
    return rows.map((r) =>
      toRun(
        r,
        parts.filter((p) => p.runId === r.id).map((p) => String(p.runnerId)),
        msgs.filter((m) => m.runId === r.id).map((m) => withReactions(toMessage(m), msgReacts)),
        waits.filter((w) => w.runId === r.id).map((w) => String(w.runnerId)),
        cheers.filter((c) => c.runId === r.id).map((c) => ({ from: String(c.fromId), to: String(c.toId) })),
        photos.filter((p) => p.runId === r.id).map((p) => ({ id: String(p.id), authorId: String(p.authorId), at: iso(p.at) })),
        checkins.get(String(r.id)),
        groupReactions(reacts.filter((x) => x.runId === r.id).map((x) => ({ runnerId: String(x.runnerId), emoji: String(x.emoji) }))),
        choices.filter((c) => c.runId === r.id).map((c) => ({ runnerId: String(c.runnerId), pace: Number(c.pace) })),
        home.filter((h) => h.runId === r.id).map((h) => String(h.runnerId)),
      ),
    );
  }

  private async messageReactionsOf(sql: Sql, ids: string[]): Promise<Map<string, Reaction[]>> {
    const out = new Map<string, Reaction[]>();
    if (!ids.length) return out;
    const rows = await sql`select message_id, runner_id, emoji from message_reactions where message_id in ${sql(ids)} order by at, runner_id`;
    for (const id of new Set(rows.map((r) => String(r.messageId)))) {
      out.set(id, groupReactions(rows.filter((r) => r.messageId === id).map((r) => ({ runnerId: String(r.runnerId), emoji: String(r.emoji) }))));
    }
    return out;
  }

  private async checkinsOf(sql: Sql, ids: string[]): Promise<Map<string, Checkin[]>> {
    const rows = await sql`select run_id, runner_id, present from run_checkins where run_id in ${sql(ids)} order by at, runner_id`;
    const out = new Map<string, Checkin[]>();
    for (const c of rows) {
      const list = out.get(String(c.runId)) ?? [];
      list.push({ runnerId: String(c.runnerId), present: Boolean(c.present) });
      out.set(String(c.runId), list);
    }
    return out;
  }

  private async loadRun(sql: Sql, id: string): Promise<Run> {
    const rows = await sql`select * from runs where id = ${id}`;
    return (await this.runsWithDetails(sql, rows))[0];
  }

  async getState(): Promise<Db> {
    const runners = await this.sql`select ${this.sql.unsafe(RUNNER_COLS)} from runners order by created_at, id`;
    // Le uscite dell'ultima settimana restano visibili, per i link condivisi.
    const runs = await this.sql`
      select * from runs where starts_at > now() - interval '7 days' order by starts_at`;
    const received = await this.sql`select to_id, count(*)::int as n from run_cheers group by to_id`;
    const byRunner = new Map(received.map((c) => [String(c.toId), Number(c.n)]));
    const vouched = await this.sql`select to_id, count(*)::int as n from vouches group by to_id`;
    const vouchesOf = new Map(vouched.map((v) => [String(v.toId), Number(v.n)]));
    return {
      runners: runners.map((r) => {
        const runner = toRunner(r);
        const n = byRunner.get(runner.id);
        const v = vouchesOf.get(runner.id);
        return { ...runner, ...(n ? { cheersReceived: n } : {}), ...(v ? { vouches: v } : {}) };
      }),
      runs: await this.runsWithDetails(this.sql, runs),
      events: await this.eventsWithGoers(this.sql, await this.sql`select * from club_events where starts_at > now() - interval '7 days' order by starts_at, id`),
      raceGoers: (await this.sql`select race_id, runner_id, distance_km, target_sec from race_goers order by at, runner_id`).map((g) => ({
        raceId: String(g.raceId),
        runnerId: String(g.runnerId),
        distanceKm: Number(g.distanceKm),
        ...(g.targetSec == null ? {} : { targetSec: Number(g.targetSec) }),
      })),
    };
  }

  private async eventsWithGoers(sql: Sql, rows: Row[]): Promise<ClubEvent[]> {
    if (!rows.length) return [];
    const goers = await sql`select event_id, runner_id from event_goers where event_id in ${sql(rows.map((r) => String(r.id)))} order by at, runner_id`;
    return rows.map((e) => toEvent(e, goers.filter((g) => g.eventId === e.id).map((g) => String(g.runnerId))));
  }

  async createEvent(organizerId: string, input: EventInput): Promise<StoreResult<ClubEvent>> {
    return this.sql.begin(async (tx) => {
      const [runner] = await tx`select id from runners where id = ${organizerId}`;
      if (!runner) return ERR.noProfile();
      const [row] = await tx`insert into club_events ${tx({ id: newId("e"), ...input, organizerId })} returning *`;
      await tx`insert into event_goers ${tx({ eventId: row.id, runnerId: organizerId })}`;
      return ok((await this.eventsWithGoers(tx, [row]))[0]);
    }) as Promise<StoreResult<ClubEvent>>;
  }

  async getEvent(id: string): Promise<ClubEvent | null> {
    const rows = await this.sql`select * from club_events where id = ${id}`;
    return (await this.eventsWithGoers(this.sql, rows))[0] ?? null;
  }

  async setEventGoing(eventId: string, runnerId: string, going: boolean): Promise<StoreResult<ClubEvent>> {
    return this.sql.begin(async (tx) => {
      const [e] = await tx`select * from club_events where id = ${eventId}`;
      if (!e) return ERR.eventNotFound();
      const [runner] = await tx`select id from runners where id = ${runnerId}`;
      if (!runner) return ERR.noProfile();
      if (new Date(e.startsAt) < new Date()) return ERR.eventStarted();
      if (!going && e.organizerId === runnerId) return ERR.organizerLeaveEvent();
      if (going) await tx`insert into event_goers ${tx({ eventId, runnerId })} on conflict do nothing`;
      else await tx`delete from event_goers where event_id = ${eventId} and runner_id = ${runnerId}`;
      return ok((await this.eventsWithGoers(tx, [e]))[0]);
    }) as Promise<StoreResult<ClubEvent>>;
  }

  async deleteEvent(eventId: string, runnerId: string): Promise<StoreResult<ClubEvent>> {
    return this.sql.begin(async (tx) => {
      const [e] = await tx`select * from club_events where id = ${eventId}`;
      if (!e) return ERR.eventNotFound();
      if (e.organizerId !== runnerId) return ERR.notEventOrganizer();
      const event = (await this.eventsWithGoers(tx, [e]))[0];
      await tx`delete from club_events where id = ${eventId}`;
      return ok(event);
    }) as Promise<StoreResult<ClubEvent>>;
  }

  async setRaceGoing(raceId: string, runnerId: string, going: boolean, distanceKm?: number, targetSec?: number): Promise<StoreResult<null>> {
    const [runner] = await this.sql`select id from runners where id = ${runnerId}`;
    if (!runner) return ERR.noProfile();
    if (going && distanceKm) {
      await this.sql`insert into race_goers ${this.sql({ raceId, runnerId, distanceKm, targetSec: targetSec ?? null })}
        on conflict (race_id, runner_id) do update set distance_km = excluded.distance_km, target_sec = excluded.target_sec`;
    } else await this.sql`delete from race_goers where race_id = ${raceId} and runner_id = ${runnerId}`;
    return ok(null);
  }

  // --- Applausi, foto delle uscite, sfida del mese ---

  async setCheer(runId: string, fromId: string, toId: string, on: boolean): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const [row] = await tx`select id from runs where id = ${runId}`;
      if (!row) return ERR.runNotFound();
      const run = await this.loadRun(tx, runId);
      if (new Date(run.startsAt) > new Date()) return ERR.notStarted();
      if (fromId === toId) return ERR.selfCheer();
      if (!wasThere(run, fromId) || !wasThere(run, toId)) return ERR.notThere();
      if (on) await tx`insert into run_cheers ${tx({ runId, fromId, toId })} on conflict do nothing`;
      else await tx`delete from run_cheers where run_id = ${runId} and from_id = ${fromId} and to_id = ${toId}`;
      return ok(await this.loadRun(tx, runId));
    });
  }

  async addRunPhoto(runId: string, runnerId: string, dataUrl: string): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const [row] = await tx`select id from runs where id = ${runId} for update`;
      if (!row) return ERR.runNotFound();
      const run = await this.loadRun(tx, runId);
      if (new Date(run.startsAt) > new Date()) return ERR.notStarted();
      if (!wasThere(run, runnerId)) return ERR.notThere();
      const [{ n }] = await tx`select count(*)::int as n from run_photos where run_id = ${runId} and author_id = ${runnerId}`;
      if (Number(n) >= MAX_PHOTOS_EACH) return ERR.tooManyPhotos();
      await tx`insert into run_photos ${tx({ id: newId("p"), runId, authorId: runnerId, data: dataUrl })}`;
      return ok(await this.loadRun(tx, runId));
    });
  }

  async deleteRunPhoto(runId: string, photoId: string, runnerId: string): Promise<StoreResult<null>> {
    const [photo] = await this.sql`
      select p.author_id, r.organizer_id from run_photos p join runs r on r.id = p.run_id
      where p.id = ${photoId} and p.run_id = ${runId}`;
    if (!photo) return ERR.photoNotFound();
    if (photo.authorId !== runnerId && photo.organizerId !== runnerId) return ERR.notPhotoOwner();
    await this.sql`delete from run_photos where id = ${photoId}`;
    return ok(null);
  }

  async getRunPhoto(photoId: string) {
    const [row] = await this.sql`select run_id, data from run_photos where id = ${photoId}`;
    return row ? { runId: String(row.runId), data: String(row.data) } : null;
  }

  async runsBetween(from: Date, to: Date): Promise<Run[]> {
    const rows = await this.sql`
      select * from runs where starts_at >= ${from} and starts_at < ${to} and starts_at <= now() order by starts_at`;
    if (rows.length === 0) return [];
    const ids = rows.map((r) => String(r.id));
    const parts = await this.sql`
      select run_id, runner_id from run_participants where run_id in ${this.sql(ids)} order by joined_at, runner_id`;
    const checkins = await this.checkinsOf(this.sql, ids);
    return rows.map((r) => toRun(r, parts.filter((p) => p.runId === r.id).map((p) => String(p.runnerId)), [], [], [], [], checkins.get(String(r.id))));
  }

  // --- Tracking: "c'ero" e corse registrate ---

  async setCheckin(runId: string, runnerId: string, present: boolean): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const run = await this.loadRun(tx, runId);
      if (!run) return ERR.runNotFound();
      if (new Date(run.startsAt) > new Date()) return ERR.notStarted();
      if (!wasThere(run, runnerId)) return ERR.notJoined();
      await tx`insert into run_checkins ${tx({ runId, runnerId, present })}
        on conflict (run_id, runner_id) do update set present = excluded.present, at = now()`;
      return ok(await this.loadRun(tx, runId));
    });
  }

  async addActivity(runnerId: string, input: ActivityInput): Promise<StoreResult<Activity>> {
    return this.sql.begin(async (tx) => {
      // Una corsa alla volta per runner: evita doppioni se arrivano due caricamenti insieme.
      await tx`select id from runners where id = ${runnerId} for update`;
      const t = new Date(input.startedAt);
      const [dup] = await tx`
        select id from activities where runner_id = ${runnerId} and (
          abs(extract(epoch from (started_at - ${t}::timestamptz))) * 1000 < ${DUPLICATE_MS}
          or (${input.externalId ?? null}::text is not null and source = ${input.source} and external_id = ${input.externalId ?? null}))`;
      if (dup) return ERR.duplicateActivity();
      const near = await tx`
        select r.* from runs r join run_participants p on p.run_id = r.id and p.runner_id = ${runnerId}
        where r.starts_at between ${new Date(t.getTime() - LINK_AFTER_MS)} and ${new Date(t.getTime() + LINK_BEFORE_MS)}`;
      const run = matchRun(await this.runsWithDetails(tx, near), runnerId, input.startedAt);
      const row = {
        id: newId("a"),
        runnerId,
        source: input.source,
        externalId: input.externalId,
        startedAt: t,
        distanceKm: input.distanceKm,
        durationSec: input.durationSec,
        elevationGain: input.elevationGain,
        route: tx.json(input.route),
        runId: run?.id,
      };
      const [saved] = await tx`insert into activities ${tx(row)} returning *`;
      if (run) {
        await tx`insert into run_checkins ${tx({ runId: run.id, runnerId, present: true })}
          on conflict (run_id, runner_id) do update set present = true, at = now()`;
      }
      return ok(toActivity(saved));
    });
  }

  async listActivities(runnerId: string): Promise<Activity[]> {
    const rows = await this.sql`select * from activities where runner_id = ${runnerId} order by started_at desc`;
    return rows.map(toActivity);
  }

  async deleteActivity(runnerId: string, activityId: string): Promise<StoreResult<null>> {
    const rows = await this.sql`delete from activities where id = ${activityId} and runner_id = ${runnerId} returning id`;
    return rows.length ? ok(null) : ERR.activityNotFound();
  }

  async getRun(id: string): Promise<Run | null> {
    return (await this.loadRun(this.sql, id)) ?? null;
  }

  async getRunner(id: string): Promise<Runner | null> {
    const [row] = await this.sql`select ${this.sql.unsafe(RUNNER_COLS)} from runners where id = ${id}`;
    return row ? toRunner(row) : null;
  }

  async saveRunner(id: string | undefined, raw: RunnerInput, accountId?: string): Promise<Runner> {
    const input = runnerFields(raw);
    return this.sql.begin(async (tx) => {
      if (id) {
        const [before] = await tx`select neighborhood from runners where id = ${id}`;
        if (before) {
          const [row] = await tx`update runners set ${tx(input)} where id = ${id}
            returning ${tx.unsafe(RUNNER_COLS)}`;
          // Cambiando zona si entra nel gruppo della nuova zona.
          if (before.neighborhood !== input.neighborhood) await joinGroup(tx, input.neighborhood, id);
          return toRunner(row);
        }
      }
      const [row] = await tx`insert into runners ${tx({ id: newId("u"), ...input })} returning ${tx.unsafe(RUNNER_COLS)}`;
      await joinGroup(tx, input.neighborhood, String(row.id));
      if (accountId) await tx`update accounts set runner_id = ${row.id} where id = ${accountId}`;
      return toRunner(row);
    }) as Promise<Runner>;
  }

  async createRun(organizerId: string, input: RunInput): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const [organizer] = await tx`select id, gender from runners where id = ${organizerId}`;
      if (!organizer) return ERR.noProfile();
      if (input.womenOnly && organizer.gender !== "donna") return ERR.womenOnlyCreate();
      const { repeatWeeks, ...fields } = input;
      if (fields.routeId) {
        const [route] = await tx`select id from club_routes where id = ${fields.routeId}`;
        if (!route) delete fields.routeId;
      }
      const dates = weeklyDates(fields.startsAt, repeatWeeks ?? 0);
      const firstId = newId("r");
      for (const [i, startsAt] of dates.entries()) {
        const id = i === 0 ? firstId : newId("r");
        const seriesId = dates.length > 1 ? firstId : undefined;
        await tx`insert into runs ${tx({ id, ...fields, startsAt, seriesId, organizerId })}`;
        await tx`insert into run_participants (run_id, runner_id) values (${id}, ${organizerId})`;
      }
      return ok(await this.loadRun(tx, firstId));
    }) as Promise<StoreResult<Run>>;
  }

  async deleteRun(runId: string, runnerId: string, scope: "one" | "series" = "one"): Promise<StoreResult<Run[]>> {
    return this.sql.begin(async (tx) => {
      const [run] = await tx`select organizer_id, series_id, starts_at from runs where id = ${runId}`;
      if (!run) return ERR.runNotFound();
      if (run.organizerId !== runnerId) return ERR.notOrganizer();
      const rows =
        scope === "series" && run.seriesId
          ? await tx`select * from runs where series_id = ${run.seriesId} and starts_at >= ${run.startsAt} order by starts_at`
          : await tx`select * from runs where id = ${runId}`;
      const gone = await this.runsWithDetails(tx, rows);
      await tx`delete from runs where id in ${tx(gone.map((r) => r.id))}`;
      return ok(gone);
    }) as Promise<StoreResult<Run[]>>;
  }

  async setParticipation(runId: string, runnerId: string, action: Participation): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      // Blocca la riga: due iscrizioni simultanee non possono superare i posti.
      const [run] = await tx`select * from runs where id = ${runId} for update`;
      if (!run) return ERR.runNotFound();
      const [runner] = await tx`select id, gender from runners where id = ${runnerId}`;
      if (!runner) return ERR.noProfile();
      if (new Date(iso(run.startsAt)) < new Date()) return ERR.started();

      if (action === "leave") {
        if (run.organizerId === runnerId) return ERR.organizerLeave();
        const left = await tx`delete from run_participants where run_id = ${runId} and runner_id = ${runnerId} returning 1`;
        await tx`delete from run_waitlist where run_id = ${runId} and runner_id = ${runnerId}`;
        await tx`update runs set sweeper_id = null where id = ${runId} and sweeper_id = ${runnerId}`;
        if (left.length) {
          // Si è liberato un posto: entra il primo della lista d'attesa.
          const [next] = await tx`
            delete from run_waitlist where run_id = ${runId} and runner_id = (
              select runner_id from run_waitlist where run_id = ${runId} order by added_at, runner_id limit 1)
            returning runner_id`;
          if (next) await tx`insert into run_participants (run_id, runner_id) values (${runId}, ${next.runnerId})`;
        }
        return ok(await this.loadRun(tx, runId));
      }

      const [{ count, mine }] = await tx`
        select count(*)::int as count, bool_or(runner_id = ${runnerId}) as mine
        from run_participants where run_id = ${runId}`;
      if (mine) return ok(await this.loadRun(tx, runId));
      if (run.womenOnly && runner.gender !== "donna") return ERR.womenOnly();
      const [blockedBy] = await tx`
        select 1 from blocks where blocker_id = ${run.organizerId} and blocked_id = ${runnerId}`;
      if (blockedBy) return ERR.blockedByOrganizer();
      const full = count >= Number(run.maxParticipants);
      if (action === "wait") {
        if (!full) return ERR.notFull();
        await tx`insert into run_waitlist (run_id, runner_id) values (${runId}, ${runnerId}) on conflict do nothing`;
        return ok(await this.loadRun(tx, runId));
      }
      if (full) return ERR.full();
      await tx`insert into run_participants (run_id, runner_id) values (${runId}, ${runnerId})`;
      await tx`delete from run_waitlist where run_id = ${runId} and runner_id = ${runnerId}`;
      return ok(await this.loadRun(tx, runId));
    }) as Promise<StoreResult<Run>>;
  }

  async addMessage(runId: string, runnerId: string, text: string): Promise<StoreResult<Run>> {
    const [run] = await this.sql`select id from runs where id = ${runId}`;
    if (!run) return ERR.runNotFound();
    const [member] = await this.sql`
      select 1 from run_participants where run_id = ${runId} and runner_id = ${runnerId}`;
    if (!member) return ERR.notParticipant();
    await this.sql`insert into messages ${this.sql({ id: newId("m"), runId, authorId: runnerId, text })}`;
    return ok(await this.loadRun(this.sql, runId));
  }

  async seed(db: Db): Promise<void> {
    await this.sql.begin(async (tx) => {
      for (const r of db.runners) {
        const row = {
          id: r.id,
          name: r.name,
          easyPace: r.easyPace,
          marathonPace: r.marathonPace,
          neighborhood: r.neighborhood,
          dreamId: r.dreamId,
          goalRace: r.goalRace,
          bio: r.bio,
          gender: r.gender,
        };
        await tx`insert into runners ${tx(row)}
          on conflict (id) do update set ${tx(row, "name", "easyPace", "marathonPace", "neighborhood", "dreamId", "goalRace", "bio", "gender")}`;
      }
      await tx`delete from runs where id like 'demo-%'`;
      await tx`delete from club_routes where id like 'demo-%'`;
      for (const r of db.clubRoutes ?? []) {
        const { route, ...cols } = r;
        await tx`insert into club_routes ${tx({ ...cols, route: tx.json(route) })}`;
      }
      for (const run of db.runs) {
        const { participants, messages, waitlist, cheers, checkins, reactions, paceChoices, homeSafe, photos: _p, photoCount: _pc, hasMeetingDetail: _h, ...cols } = run;
        await tx`insert into runs ${tx(cols)}`;
        for (const [i, w] of (waitlist ?? []).entries()) {
          const addedAt = new Date(new Date(run.createdAt).getTime() + i * 1000);
          await tx`insert into run_waitlist ${tx({ runId: run.id, runnerId: w, addedAt })}`;
        }
        for (const [i, p] of participants.entries()) {
          const joinedAt = new Date(new Date(run.createdAt).getTime() + i * 1000);
          await tx`insert into run_participants ${tx({ runId: run.id, runnerId: p, joinedAt })}`;
        }
        for (const m of messages) {
          await tx`insert into messages ${tx({ id: m.id, runId: run.id, authorId: m.authorId, text: m.text, at: m.at })}`;
        }
        for (const x of reactions ?? []) {
          for (const [i, by] of x.by.entries()) {
            const at = new Date(new Date(run.startsAt).getTime() + i * 1000);
            await tx`insert into run_reactions ${tx({ runId: run.id, runnerId: by, emoji: x.emoji, at })}`;
          }
        }
        for (const h of homeSafe ?? []) {
          await tx`insert into run_home ${tx({ runId: run.id, runnerId: h, at: run.startsAt })}`;
        }
        for (const c of paceChoices ?? []) {
          await tx`insert into run_pace_choices ${tx({ runId: run.id, runnerId: c.runnerId, pace: c.pace })}`;
        }
        for (const c of checkins ?? []) {
          await tx`insert into run_checkins ${tx({ runId: run.id, runnerId: c.runnerId, present: c.present, at: run.startsAt })}`;
        }
        for (const c of cheers ?? []) {
          await tx`insert into run_cheers ${tx({ runId: run.id, fromId: c.from, toId: c.to, at: run.startsAt })}`;
        }
      }
      const seedIds = db.runners.map((r) => r.id);
      await tx`delete from vouches where from_id in ${tx(seedIds)} and to_id in ${tx(seedIds)}`;
      for (const v of db.vouches ?? []) await tx`insert into vouches ${tx({ fromId: v.from, toId: v.to, runId: v.runId })}`;
      await tx`delete from club_events where id like 'demo-%'`;
      for (const e of db.events ?? []) {
        const { goers, ...cols } = e;
        await tx`insert into club_events ${tx(cols)}`;
        for (const [i, g] of goers.entries()) {
          await tx`insert into event_goers ${tx({ eventId: e.id, runnerId: g, at: new Date(new Date(e.createdAt).getTime() + i * 1000) })}`;
        }
      }
      await tx`delete from race_goers where runner_id in ${tx(seedIds)}`;
      for (const g of db.raceGoers ?? []) await tx`insert into race_goers ${tx({ ...g, targetSec: g.targetSec ?? null })}`;
      for (const r of db.runners) await joinGroup(tx, r.neighborhood, r.id);
      await tx`delete from group_messages where id like 'demo-%'`;
      for (const m of db.groupMessages ?? []) {
        await joinGroup(tx, m.zoneId, m.authorId);
        await tx`insert into group_messages ${tx({ id: m.id, zoneId: m.zoneId, authorId: m.authorId, text: m.text, at: m.at })}`;
      }
    });
  }

  // --- Gruppi di zona ---

  async listGroups(viewerId: string | null): Promise<GroupSummary[]> {
    const rows = await this.sql`
      with zones as (
        select zone_id from group_members union select zone_id from group_messages
      )
      select z.zone_id,
        (select count(*)::int from group_members m where m.zone_id = z.zone_id) as members,
        exists (select 1 from group_members m where m.zone_id = z.zone_id and m.runner_id = ${viewerId}) as is_member,
        last.author_id as last_author, last.text as last_text, last.at as last_at
      from zones z
      left join lateral (
        select g.author_id, g.text, g.at from group_messages g
        where g.zone_id = z.zone_id
          and (select count(*) from message_reports r where r.message_id = g.id) < ${REPORT_HIDE_THRESHOLD}
        order by g.at desc, g.id desc limit 1
      ) last on true`;
    return rows.map((r) => ({
      zoneId: String(r.zoneId),
      members: Number(r.members),
      isMember: !!r.isMember,
      lastMessage: r.isMember && r.lastAt ? { authorId: String(r.lastAuthor), text: String(r.lastText), at: iso(r.lastAt) } : undefined,
    }));
  }

  async getGroup(zoneId: string, viewerId: string | null): Promise<GroupDetail> {
    const members = await this.sql`
      select runner_id from group_members where zone_id = ${zoneId} order by joined_at, runner_id`;
    const ids = members.map((m) => String(m.runnerId));
    const isMember = !!viewerId && ids.includes(viewerId);
    let messages: GroupMessage[] = [];
    if (isMember) {
      const rows = await this.sql`
        select * from (
          select g.* from group_messages g
          where g.zone_id = ${zoneId}
            and (select count(*) from message_reports r where r.message_id = g.id) < ${REPORT_HIDE_THRESHOLD}
            and not exists (select 1 from message_reports r where r.message_id = g.id and r.reporter_id = ${viewerId})
            and not exists (select 1 from blocks b where b.blocker_id = ${viewerId} and b.blocked_id = g.author_id)
          order by g.at desc, g.id desc limit 200
        ) recent order by at, id`;
      const reacts = await this.messageReactionsOf(this.sql, rows.map((m) => String(m.id)));
      messages = rows.map((m) => withReactions(toGroupMessage(m), reacts));
    }
    return { zoneId, members: ids.length, isMember, sampleMembers: ids.slice(0, 5), messages };
  }

  async setGroupMembership(zoneId: string, runnerId: string, action: "join" | "leave"): Promise<StoreResult<null>> {
    const [runner] = await this.sql`select id from runners where id = ${runnerId}`;
    if (!runner) return ERR.noProfile();
    if (action === "join") await joinGroup(this.sql, zoneId, runnerId);
    else await this.sql`delete from group_members where zone_id = ${zoneId} and runner_id = ${runnerId}`;
    return ok(null);
  }

  async addGroupMessage(zoneId: string, runnerId: string, text: string): Promise<StoreResult<GroupMessage>> {
    const [member] = await this.sql`
      select 1 from group_members where zone_id = ${zoneId} and runner_id = ${runnerId}`;
    if (!member) return ERR.notMember();
    const [row] = await this.sql`
      insert into group_messages ${this.sql({ id: newId("g"), zoneId, authorId: runnerId, text })} returning *`;
    return ok(toGroupMessage(row));
  }

  // --- Segnalazioni e blocchi ---

  async reportMessage(messageId: string, reporterId: string, reason: string): Promise<StoreResult<null>> {
    const [msg] = await this.sql`
      select author_id from messages where id = ${messageId}
      union all select author_id from group_messages where id = ${messageId}`;
    if (!msg) return ERR.messageNotFound();
    if (msg.authorId === reporterId) return ERR.ownMessage();
    await this.sql`
      insert into message_reports ${this.sql({ messageId, reporterId, reason })} on conflict do nothing`;
    return ok(null);
  }

  async setBlock(blockerId: string, blockedId: string, block: boolean): Promise<StoreResult<null>> {
    if (blockerId === blockedId) return ERR.selfBlock();
    const [target] = await this.sql`select id from runners where id = ${blockedId}`;
    if (!target) return ERR.runnerNotFound();
    if (block) await this.sql`insert into blocks ${this.sql({ blockerId, blockedId })} on conflict do nothing`;
    else await this.sql`delete from blocks where blocker_id = ${blockerId} and blocked_id = ${blockedId}`;
    return ok(null);
  }

  async reportContent(kind: "runner" | "run", targetId: string, reporterId: string, reason: string): Promise<StoreResult<null>> {
    if (kind === "runner") {
      if (targetId === reporterId) return ERR.ownContent();
      const [r] = await this.sql`select id from runners where id = ${targetId}`;
      if (!r) return ERR.runnerNotFound();
    } else {
      const [run] = await this.sql`select organizer_id from runs where id = ${targetId}`;
      if (!run) return ERR.runNotFound();
      if (run.organizerId === reporterId) return ERR.ownContent();
    }
    await this.sql`
      insert into content_reports ${this.sql({ target: `${kind}:${targetId}`, reporterId, reason })} on conflict do nothing`;
    return ok(null);
  }

  async setSweeper(runId: string, runnerId: string, take: boolean): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const [run] = await tx`select * from runs where id = ${runId} for update`;
      if (!run) return ERR.runNotFound();
      if (!run.noDrop) return ERR.noSweeper();
      const [member] = await tx`select 1 from run_participants where run_id = ${runId} and runner_id = ${runnerId}`;
      if (!member) return ERR.notParticipant();
      if (take) {
        if (run.sweeperId && run.sweeperId !== runnerId) return ERR.sweeperTaken();
        await tx`update runs set sweeper_id = ${runnerId} where id = ${runId}`;
      } else {
        await tx`update runs set sweeper_id = null where id = ${runId} and sweeper_id = ${runnerId}`;
      }
      return ok(await this.loadRun(tx, runId));
    }) as Promise<StoreResult<Run>>;
  }

  async getModeration(runnerId: string) {
    const blocked = await this.sql`select blocked_id from blocks where blocker_id = ${runnerId}`;
    const reported = await this.sql`select message_id from message_reports where reporter_id = ${runnerId}`;
    return { blocked: blocked.map((b) => String(b.blockedId)), reported: reported.map((r) => String(r.messageId)) };
  }

  // --- Foto profilo ---

  async setAvatar(runnerId: string, dataUrl: string | null) {
    await this.sql`
      update runners set avatar = ${dataUrl}, avatar_updated_at = ${dataUrl ? new Date() : null}
      where id = ${runnerId}`;
  }

  async getAvatar(runnerId: string) {
    const [row] = await this.sql`select avatar from runners where id = ${runnerId}`;
    return row?.avatar ? String(row.avatar) : null;
  }

  // --- Accesso ---

  async createLoginToken(email: string, tokenHash: string, expiresAt: Date, minIntervalMs: number) {
    return this.sql.begin(async (tx) => {
      // Serializza le richieste per la stessa email, così il limite di frequenza regge anche in parallelo.
      await tx`select pg_advisory_xact_lock(hashtext(${email}))`;
      await tx`delete from login_tokens where expires_at < now() - interval '1 day'`;
      const [recent] = await tx`
        select 1 from login_tokens
        where email = ${email} and created_at > now() - make_interval(secs => ${minIntervalMs / 1000})`;
      if (recent) return false;
      await tx`insert into login_tokens ${tx({ tokenHash, email, expiresAt })}`;
      return true;
    }) as Promise<boolean>;
  }

  async consumeLoginToken(tokenHash: string) {
    const [row] = await this.sql`
      update login_tokens set used_at = now()
      where token_hash = ${tokenHash} and used_at is null and expires_at > now()
      returning email`;
    return row ? String(row.email) : null;
  }

  async getOrCreateAccount(email: string): Promise<Account> {
    const [row] = await this.sql`
      insert into accounts ${this.sql({ id: newId("a"), email })}
      on conflict (email) do update set email = excluded.email
      returning *`;
    return toAccount(row);
  }

  async createSession(tokenHash: string, who: { accountId?: string; runnerId?: string }, expiresAt: Date) {
    await this.sql`delete from sessions where expires_at < now()`;
    await this.sql`insert into sessions ${this.sql({ tokenHash, accountId: who.accountId, runnerId: who.runnerId, expiresAt })}`;
  }

  async getSession(tokenHash: string): Promise<SessionInfo | null> {
    const [row] = await this.sql`
      select s.account_id, s.runner_id as session_runner_id,
             a.id as a_id, a.email as a_email, a.runner_id as a_runner_id, a.created_at as a_created_at
      from sessions s left join accounts a on a.id = s.account_id
      where s.token_hash = ${tokenHash} and s.expires_at > now()`;
    if (!row) return null;
    if (row.accountId && !row.aId) return null;
    const account = row.aId
      ? toAccount({ id: row.aId, email: row.aEmail, runnerId: row.aRunnerId, createdAt: row.aCreatedAt })
      : null;
    return { account, runnerId: account ? (account.runnerId ?? null) : opt(row.sessionRunnerId) ?? null };
  }

  async deleteSession(tokenHash: string) {
    await this.sql`delete from sessions where token_hash = ${tokenHash}`;
  }

  async deleteAccount(accountId: string) {
    await this.sql.begin(async (tx) => {
      const [account] = await tx`delete from accounts where id = ${accountId} returning email, runner_id`;
      if (!account) return;
      // Le sessioni dell'account se ne vanno con lui (cascade); il profilo (con la foto) porta con sé
      // uscite organizzate, iscrizioni, gruppi, messaggi, segnalazioni fatte e blocchi.
      if (account.runnerId) await tx`delete from runners where id = ${account.runnerId}`;
      await tx`delete from login_tokens where email = ${account.email}`;
    });
  }

  async blockedBy(runnerId: string) {
    const rows = await this.sql`select blocker_id from blocks where blocked_id = ${runnerId}`;
    return rows.map((r) => String(r.blockerId));
  }

  // --- Notifiche push e promemoria ---

  async savePushSubscription(runnerId: string, sub: PushSub) {
    const row = { endpoint: sub.endpoint, runnerId, p256dh: sub.p256dh, auth: sub.auth };
    await this.sql`
      insert into push_subscriptions ${this.sql(row)}
      on conflict (endpoint) do update set ${this.sql(row, "runnerId", "p256dh", "auth")}`;
  }

  async deletePushSubscription(endpoint: string) {
    await this.sql`delete from push_subscriptions where endpoint = ${endpoint}`;
  }

  async getNotifyPrefs(runnerId: string) {
    const [prefs] = await this.sql`select zone, dream, reminder from notify_prefs where runner_id = ${runnerId}`;
    const [{ n }] = await this.sql`select count(*)::int as n from push_subscriptions where runner_id = ${runnerId}`;
    return { ...toPrefs(prefs), devices: Number(n) };
  }

  async setNotifyPrefs(runnerId: string, prefs: NotifyPrefs) {
    const row = { runnerId, zone: prefs.zone, dream: prefs.dream, reminder: prefs.reminder };
    await this.sql`
      insert into notify_prefs ${this.sql(row)}
      on conflict (runner_id) do update set ${this.sql(row, "zone", "dream", "reminder")}`;
  }

  async listPushTargets(runnerIds?: string[]): Promise<PushTarget[]> {
    if (runnerIds && runnerIds.length === 0) return [];
    const rows = await this.sql`
      select s.runner_id, s.endpoint, s.p256dh, s.auth, p.zone, p.dream, p.reminder
      from push_subscriptions s left join notify_prefs p on p.runner_id = s.runner_id
      ${runnerIds ? this.sql`where s.runner_id in ${this.sql(runnerIds)}` : this.sql``}`;
    return rows.map((r) => ({
      runnerId: String(r.runnerId),
      sub: { endpoint: String(r.endpoint), p256dh: String(r.p256dh), auth: String(r.auth) },
      prefs: toPrefs(r.zone == null ? undefined : r),
    }));
  }

  async takeReminders(from: Date, to: Date): Promise<Run[]> {
    const rows = await this.sql`
      update runs set reminded_at = now()
      where starts_at >= ${from} and starts_at < ${to} and reminded_at is null
      returning *`;
    return this.runsWithDetails(this.sql, [...rows]);
  }

  async setReaction(runId: string, runnerId: string, emoji: string, on: boolean): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const [run] = await tx`select organizer_id from runs where id = ${runId}`;
      if (!run) return ERR.runNotFound();
      const [runner] = await tx`select id from runners where id = ${runnerId}`;
      if (!runner) return ERR.noProfile();
      const [blocked] = await tx`select 1 from blocks where blocker_id = ${run.organizerId} and blocked_id = ${runnerId}`;
      if (blocked) return ERR.blockedByOrganizer();
      if (on) await tx`insert into run_reactions ${tx({ runId, runnerId, emoji })} on conflict do nothing`;
      else await tx`delete from run_reactions where run_id = ${runId} and runner_id = ${runnerId} and emoji = ${emoji}`;
      return ok(await this.loadRun(tx, runId));
    });
  }

  async setHome(runId: string, runnerId: string, home: boolean): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const [run] = await tx`select starts_at from runs where id = ${runId}`;
      if (!run) return ERR.runNotFound();
      const r = { startsAt: iso(run.startsAt) };
      if (!isEveningRun(r)) return ERR.notEvening();
      if (!homeWindowOpen(r)) return ERR.homeClosed();
      const [joined] = await tx`select 1 from run_participants where run_id = ${runId} and runner_id = ${runnerId}`;
      if (!joined) return ERR.notJoined();
      if (home) {
        await tx`insert into run_home ${tx({ runId, runnerId })} on conflict do nothing`;
        await tx`insert into run_checkins ${tx({ runId, runnerId, present: true })} on conflict do nothing`;
      } else await tx`delete from run_home where run_id = ${runId} and runner_id = ${runnerId}`;
      return ok(await this.loadRun(tx, runId));
    }) as Promise<StoreResult<Run>>;
  }

  async setVouch(runId: string, fromId: string, toId: string, on: boolean): Promise<StoreResult<null>> {
    if (!on) {
      await this.sql`delete from vouches where from_id = ${fromId} and to_id = ${toId}`;
      return ok(null);
    }
    const [run] = await this.sql`select starts_at from runs where id = ${runId}`;
    if (!run) return ERR.runNotFound();
    if (new Date(run.startsAt) > new Date()) return ERR.notStarted();
    if (fromId === toId) return ERR.selfVouch();
    const [check] = await this.sql`
      select
        exists (select 1 from run_checkins c join run_participants p on p.run_id = c.run_id and p.runner_id = c.runner_id
                where c.run_id = ${runId} and c.runner_id = ${fromId} and c.present) as present,
        exists (select 1 from run_participants where run_id = ${runId} and runner_id = ${toId}) as other`;
    if (!check.present || !check.other) return ERR.vouchNotThere();
    await this.sql`insert into vouches ${this.sql({ fromId, toId, runId })} on conflict do nothing`;
    return ok(null);
  }

  async vouchedBy(runnerId: string): Promise<string[]> {
    return (await this.sql`select to_id from vouches where from_id = ${runnerId} order by at`).map((r) => String(r.toId));
  }

  async addClubRoute(runnerId: string, input: ClubRouteInput): Promise<StoreResult<ClubRoute>> {
    const [runner] = await this.sql`select id from runners where id = ${runnerId}`;
    if (!runner) return ERR.noProfile();
    const { route, ...cols } = input;
    const [row] = await this.sql`insert into club_routes ${this.sql({ id: newId("pr"), ...cols, route: this.sql.json(route), authorId: runnerId })} returning *`;
    return ok(toClubRoute(row));
  }

  async listClubRoutes(): Promise<ClubRoute[]> {
    return (await this.sql`select * from club_routes order by created_at desc, id`).map(toClubRoute);
  }

  async getClubRoute(id: string): Promise<ClubRoute | null> {
    const [row] = await this.sql`select * from club_routes where id = ${id}`;
    return row ? toClubRoute(row) : null;
  }

  async deleteClubRoute(id: string, runnerId: string): Promise<StoreResult<null>> {
    const [row] = await this.sql`select author_id from club_routes where id = ${id}`;
    if (!row) return ERR.routeNotFound();
    if (row.authorId !== runnerId) return ERR.notRouteAuthor();
    await this.sql`delete from club_routes where id = ${id}`;
    return ok(null);
  }

  async setPaceGroup(runId: string, runnerId: string, pace: number): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const [run] = await tx`select starts_at, pace_groups from runs where id = ${runId}`;
      if (!run) return ERR.runNotFound();
      if (new Date(run.startsAt) < new Date()) return ERR.started();
      const [joined] = await tx`select 1 from run_participants where run_id = ${runId} and runner_id = ${runnerId}`;
      if (!joined) return ERR.joinFirst();
      if (!((run.paceGroups as number[] | null) ?? []).map(Number).includes(pace)) return ERR.badPaceGroup();
      await tx`insert into run_pace_choices ${tx({ runId, runnerId, pace })}
        on conflict (run_id, runner_id) do update set pace = excluded.pace`;
      return ok(await this.loadRun(tx, runId));
    }) as Promise<StoreResult<Run>>;
  }

  async setMessageReaction(messageId: string, runnerId: string, emoji: string, on: boolean): Promise<StoreResult<null>> {
    const [runMsg] = await this.sql`
      select r.organizer_id, exists (select 1 from run_participants p where p.run_id = r.id and p.runner_id = ${runnerId}) as joined
      from messages m join runs r on r.id = m.run_id where m.id = ${messageId}`;
    const [groupMsg] = runMsg
      ? []
      : await this.sql`
          select exists (select 1 from group_members gm where gm.zone_id = g.zone_id and gm.runner_id = ${runnerId}) as member
          from group_messages g where g.id = ${messageId}`;
    if (!runMsg && !groupMsg) return ERR.messageNotFound();
    const allowed = runMsg ? runMsg.joined || runMsg.organizerId === runnerId : groupMsg.member;
    if (!allowed) return ERR.cantReact();
    if (on) await this.sql`insert into message_reactions ${this.sql({ messageId, runnerId, emoji })} on conflict do nothing`;
    else await this.sql`delete from message_reactions where message_id = ${messageId} and runner_id = ${runnerId} and emoji = ${emoji}`;
    return ok(null);
  }

  async takeFollowups(from: Date, to: Date): Promise<Run[]> {
    const rows = await this.sql`
      update runs set followed_up_at = now()
      where starts_at >= ${from} and starts_at < ${to} and followed_up_at is null
      returning *`;
    return this.runsWithDetails(this.sql, [...rows]);
  }

  async pastRunsOf(runnerId: string): Promise<Run[]> {
    const rows = await this.sql`
      select r.* from runs r join run_participants p on p.run_id = r.id and p.runner_id = ${runnerId}
      where r.starts_at <= now() order by r.starts_at`;
    const runs = await this.runsWithDetails(this.sql, [...rows]);
    return runs.map((r) => ({ ...r, messages: [] }));
  }

  async setInvitedBy(runnerId: string, inviterId: string) {
    if (runnerId === inviterId) return;
    await this.sql`
      update runners set invited_by = ${inviterId}
      where id = ${runnerId} and invited_by is null and exists (select 1 from runners where id = ${inviterId})`;
  }

  async invitedCount(runnerId: string) {
    const [{ n }] = await this.sql`select count(*)::int as n from runners where invited_by = ${runnerId}`;
    return Number(n);
  }

  async isDemoRunner(runnerId: string) {
    const [row] = await this.sql`
      select 1 from runners r
      where r.id = ${runnerId} and not exists (select 1 from accounts a where a.runner_id = r.id)`;
    return !!row;
  }

  async close(): Promise<void> {
    await this.sql.end({ timeout: 5 });
  }
}

function toPrefs(r: Row | undefined): NotifyPrefs {
  return r ? { zone: !!r.zone, dream: !!r.dream, reminder: !!r.reminder } : { ...DEFAULT_NOTIFY };
}

async function joinGroup(sql: Sql, zoneId: string, runnerId: string) {
  await sql`insert into group_members ${sql({ zoneId, runnerId })} on conflict do nothing`;
}
