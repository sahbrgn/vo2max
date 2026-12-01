import { NextResponse } from "next/server";
import type { StoreResult } from "./store";

export function respond<T>(result: StoreResult<T>) {
  return result.ok
    ? NextResponse.json(result.value ?? { ok: true })
    : NextResponse.json({ error: result.error }, { status: result.status });
}
