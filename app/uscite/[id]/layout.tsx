import type { Metadata } from "next";
import { getMeetingPoint } from "../../../lib/milano";
import { formatPace } from "../../../lib/pace";
import { getStore } from "../../../lib/store";
import { formatDayShort, formatTime } from "../../../lib/time";

/** Titolo e descrizione dell'anteprima quando il link dell'uscita si condivide su WhatsApp o Instagram. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const run = await getStore()
    .getRun(id)
    .catch(() => null);
  if (!run) return { title: "Uscita · Nafas Run Club" };
  const where = getMeetingPoint(run.meetingPoint)?.name ?? "";
  const title = `${run.title} · Nafas Run Club`;
  const description = `${formatDayShort(run.startsAt)} ore ${formatTime(run.startsAt)} · ${where} · ${run.distanceKm} km a ${formatPace(run.paceMin)}–${formatPace(run.paceMax)}/km. Corri con noi!`;
  return { title, description, openGraph: { title, description, type: "website", locale: "it_IT", siteName: "Nafas Run Club" }, twitter: { card: "summary_large_image", title, description } };
}

export default function RunLayout({ children }: { children: React.ReactNode }) {
  return children;
}
