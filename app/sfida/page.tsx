"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "../../components/AppState";
import { fmtKm, ordinal, useChallenge } from "../../components/ChallengeCard";
import { Icon } from "../../components/Icon";
import { StorySheet } from "../../components/StorySheet";
import { getNeighborhood } from "../../lib/milano";
import { shortDate } from "../../lib/time";

export default function ChallengePage() {
  const router = useRouter();
  const { me, runs } = useApp();
  const c = useChallenge(runs.length);
  const [story, setStory] = useState(false);

  const back = (
    <div className="topbar">
      <button className="icon-btn" onClick={() => (history.length > 1 ? router.back() : router.push("/"))} aria-label="Indietro">
        <Icon name="back" />
      </button>
    </div>
  );
  if (!c)
    return (
      <>
        {back}
        <p className="muted">Caricamento…</p>
      </>
    );

  const pct = Math.min(100, (c.km / c.goalKm) * 100);
  const top = c.zones[0]?.km || 1;
  const myZone = c.mine ? getNeighborhood(c.mine.zoneId)?.name : undefined;

  return (
    <>
      {back}
      <header className="detail-head">
        <div className="kicker">
          <Icon name="trophy" size={16} /> Sfida di {c.label}
        </div>
        <h1>
          {fmtKm(c.km)} km
          <br />
          corsi insieme
        </h1>
        <p className="muted flush">
          Obiettivo {fmtKm(c.goalKm)} km entro fine mese · {c.daysLeft === 1 ? "ultimo giorno" : `mancano ${c.daysLeft} giorni`}
        </p>
      </header>

      <div className="challenge-bar big" aria-label={`${Math.round(pct)}% dell'obiettivo`} role="img">
        <i style={{ width: `${pct}%` }} />
      </div>

      <div className="tiles3" style={{ marginTop: 16 }}>
        <div className="tile">
          <b>{c.runs}</b>
          <span>{c.runs === 1 ? "uscita" : "uscite"}</span>
        </div>
        <div className="tile">
          <b>{c.runners}</b>
          <span>runner</span>
        </div>
        <div className="tile">
          <b>{c.mine ? fmtKm(c.mine.km) : "–"}</b>
          <span>i tuoi km</span>
        </div>
      </div>

      <p className="note small" style={{ marginTop: 12 }}>
        <Icon name="info" size={18} />
        <span>Ogni uscita di gruppo conta: i km valgono per ognuno di chi conferma &quot;c&apos;ero&quot; a fine uscita e vanno alla sua zona.</span>
      </p>

      <section className="section">
        <div className="section-title">
          <h2>Zona contro zona</h2>
          {c.mine?.rank && myZone && (
            <span className="muted small">
              {myZone} è {ordinal(c.mine.rank)}
            </span>
          )}
        </div>
        {c.zones.length === 0 ? (
          <div className="card empty">
            <p className="flush">Nessuna uscita ancora questo mese.</p>
            <Link href="/nuova" className="btn btn-primary">
              Organizza la prima
            </Link>
          </div>
        ) : (
          <ol className="card zone-rank">
            {c.zones.map((z, i) => (
              <li key={z.zoneId} className={z.zoneId === c.mine?.zoneId ? "mine" : ""}>
                <span className="zone-pos">{i + 1}</span>
                <div className="zone-main">
                  <div className="zone-line">
                    <b>
                      {z.name}
                      {z.zoneId === c.mine?.zoneId && <span className="muted small"> · la tua zona</span>}
                    </b>
                    <span>{fmtKm(z.km)} km</span>
                  </div>
                  <div className="challenge-bar thin" aria-hidden>
                    <i style={{ width: `${(z.km / top) * 100}%` }} />
                  </div>
                  <small className="muted">{z.runners === 1 ? "1 runner" : `${z.runners} runner`}</small>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {me && c.mine && c.mine.runs === 0 && (
        <p className="note small">
          <Icon name="route" size={18} />
          <span>Non hai ancora corso con il gruppo questo mese: scegli un&apos;uscita e porta km alla tua zona.</span>
        </p>
      )}

      <div className="section" style={{ display: "grid", gap: 10 }}>
        <button className="btn btn-primary btn-lg btn-block" onClick={() => setStory(true)}>
          <Icon name="share" size={20} /> Card per le storie
        </button>
        <Link href="/" className="btn btn-block">
          Vedi le prossime uscite
        </Link>
      </div>

      {story && (
        <StorySheet
          fileName={`nafas-sfida-${c.month}.png`}
          onClose={() => setStory(false)}
          content={{
            kicker: `Sfida di ${c.label}`,
            title: `${fmtKm(c.km)} km corsi insieme`,
            progress: c.km / c.goalKm,
            date: shortDate(new Date().toISOString()),
            big: { value: fmtKm(c.km), unit: "km" },
            rows: [
              ["Sfida", c.label],
              ["Km insieme", `${fmtKm(c.km)} / ${fmtKm(c.goalKm)}`],
              ["Uscite", String(c.runs)],
              ["Runner", String(c.runners)],
              ...c.zones.slice(0, 3).map((z, i) => [`${i + 1}ª zona`, `${z.name.split(" /")[0]} ${fmtKm(z.km)} km`] as [string, string]),
            ],
            stats: [
              { value: String(c.runs), label: c.runs === 1 ? "uscita" : "uscite" },
              { value: String(c.runners), label: "runner" },
              c.zones[0] ? { value: c.zones[0].name.split(" /")[0], label: "zona in testa" } : { value: fmtKm(c.goalKm), label: "km obiettivo" },
            ],
          }}
        />
      )}
    </>
  );
}
