-- Schema del database vo2max (Postgres / Supabase).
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
