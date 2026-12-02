import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";
import { forecastsFor, type Forecast } from "../../../lib/weather";

export const dynamic = "force-dynamic";

let cache: { at: number; data: Record<string, Forecast>; ids: string } | null = null;
const TTL = 30 * 60_000;

/** Meteo previsto all'ora di partenza di ogni uscita (id uscita → previsione). */
export async function GET() {
  const { runs } = await getStore().getState();
  const ids = runs.map((r) => `${r.id}@${r.startsAt}@${r.meetingPoint}`).join("|");
  if (cache && cache.ids === ids && Date.now() - cache.at < TTL) return NextResponse.json(cache.data);
  try {
    const data = await forecastsFor(runs);
    cache = { at: Date.now(), data, ids };
    return NextResponse.json(data, { headers: { "Cache-Control": "private, max-age=600" } });
  } catch (e) {
    console.error("Meteo non disponibile:", (e as Error).message);
    return NextResponse.json(cache?.data ?? {});
  }
}
