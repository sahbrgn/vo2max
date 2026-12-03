"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { INVITE_KEY } from "../../../lib/invite";
import { useApp } from "../../../components/AppState";
import { Icon } from "../../../components/Icon";
import { formatKm } from "../../../lib/geo";
import { distanceFromHome, isFull, paceFit, targetPace } from "../../../lib/match";
import { getMeetingPoint, meetingPointPlace } from "../../../lib/milano";
import { estimatedMinutes, formatDuration, formatPace } from "../../../lib/pace";
import { TZ, formatDayShort, formatStamp, formatTime, shortDate } from "../../../lib/time";
import { endTime } from "../../../lib/ui";
import { Avatar } from "../../../components/Avatar";
import { MessageMenu } from "../../../components/MessageMenu";
import { getDream } from "../../../lib/dreams";
import { WeatherRow } from "../../../components/Weather";
import { fixedRuns, nextInSeries, seriesLabel, waitPosition } from "../../../lib/series";
import { PaceGroupsBox } from "../../../components/PaceGroupsBox";
import { SeriesJoin } from "../../../components/FixedRuns";
import { BuddyLine } from "../../../components/Buddies";
import { RunRouteRow } from "../../../components/RunRouteRow";
import { SafeHomeCard, SafeHomeNote } from "../../../components/SafeHome";
import { VerifiedMark } from "../../../components/Verified";
import { SAFETY_ICON, SAFETY_LABEL, safetyTags, womenOnlyLocked } from "../../../lib/safety";
import { RUN_TYPE_LABEL, type Run } from "../../../lib/types";
import { AfterRun, photoUrl } from "../../../components/AfterRun";
import { StorySheet } from "../../../components/StorySheet";
import { Reactions } from "../../../components/Reactions";
import { Reactable } from "../../../components/MessageReactions";

