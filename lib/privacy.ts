import type { Db, Run, Runner } from "./types";

/** Il punto di ritrovo esatto e le foto dell'uscita li vedono solo gli iscritti (chi c'era). */
export function publicRun(run: Run, viewerId: string | null | undefined): Run {
  if (viewerId && run.participants.includes(viewerId)) return run;
  if (!run.meetingDetail && !run.photos && !run.homeSafe) return run;
  const { meetingDetail, photos, homeSafe: _home, ...rest } = run;
  return {
    ...rest,
    ...(meetingDetail ? { hasMeetingDetail: true } : {}),
    ...(photos?.length ? { photoCount: photos.length } : {}),
  };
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
