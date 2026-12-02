import { NextResponse } from "next/server";
import { publicRun } from "./privacy";
import type { StoreResult } from "./store";
import type { Run } from "./types";

export function respond<T>(result: StoreResult<T>) {
  return result.ok
    ? NextResponse.json(result.value ?? { ok: true })
    : NextResponse.json({ error: result.error }, { status: result.status });
}

/** Come `respond`, ma l'uscita esce filtrata per chi la chiede. */
export function respondRun(result: StoreResult<Run>, viewerId: string) {
  return result.ok ? NextResponse.json(publicRun(result.value, viewerId)) : respond(result);
}