export default function RunPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { runs, runners, me, loading, call, blocked, reported } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [shared, setShared] = useState(false);
  const [story, setStory] = useState(false);
  // Link d'invito: /uscite/<id>?invito=<runner>. Lo ricordo per quando chi è invitato crea il profilo.
  const [inviterId, setInviterId] = useState<string | null>(null);
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("invito");
    if (!v) return;
    setInviterId(v);
    try {
      localStorage.setItem(INVITE_KEY, v);
    } catch {
      /* va bene anche senza */
    }
  }, []);

  const run = runs.find((r) => r.id === id);
  if (loading) return <p className="muted">Caricamento…</p>;
  if (!run)
    return (
      <>
        <div className="topbar">
          <Link href="/" className="icon-btn" aria-label="Torna alle uscite">
            <Icon name="back" />
          </Link>
        </div>
        <div className="card empty" style={{ marginTop: 40 }}>
          <p className="flush">Uscita non trovata: forse è stata annullata.</p>
          <Link href="/" className="btn btn-primary">
            Vedi le altre uscite
          </Link>
        </div>
      </>
    );

  const mp = getMeetingPoint(run.meetingPoint);
  // Nascondo a me i messaggi che ho segnalato e quelli degli utenti che ho bloccato.
  const chat = run.messages.filter((m) => !blocked.has(m.authorId) && !reported.has(m.id));
  const joined = me ? run.participants.includes(me.id) : false;
  const isOrganizer = me?.id === run.organizerId;
  const past = new Date(run.startsAt) < new Date();
  const fit = me ? paceFit(me, run) : null;
  const dist = me ? distanceFromHome(me, run) : null;
  const free = run.maxParticipants - run.participants.length;
  const minutes = estimatedMinutes(run.distanceKm, run.paceMin, run.paceMax);
  const dayLong = new Date(run.startsAt).toLocaleDateString("it-IT", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
  const names = run.participants.map((p) => runners.get(p)?.name.split(" ")[0]).filter(Boolean) as string[];
  const who = names.length <= 2 ? names.join(" e ") : `${names.slice(0, 2).join(", ")} e altri ${names.length - 2}`;

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const join = (action: "join" | "leave" | "wait") => act(() => call<Run>(`/api/runs/${run.id}/join`, { action }));
  const waiting = waitPosition(run, me?.id);
  const waitCount = run.waitlist?.length ?? 0;
  const nextDates = nextInSeries(runs, run);
  const fixed = run.seriesId && !past ? fixedRuns(runs).find((f) => f.seriesId === run.seriesId) : undefined;
  const sweep = (take: boolean) => act(() => call<Run>(`/api/runs/${run.id}/sweeper`, { take }));
  const sweeper = run.sweeperId ? runners.get(run.sweeperId) : undefined;
  const tags = safetyTags(run);
  const locked = womenOnlyLocked(run, me);

  const cancel = (all = false) => {
    const q = all ? "Vuoi annullare questa uscita e tutte le successive della serie?" : "Vuoi annullare l'uscita? Gli iscritti ricevono un avviso.";
    if (!confirm(q)) return;
    act(async () => {
      await call(`/api/runs/${run.id}${all ? "?serie=1" : ""}`, {}, "DELETE");
      router.push("/");
    });
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    act(async () => {
      await call(`/api/runs/${run.id}/messages`, { text });
      setText("");
    });
  };

  async function share() {
    // Con il mio id nel link: chi entra dal mio invito vede "Paolo ti invita" e conta per il badge Ambasciatore.
    const url = `${window.location.origin}/uscite/${run!.id}${me ? `?invito=${me.id}` : ""}`;
    const text = past
      ? `${run!.title} · ${dayLong}`
      : `Corri con me? ${run!.title} · ${dayLong} ore ${formatTime(run!.startsAt)} · ${mp?.name ?? ""}`;
    try {
      if (navigator.share) await navigator.share({ title: run!.title, text, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
        setTimeout(() => setShared(false), 2500);
      }
    } catch {
      /* condivisione annullata */
    }
  }

  const inviter = inviterId ? runners.get(inviterId) : undefined;
  const mapsUrl = mp ? `https://www.openstreetmap.org/?mlat=${mp.lat}&mlon=${mp.lng}#map=17/${mp.lat}/${mp.lng}` : null;

  return (
    <>
      <div className="topbar">
        <button className="icon-btn" onClick={() => (history.length > 1 ? router.back() : router.push("/"))} aria-label="Indietro">
          <Icon name="back" />
        </button>
        <div className="topbar-actions">
          {me && !isOrganizer && <MessageMenu runId={run.id} author={runners.get(run.organizerId)} />}
          <button className="icon-btn" onClick={share} aria-label="Condividi">
            <Icon name="share" size={20} />
          </button>
        </div>
      </div>
      {shared && (
        <p className="note small" role="status" style={{ marginTop: 10 }}>
          Link copiato: incollalo dove vuoi per invitare qualcuno.
        </p>
      )}

      {inviter && !joined && inviter.id !== me?.id && (
        <div className="invite-banner">
          <Avatar runner={inviter} size={44} />
          <div>
            <b>{inviter.name.split(" ")[0]} ti invita a correre</b>
            <small className="muted">{past ? "Questa è già passata: guarda le prossime uscite." : `${free > 0 ? `${free} posti liberi` : "Al completo: mettiti in lista"} · iscriviti in due tocchi`}</small>
          </div>
        </div>
      )}

      <header className="detail-head">
        <div className="kicker">
          <i className={`type-dot t-${run.type}`} />
          {RUN_TYPE_LABEL[run.type]} · {dayLong}
        </div>
        <div className="big-time">{formatTime(run.startsAt)}</div>
        <h1>{run.title}</h1>
        {getDream(run.forRace) && (
          <Link href={`/gare/${run.forRace}`} className="prep-link">
            <Icon name="medal" size={16} /> Preparazione per {getDream(run.forRace)!.name}
            {me?.dreamId === run.forRace && " · il tuo sogno"}
          </Link>
        )}
        {tags.length > 0 && (
          <div className="safety-tags">
            {tags.map((t) => (
              <span key={t} className="safety-tag">
                <Icon name={SAFETY_ICON[t]} size={14} /> {SAFETY_LABEL[t]}
              </span>
            ))}
          </div>
        )}
        <Reactions run={run} />
      </header>

      <div className="tiles3">
        <div className="tile">
          <b>{String(run.distanceKm).replace(".", ",")}</b>
          <span>km</span>
        </div>
        <div className="tile">
          <b className="long">
            {formatPace(run.paceMin)}–{formatPace(run.paceMax)}
          </b>
          <span>min/km</span>
        </div>
        <div className="tile">
          <b style={free <= 2 ? { color: "var(--warn)" } : undefined}>{Math.max(free, 0)}</b>
          <span>{free === 1 ? "posto libero" : "posti liberi"}</span>
        </div>
      </div>

      <section className="card">
        <div className="info-list">
          <div className="info-row">
            <span className="option-ico">
              <Icon name="pin" size={20} />
            </span>
            <div>
              <b>
                {mp?.name} · partenza alle {formatTime(run.startsAt)}
              </b>
              <small>
                {mp && meetingPointPlace(mp)}
                {dist != null && ` · ${formatKm(dist)} da casa`}
              </small>
              {mapsUrl && (
                <a href={mapsUrl} target="_blank" rel="noreferrer" className="small">
                  Apri sulla mappa ↗
                </a>
              )}
            </div>
          </div>
          {run.meetingDetail && (
            <div className="info-row">
              <span className="option-ico">
                <Icon name="check" size={20} />
              </span>
              <div>
                <b>Punto esatto</b>
                <small style={{ whiteSpace: "pre-line" }}>{run.meetingDetail}</small>
              </div>
            </div>
          )}
          {run.hasMeetingDetail && (
            <div className="info-row locked">
              <span className="option-ico">
                <Icon name="lock" size={20} />
              </span>
              <div>
                <b>Punto esatto</b>
                <small>Lo vedi dopo l&apos;iscrizione</small>
              </div>
            </div>
          )}
          <div className="info-row">
            <span className="option-ico">
              <Icon name="route" size={20} />
            </span>
            <div>
              <b>
                {String(run.distanceKm).replace(".", ",")} km a {formatPace(run.paceMin)}–{formatPace(run.paceMax)} al km
              </b>
              {mp?.loopKm ? <small>Giro da {String(mp.loopKm).replace(".", ",")} km</small> : <small>{mp?.area}</small>}
            </div>
          </div>
          {run.routeId && <RunRouteRow routeId={run.routeId} />}
          <div className="info-row">
            <span className="option-ico">
              <Icon name="clock" size={20} />
            </span>
            <div>
              <b>Rientro verso le {endTime(run)}</b>
              <small>Durata stimata {formatDuration(minutes)}</small>
            </div>
          </div>
          <WeatherRow run={run} />
          {seriesLabel(run) && (
            <div className="info-row">
              <span className="option-ico">
                <Icon name="repeat" size={20} />
              </span>
              <div>
                <b>{seriesLabel(run)}</b>
                {nextDates.length ? (
                  <small>
                    Prossime:{" "}
                    {nextDates.slice(0, 3).map((r, i) => (
                      <span key={r.id}>
                        {i > 0 && ", "}
                        <Link href={`/uscite/${r.id}`}>{formatDayShort(r.startsAt)}</Link>
                      </span>
                    ))}
                    {nextDates.length > 3 && ` e altre ${nextDates.length - 3}`}
                  </small>
                ) : (
                  <small>È l&apos;ultima data della serie</small>
                )}
                {fixed && fixed.upcoming.length > 1 && <SeriesJoin f={fixed} me={me} compact />}
              </div>
            </div>
          )}
        </div>
      </section>

      {me && fit && (
        <p className={`note ${fit === "fuori" ? "warn" : ""}`} style={{ marginTop: 12 }}>
          <Icon name={fit === "fuori" ? "info" : "check"} size={20} stroke={2.4} />
          <span>
            {fit === "perfetto"
              ? `È il tuo ritmo: per questo allenamento tieni circa ${formatPace(targetPace(me, run.type))}/km.`
              : fit === "adatto"
                ? `Ritmo vicino al tuo (circa ${formatPace(targetPace(me, run.type))}/km): dovresti riuscire a stare con il gruppo.`
                : `Il gruppo va a un ritmo diverso dal tuo (circa ${formatPace(targetPace(me, run.type))}/km): valuta bene prima di iscriverti.`}
          </span>
        </p>
      )}

      <SafeHomeNote run={run} />

      <PaceGroupsBox run={run} me={me} runners={runners} />

      {run.womenOnly && (
        <p className="note" style={{ marginTop: 12 }}>
          <Icon name="shield" size={20} />
          <span>
            {locked
              ? "Uscita riservata alle donne."
              : "Uscita riservata alle donne. Possono iscriversi solo le runner che nel profilo hanno indicato \"donna\"."}
          </span>
        </p>
      )}

      {run.noDrop && (
        <section className="card promise" style={{ marginTop: 12 }}>
          <h2>
            <Icon name="hands" size={20} /> Nessuno resta indietro
          </h2>
          <p className="flush muted">
            {run.beginner ? "Pensata per chi ha appena iniziato. " : ""}Il gruppo va al ritmo del più lento, si aspetta a ogni incrocio e
            un chiudifila corre sempre in fondo.
          </p>
          <div className="sweeper-row">
            {sweeper ? (
              <>
                <Avatar runner={sweeper} size={34} />
                <span className="sweeper-text">
                  <b>{sweeper.id === me?.id ? "Tu" : sweeper.name}</b>
                  <small>fa da chiudifila</small>
                </span>
              </>
            ) : (
              <span className="sweeper-text muted small">Serve un chiudifila: chi si offre?</span>
            )}
            {(joined || isOrganizer) && !past && (!sweeper || sweeper.id === me?.id) && (
              <button className="btn btn-sm" onClick={() => sweep(!sweeper)} disabled={busy}>
                {sweeper ? "Lascio" : "Lo faccio io"}
              </button>
            )}
          </div>
        </section>
      )}

      {run.description && (
        <section className="card" style={{ marginTop: 12 }}>
          <h2 style={{ marginBottom: 6 }}>Dettagli</h2>
          <p className="flush" style={{ whiteSpace: "pre-line" }}>
            {run.description}
          </p>
        </section>
      )}

      {mp?.notes && (
        <details className="card more" style={{ marginTop: 12 }}>
          <summary>Info sul ritrovo: acqua, fondo, luce</summary>
          <p className="flush muted">{mp.notes}</p>
        </details>
      )}

      <section className="card" style={{ marginTop: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div className="avatars">
            {run.participants.slice(0, 4).map((p) => (
              <Avatar key={p} runner={runners.get(p)} size={38} />
            ))}
          </div>
          <div>
            <b>{who || "Nessun iscritto"}</b>
            <BuddyLine run={run} me={me} runners={runners} />
            <div className="small" style={{ color: free <= 2 ? "var(--warn)" : "var(--ok)" }}>
              {free <= 0 ? "Al completo" : `${free} ${free === 1 ? "posto libero" : "posti liberi"} su ${run.maxParticipants}`}
              {waitCount > 0 && ` · ${waitCount} in lista d'attesa`}
            </div>
          </div>
        </div>
        <details className="more">
          <summary>Chi partecipa</summary>
          <ul className="people">
            {run.participants.map((pid) => {
              const p = runners.get(pid);
              if (!p) return null;
              return (
                <li key={pid}>
                  <Avatar runner={p} size={38} />
                  <div>
                    <b>
                      {p.name}
                      <VerifiedMark runner={p} />
                      {pid === run.organizerId && <span className="muted small"> · organizza</span>}
                      {pid === run.sweeperId && <span className="muted small"> · chiudifila</span>}
                      {pid === me?.id && <span className="muted small"> · tu</span>}
                    </b>
                    <small>
                      Facile {formatPace(p.easyPace)} · Maratona {formatPace(p.marathonPace)}
                      {p.goalRace && ` · ${p.goalRace}`}
                    </small>
                  </div>
                  {me && pid !== me.id && <MessageMenu author={p} />}
                </li>
              );
            })}
          </ul>
        </details>
      </section>

      {past && <SafeHomeCard run={run} me={me} />}

      {past && <AfterRun run={run} me={me} onStory={() => setStory(true)} />}

      <section className="section">
        <div className="section-title">
          <h2>
            <Icon name="chat" size={18} /> Chat dell&apos;uscita
          </h2>
        </div>
        <div className="card chat">
          {chat.length === 0 && <p className="muted small flush">Nessun messaggio. Rompi il ghiaccio!</p>}
          {chat.map((m) => {
            const author = runners.get(m.authorId);
            const mine = m.authorId === me?.id;
            return (
              <div key={m.id} className={`chat-row ${mine ? "mine" : ""}`}>
                {!mine && <Avatar runner={author} size={34} />}
                <Reactable messageId={m.id} reactions={m.reactions} canReact={joined || isOrganizer} mine={mine}>
                  <div className={`msg ${mine ? "mine" : ""}`}>
                    {!mine && <span className="msg-author">{author?.name ?? "Runner"}</span>}
                    <p>{m.text}</p>
                    <span className="msg-time">{formatStamp(m.at)}</span>
                  </div>
                </Reactable>
                {!mine && me && <MessageMenu messageId={m.id} author={author} />}
              </div>
            );
          })}
          {joined || isOrganizer ? (
            <form onSubmit={send} className="chat-form">
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Scrivi al gruppo…" maxLength={500} aria-label="Messaggio" />
              <button className="btn btn-primary" disabled={busy || !text.trim()}>
                Invia
              </button>
            </form>
          ) : (
            <p className="muted small flush">Partecipa per scrivere nella chat.</p>
          )}
        </div>
      </section>

      {isOrganizer && !past && (
        <section className="section cancel-box">
          <button className="btn btn-danger btn-block" onClick={() => cancel()} disabled={busy}>
            {nextDates.length ? "Annulla solo questa data" : "Annulla l'uscita"}
          </button>
          {nextDates.length > 0 && (
            <button className="btn btn-block" onClick={() => cancel(true)} disabled={busy}>
              Annulla questa e le successive
            </button>
          )}
        </section>
      )}

      <div className="cta-space" />

      {story && (
        <StorySheet
          fileName={`nafas-${run.id}.png`}
          photos={(run.photos ?? []).map((p) => photoUrl(run.id, p.id))}
          onClose={() => setStory(false)}
          content={{
            kicker: `${RUN_TYPE_LABEL[run.type]} · ${dayLong}`,
            title: run.title,
            date: shortDate(run.startsAt),
            big: { value: String(run.distanceKm).replace(".", ","), unit: "km" },
            rows: [
              ["Distanza", `${String(run.distanceKm).replace(".", ",")} km`],
              ["Ritmo", `${formatPace(run.paceMin)}–${formatPace(run.paceMax)} /km`],
              ["Partenza", formatTime(run.startsAt)],
              ["Ritrovo", mp?.name ?? ""],
              ["Runner", String(run.participants.length)],
              ...((run.cheers?.length ?? 0) > 0 ? [["Applausi", String(run.cheers!.length)] as [string, string]] : []),
            ],
            stats: [
              { value: String(run.distanceKm).replace(".", ","), label: "km" },
              { value: String(run.participants.length), label: run.participants.length === 1 ? "runner" : "runner insieme" },
              (run.cheers?.length ?? 0) > 0
                ? { value: String(run.cheers!.length), label: run.cheers!.length === 1 ? "applauso" : "applausi" }
                : { value: formatPace(run.paceMin), label: "min/km" },
            ],
          }}
        />
      )}

      <div className="cta-bar">
        {err && (
          <p className="error-text small" role="alert" style={{ textAlign: "center" }}>
            {err}
          </p>
        )}
        {past && joined ? (
          <>
            <button className="btn btn-primary btn-lg btn-block" onClick={() => setStory(true)}>
              <Icon name="share" size={20} /> Card per le storie
            </button>
            <p className="hint">Con il logo Nafas Run Club e le vostre foto</p>
          </>
        ) : past ? (
          <button className="btn btn-lg btn-block" disabled>
            L&apos;uscita è già partita
          </button>
        ) : !me ? (
          <>
            <Link href={`/profilo?next=${encodeURIComponent(`/uscite/${run.id}`)}`} className="btn btn-primary btn-lg btn-block">
              Accedi per partecipare
            </Link>
            <p className="hint">Bastano email e ritmo, niente password</p>
          </>
        ) : isOrganizer ? (
          <>
            <button className="btn btn-primary btn-lg btn-block" onClick={share}>
              <Icon name="share" size={20} /> Invita altri runner
            </button>
            <p className="hint">Organizzi tu questa uscita</p>
          </>
        ) : joined ? (
          <>
            <button className="btn btn-lg btn-block" onClick={() => join("leave")} disabled={busy}>
              Non partecipo più
            </button>
            <p className="hint">
              <Icon name="check" size={14} stroke={3} /> Ci sei: ti aspettano alle {formatTime(run.startsAt)}
            </p>
          </>
        ) : locked ? (
          <>
            <button className="btn btn-lg btn-block" disabled>
              Riservata alle donne
            </button>
            {!me.gender && <p className="hint">Puoi indicarlo nel profilo, resta privato</p>}
          </>
        ) : waiting ? (
          <>
            <button className="btn btn-lg btn-block" onClick={() => join("leave")} disabled={busy}>
              Esci dalla lista d&apos;attesa
            </button>
            <p className="hint">
              <Icon name="hourglass" size={14} /> Sei {waiting}° in lista: se si libera un posto entri e ti avvisiamo
            </p>
          </>
        ) : isFull(run) ? (
          <>
            <button className="btn btn-primary btn-lg btn-block" onClick={() => join("wait")} disabled={busy}>
              {busy ? "Un attimo…" : "Mettimi in lista d'attesa"}
            </button>
            <p className="hint">
              Al completo{waitCount > 0 ? ` · ${waitCount} in attesa` : ""}: se si libera un posto entri in automatico
            </p>
          </>
        ) : (
          <>
            <button className="btn btn-primary btn-lg btn-block" onClick={() => join("join")} disabled={busy}>
              {busy ? "Un attimo…" : "Partecipo"}
            </button>
            <p className="hint">{run.hasMeetingDetail ? "Dopo l'iscrizione vedi il punto esatto" : "Potrai annullare quando vuoi"}</p>
          </>
        )}
      </div>
    </>
  );
}
