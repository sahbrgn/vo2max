import { ImageResponse } from "next/og";
import { RUNNER_PATHS } from "../../../components/Brand";
import { getMeetingPoint } from "../../../lib/milano";
import { formatPace } from "../../../lib/pace";
import { getStore } from "../../../lib/store";
import { formatDayShort, formatTime } from "../../../lib/time";
import { RUN_TYPE_LABEL } from "../../../lib/types";

export const alt = "Uscita di Nafas Run Club";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** L'immagine dell'anteprima del link (WhatsApp, Instagram, Telegram): bianco e nero, con il logo. */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const run = await getStore()
    .getRun(id)
    .catch(() => null);
  const free = run ? Math.max(0, run.maxParticipants - run.participants.length) : 0;
  const where = run ? (getMeetingPoint(run.meetingPoint)?.name ?? "") : "";
  const day = run ? formatDayShort(run.startsAt) : "";
  const started = run ? new Date(run.startsAt) < new Date() : false;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "radial-gradient(circle at 75% 20%, #2e2e31 0%, #000 65%)",
          color: "#fff",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="16" cy="4.2" r="2" />
            {RUNNER_PATHS.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 38, letterSpacing: -0.5 }}>Nafas</span>
            <span style={{ fontSize: 16, letterSpacing: 6, opacity: 0.8 }}>RUN CLUB</span>
          </div>
        </div>

        {run ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <span style={{ fontSize: 26, letterSpacing: 4, opacity: 0.75 }}>
              {`${RUN_TYPE_LABEL[run.type].toUpperCase()} · ${day.toUpperCase()} · ORE ${formatTime(run.startsAt)}`}
            </span>
            <span style={{ fontSize: run.title.length > 34 ? 66 : 80, lineHeight: 1.05, letterSpacing: -2 }}>{run.title}</span>
            <div style={{ display: "flex", gap: 40, fontSize: 32, marginTop: 8 }}>
              <span>{`${String(run.distanceKm).replace(".", ",")} km`}</span>
              <span>{`${formatPace(run.paceMin)}–${formatPace(run.paceMax)} /km`}</span>
              <span>{where}</span>
            </div>
          </div>
        ) : (
          <span style={{ fontSize: 72 }}>Corri insieme a Milano</span>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28 }}>
          <span style={{ opacity: 0.8 }}>Respira, il resto viene correndo.</span>
          {run && !started && (
            <span style={{ background: "#fff", color: "#000", padding: "14px 28px", borderRadius: 999 }}>
              {free > 0 ? `Corri con noi · ${free} ${free === 1 ? "posto" : "posti"}` : "Lista d'attesa aperta"}
            </span>
          )}
        </div>
      </div>
    ),
    size,
  );
}
