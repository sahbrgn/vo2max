-- Schema del database di Nafas (Postgres / Supabase).
-- Si può rieseguire: crea solo ciò che manca.

create table if not exists runners (
  id            text primary key,
  name          text not null,
  easy_pace     integer not null check (easy_pace between 150 and 720),
  marathon_pace integer not null check (marathon_pace between 150 and 720),
  neighborhood  text not null,
  goal_race     text,
  bio           text,
  created_at    timestamptz not null default now()
);

create table if not exists runs (
  id               text primary key,
  title            text not null,
  type             text not null check (type in ('easy', 'lungo', 'medio', 'ripetute')),
  starts_at        timestamptz not null,
  meeting_point    text not null,
  distance_km      double precision not null check (distance_km > 0),
  pace_min         integer not null,
  pace_max         integer not null,
  max_participants integer not null check (max_participants between 2 and 50),
  organizer_id     text not null references runners (id) on delete cascade,
  description      text,
  created_at       timestamptz not null default now(),
  check (pace_min <= pace_max)
);

create index if not exists runs_starts_at_idx on runs (starts_at);

create table if not exists run_participants (
  run_id    text not null references runs (id) on delete cascade,
  runner_id text not null references runners (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (run_id, runner_id)
);

create table if not exists messages (
  id        text primary key,
  run_id    text not null references runs (id) on delete cascade,
  author_id text not null references runners (id) on delete cascade,
  text      text not null check (length(text) between 1 and 500),
  at        timestamptz not null default now()
);

create index if not exists messages_run_idx on messages (run_id, at);

-- L'app accede solo dal server, con la connessione diretta al database.
-- Con RLS attiva e nessuna policy, le API pubbliche di Supabase (chiave "anon")
-- non possono leggere né scrivere queste tabelle.
alter table runners enable row level security;
alter table runs enable row level security;
alter table run_participants enable row level security;
alter table messages enable row level security;

-- Accesso con link via email ----------------------------------------------

create table if not exists accounts (
  id         text primary key,
  email      text not null unique,
  runner_id  text unique references runners (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  account_id text references accounts (id) on delete cascade,
  -- Solo per le sessioni dimostrative con un runner di esempio.
  runner_id  text references runners (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists login_tokens (
  token_hash text primary key,
  email      text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  used_at    timestamptz
);

create index if not exists login_tokens_email_idx on login_tokens (email, created_at);

alter table accounts enable row level security;
alter table sessions enable row level security;
alter table login_tokens enable row level security;

-- Foto profilo, gruppi di zona, segnalazioni e blocchi ------------------

alter table runners add column if not exists avatar text;
alter table runners add column if not exists avatar_updated_at timestamptz;

-- Un gruppo per ogni zona (id della zona, vedi lib/milano.ts).
create table if not exists group_members (
  zone_id   text not null,
  runner_id text not null references runners (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (zone_id, runner_id)
);

create table if not exists group_messages (
  id        text primary key,
  zone_id   text not null,
  author_id text not null references runners (id) on delete cascade,
  text      text not null check (length(text) between 1 and 500),
  at        timestamptz not null default now()
);

create index if not exists group_messages_zone_idx on group_messages (zone_id, at);

-- Segnalazioni di messaggi (chat delle uscite o dei gruppi).
create table if not exists message_reports (
  message_id  text not null,
  reporter_id text not null references runners (id) on delete cascade,
  reason      text not null,
  at          timestamptz not null default now(),
  primary key (message_id, reporter_id)
);

create table if not exists blocks (
  blocker_id text not null references runners (id) on delete cascade,
  blocked_id text not null references runners (id) on delete cascade,
  at         timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

alter table group_members enable row level security;
alter table group_messages enable row level security;
alter table message_reports enable row level security;
alter table blocks enable row level security;

-- Il sogno comune -----------------------------------------------------

alter table runners add column if not exists dream_id text;
alter table runs add column if not exists for_race text;
create index if not exists runners_dream_idx on runners (dream_id);
create index if not exists runs_for_race_idx on runs (for_race);

-- Sicurezza e fiducia --------------------------------------------------

alter table runners add column if not exists gender text check (gender in ('donna', 'uomo', 'altro'));
alter table runs add column if not exists women_only boolean not null default false;
alter table runs add column if not exists beginner boolean not null default false;
alter table runs add column if not exists no_drop boolean not null default false;
alter table runs add column if not exists meeting_detail text;
alter table runs add column if not exists sweeper_id text references runners (id) on delete set null;

-- Segnalazioni di utenti e uscite (le chiavi hanno il prefisso "runner:" o "run:").
create table if not exists content_reports (
  target      text not null,
  reporter_id text not null references runners (id) on delete cascade,
  reason      text not null,
  at          timestamptz not null default now(),
  primary key (target, reporter_id)
);
alter table content_reports enable row level security;

-- Notifiche, promemoria, uscite ricorrenti, lista d'attesa ------------------

alter table runs add column if not exists series_id text;
alter table runs add column if not exists reminded_at timestamptz;
-- Promemoria dopo la corsa ("Com'è andata? Conferma che c'eri"): una volta sola per uscita.
alter table runs add column if not exists followed_up_at timestamptz;
-- Chi ha invitato questo runner nel club (per il badge "Ambasciatore").
alter table runners add column if not exists invited_by text references runners (id) on delete set null;
create index if not exists runs_series_idx on runs (series_id);

create table if not exists run_waitlist (
  run_id    text not null references runs (id) on delete cascade,
  runner_id text not null references runners (id) on delete cascade,
  added_at  timestamptz not null default now(),
  primary key (run_id, runner_id)
);

-- Un abbonamento per dispositivo (browser o app installata).
create table if not exists push_subscriptions (
  endpoint   text primary key,
  runner_id  text not null references runners (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_runner_idx on push_subscriptions (runner_id);

create table if not exists notify_prefs (
  runner_id text primary key references runners (id) on delete cascade,
  zone      boolean not null default true,
  dream     boolean not null default true,
  reminder  boolean not null default true
);

alter table run_waitlist enable row level security;
alter table push_subscriptions enable row level security;
alter table notify_prefs enable row level security;

-- Fase 4: applausi, foto delle uscite -----------------------------------

-- "Incoraggia": chi c'era applaude un altro partecipante (una volta per uscita).
create table if not exists run_cheers (
  run_id  text not null references runs (id) on delete cascade,
  from_id text not null references runners (id) on delete cascade,
  to_id   text not null references runners (id) on delete cascade,
  at      timestamptz not null default now(),
  primary key (run_id, from_id, to_id),
  check (from_id <> to_id)
);
create index if not exists run_cheers_to_idx on run_cheers (to_id);

-- Foto dell'uscita (JPEG ridotto nel telefono, come data URL). Le vede solo chi c'era.
create table if not exists run_photos (
  id        text primary key,
  run_id    text not null references runs (id) on delete cascade,
  author_id text not null references runners (id) on delete cascade,
  data      text not null,
  at        timestamptz not null default now()
);
create index if not exists run_photos_run_idx on run_photos (run_id, at);

-- "C'ero" / "Non c'ero": lo dicono gli iscritti dopo la partenza. Nella sfida contano solo i "c'ero".
create table if not exists run_checkins (
  run_id    text not null references runs (id) on delete cascade,
  runner_id text not null references runners (id) on delete cascade,
  present   boolean not null,
  at        timestamptz not null default now(),
  primary key (run_id, runner_id)
);

-- Corse registrate (file GPX/TCX/FIT, in futuro Garmin e Strava). Le vede solo chi le ha corse.
create table if not exists activities (
  id             text primary key,
  runner_id      text not null references runners (id) on delete cascade,
  source         text not null check (source in ('gpx', 'tcx', 'fit', 'garmin', 'strava')),
  external_id    text,
  started_at     timestamptz not null,
  distance_km    numeric(6, 2) not null check (distance_km > 0),
  duration_sec   integer not null check (duration_sec > 0),
  elevation_gain integer,
  route          jsonb not null default '[]',
  run_id         text references runs (id) on delete set null,
  created_at     timestamptz not null default now()
);
create index if not exists activities_runner_idx on activities (runner_id, started_at desc);
create unique index if not exists activities_external_idx on activities (runner_id, source, external_id) where external_id is not null;

-- Reazioni alle uscite (emoji, come su Slack): chiunque abbia un profilo, più reazioni diverse a testa.
create table if not exists run_reactions (
  run_id    text not null references runs (id) on delete cascade,
  runner_id text not null references runners (id) on delete cascade,
  emoji     text not null check (char_length(emoji) <= 8),
  at        timestamptz not null default now(),
  primary key (run_id, runner_id, emoji)
);

-- Reazioni ai messaggi delle chat (uscite e gruppi), come message_reports: l'id del messaggio vale per entrambe.
create table if not exists message_reactions (
  message_id text not null,
  runner_id  text not null references runners (id) on delete cascade,
  emoji      text not null check (char_length(emoji) <= 8),
  at         timestamptz not null default now(),
  primary key (message_id, runner_id, emoji)
);

-- Fase 7: sottogruppi per ritmo (stesso ritrovo, gruppi a ritmi diversi).
alter table runs add column if not exists pace_groups integer[];
create table if not exists run_pace_choices (
  run_id    text not null references runs (id) on delete cascade,
  runner_id text not null references runners (id) on delete cascade,
  pace      integer not null,
  primary key (run_id, runner_id)
);

-- Fase 8: percorsi del club (da una corsa registrata, senza inizio e fine).
create table if not exists club_routes (
  id             text primary key,
  name           text not null check (char_length(name) between 3 and 60),
  author_id      text not null references runners (id) on delete cascade,
  meeting_point  text not null,
  distance_km    numeric(6, 2) not null check (distance_km > 0),
  elevation_gain integer,
  route          jsonb not null,
  created_at     timestamptz not null default now()
);
alter table runs add column if not exists route_id text references club_routes (id) on delete set null;

-- Fase 9: "Sono a casa" dopo le uscite serali, e "Garantisco io" per il profilo verificato.
create table if not exists run_home (
  run_id    text not null references runs (id) on delete cascade,
  runner_id text not null references runners (id) on delete cascade,
  at        timestamptz not null default now(),
  primary key (run_id, runner_id)
);
create table if not exists vouches (
  from_id text not null references runners (id) on delete cascade,
  to_id   text not null references runners (id) on delete cascade,
  run_id  text references runs (id) on delete set null,
  at      timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index if not exists vouches_to_idx on vouches (to_id);

-- Fase 10: eventi del club (gare insieme, ritrovi, allenamenti speciali) e "Ci vado" alle gare.
create table if not exists club_events (
  id           text primary key,
  kind         text not null check (kind in ('gara', 'social', 'speciale')),
  title        text not null check (char_length(title) between 3 and 80),
  starts_at    timestamptz not null,
  place        text not null,
  description  text,
  organizer_id text not null references runners (id) on delete cascade,
  race_id      text,
  created_at   timestamptz not null default now()
);
create index if not exists club_events_starts_idx on club_events (starts_at);
create table if not exists event_goers (
  event_id  text not null references club_events (id) on delete cascade,
  runner_id text not null references runners (id) on delete cascade,
  at        timestamptz not null default now(),
  primary key (event_id, runner_id)
);
create table if not exists race_goers (
  race_id     text not null,
  runner_id   text not null references runners (id) on delete cascade,
  distance_km numeric(5, 1) not null,
  target_sec  integer,
  at          timestamptz not null default now(),
  primary key (race_id, runner_id)
);

alter table club_events enable row level security;
alter table event_goers enable row level security;
alter table race_goers enable row level security;
alter table run_home enable row level security;
alter table vouches enable row level security;
alter table run_pace_choices enable row level security;
alter table club_routes enable row level security;
alter table run_cheers enable row level security;
alter table run_photos enable row level security;
alter table run_checkins enable row level security;
alter table activities enable row level security;
alter table run_reactions enable row level security;
alter table message_reactions enable row level security;
