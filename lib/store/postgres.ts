import postgres from "postgres";
import type { Db, Message, Run, Runner, RunType } from "../types";
import type { RunInput, RunnerInput } from "../validate";
import { ERR, newId, ok, runnerFields, type Account, type SessionInfo, type Store, type StoreResult } from "./types";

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
    goalRace: opt(r.goalRace),
    bio: opt(r.bio),
    createdAt: iso(r.createdAt),
  };
}

function toRun(r: Row, participants: string[], messages: Message[]): Run {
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
    createdAt: iso(r.createdAt),
    participants,
    messages,
  };
}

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
      where run_id in ${sql(ids)} order by at, id`;
    return rows.map((r) =>
      toRun(
        r,
        parts.filter((p) => p.runId === r.id).map((p) => String(p.runnerId)),
        msgs.filter((m) => m.runId === r.id).map(toMessage),
      ),
    );
  }

  private async loadRun(sql: Sql, id: string): Promise<Run> {
    const rows = await sql`select * from runs where id = ${id}`;
    return (await this.runsWithDetails(sql, rows))[0];
  }

  async getState(): Promise<Db> {
    const runners = await this.sql`select * from runners order by created_at, id`;
    // Le uscite dell'ultima settimana restano visibili, per i link condivisi.
    const runs = await this.sql`
      select * from runs where starts_at > now() - interval '7 days' order by starts_at`;
    return { runners: runners.map(toRunner), runs: await this.runsWithDetails(this.sql, runs) };
  }

  async getRunner(id: string): Promise<Runner | null> {
    const [row] = await this.sql`select * from runners where id = ${id}`;
    return row ? toRunner(row) : null;
  }

  async saveRunner(id: string | undefined, raw: RunnerInput, accountId?: string): Promise<Runner> {
    const input = runnerFields(raw);
    if (id) {
      const [row] = await this.sql`update runners set ${this.sql(input)} where id = ${id} returning *`;
      if (row) return toRunner(row);
    }
    return this.sql.begin(async (tx) => {
      const [row] = await tx`insert into runners ${tx({ id: newId("u"), ...input })} returning *`;
      if (accountId) await tx`update accounts set runner_id = ${row.id} where id = ${accountId}`;
      return toRunner(row);
    }) as Promise<Runner>;
  }

  async createRun(organizerId: string, input: RunInput): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      const [organizer] = await tx`select id from runners where id = ${organizerId}`;
      if (!organizer) return ERR.noProfile();
      const id = newId("r");
      await tx`insert into runs ${tx({ id, ...input, organizerId })}`;
      await tx`insert into run_participants (run_id, runner_id) values (${id}, ${organizerId})`;
      return ok(await this.loadRun(tx, id));
    }) as Promise<StoreResult<Run>>;
  }

  async deleteRun(runId: string, runnerId: string): Promise<StoreResult<null>> {
    const [run] = await this.sql`select organizer_id from runs where id = ${runId}`;
    if (!run) return ERR.runNotFound();
    if (run.organizerId !== runnerId) return ERR.notOrganizer();
    await this.sql`delete from runs where id = ${runId}`;
    return ok(null);
  }

  async setParticipation(runId: string, runnerId: string, action: "join" | "leave"): Promise<StoreResult<Run>> {
    return this.sql.begin(async (tx) => {
      // Blocca la riga: due iscrizioni simultanee non possono superare i posti.
      const [run] = await tx`select * from runs where id = ${runId} for update`;
      if (!run) return ERR.runNotFound();
      const [runner] = await tx`select id from runners where id = ${runnerId}`;
      if (!runner) return ERR.noProfile();
      if (new Date(iso(run.startsAt)) < new Date()) return ERR.started();

      if (action === "leave") {
        if (run.organizerId === runnerId) return ERR.organizerLeave();
        await tx`delete from run_participants where run_id = ${runId} and runner_id = ${runnerId}`;
        return ok(await this.loadRun(tx, runId));
      }

      const [{ count, mine }] = await tx`
        select count(*)::int as count, bool_or(runner_id = ${runnerId}) as mine
        from run_participants where run_id = ${runId}`;
      if (mine) return ok(await this.loadRun(tx, runId));
      if (count >= Number(run.maxParticipants)) return ERR.full();
      await tx`insert into run_participants (run_id, runner_id) values (${runId}, ${runnerId})`;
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
          goalRace: r.goalRace,
          bio: r.bio,
        };
        await tx`insert into runners ${tx(row)}
          on conflict (id) do update set ${tx(row, "name", "easyPace", "marathonPace", "neighborhood", "goalRace", "bio")}`;
      }
      await tx`delete from runs where id like 'demo-%'`;
      for (const run of db.runs) {
        const { participants, messages, ...cols } = run;
        await tx`insert into runs ${tx(cols)}`;
        for (const [i, p] of participants.entries()) {
          const joinedAt = new Date(new Date(run.createdAt).getTime() + i * 1000);
          await tx`insert into run_participants ${tx({ runId: run.id, runnerId: p, joinedAt })}`;
        }
        for (const m of messages) {
          await tx`insert into messages ${tx({ id: m.id, runId: run.id, authorId: m.authorId, text: m.text, at: m.at })}`;
        }
      }
    });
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
      // Le sessioni dell'account se ne vanno con lui (cascade); il profilo porta con sé
      // uscite organizzate, iscrizioni e messaggi.
      if (account.runnerId) await tx`delete from runners where id = ${account.runnerId}`;
      await tx`delete from login_tokens where email = ${account.email}`;
    });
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
