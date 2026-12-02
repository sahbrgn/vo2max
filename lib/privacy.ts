import type { Db, Run, Runner } from "./types";

/** Il punto di ritrovo esatto lo vedono solo gli iscritti. */
export function publicRun(run: Run, viewerId: string | null | undefined): Run {
  if (!run.meetingDetail) return run;
  if (viewerId && run.participants.includes(viewerId)) return run;
  const { meetingDetail: _hidden, ...rest } = run;
  return { ...rest, hasMeetingDetail: true };
}

/** Il genere non viene mai mostrato agli altri: resta solo nel proprio profilo. */
export function publicRunner(runner: Runner, viewerId: string | null | undefined): Runner {
  if (!runner.gender || runner.id === viewerId) return runner;
  const { gender: _hidden, ...rest } = runner;
  return rest;
}

export function publicState(db: Db, viewerId: string | null | undefined): Db {
  return {
    ...db,
    runners: db.runners.map((r) => publicRunner(r, viewerId)),
    runs: db.runs.map((r) => publicRun(r, viewerId)),
  };
}
