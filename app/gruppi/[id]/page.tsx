"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "../../../components/AppState";
import { Avatar } from "../../../components/Avatar";
import { Icon } from "../../../components/Icon";
import { MessageMenu } from "../../../components/MessageMenu";
import { Reactable } from "../../../components/MessageReactions";
import { zoneRuns } from "../../../lib/groups";
import { getMeetingPoint, getNeighborhood } from "../../../lib/milano";
import { formatStamp, formatDayShort, formatTime } from "../../../lib/time";
import type { GroupDetail } from "../../../lib/types";

/** Ogni quanto si ricarica la chat mentre la pagina è aperta e visibile. */
const POLL_MS = 4000;

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me, runs, runners, blocked, reported, call, loading, refresh } = useApp();
  const zone = getNeighborhood(id);
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    const res = await fetch(`/api/groups/${id}`, { cache: "no-store" });
    if (res.ok) setGroup(await res.json());
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load, me?.id]);

  // Se scrive qualcuno che si è iscritto dopo l'apertura dell'app, ricarico i profili (nome e foto).
  const missingRef = useRef("");
  useEffect(() => {
    if (!group) return;
    const missing = [...new Set([...group.messages.map((m) => m.authorId), ...group.sampleMembers])]
      .filter((rid) => !runners.has(rid))
      .sort()
      .join(",");
    if (missing && missing !== missingRef.current) {
      missingRef.current = missing;
      refresh();
    }
  }, [group, runners, refresh]);

  // Scorre in fondo quando arrivano messaggi nuovi.
  useEffect(() => {
    const n = group?.messages.length ?? 0;
    if (n > lastCount.current) endRef.current?.scrollIntoView({ block: "end", behavior: lastCount.current ? "smooth" : "auto" });
    lastCount.current = n;
  }, [group?.messages.length]);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!zone)
    return (
      <div className="card empty" style={{ marginTop: 40 }}>
        <p className="flush">Gruppo non trovato.</p>
        <Link href="/gruppi" className="btn btn-primary">
          Vedi i gruppi
        </Link>
      </div>
    );
  if (loading || !group) return <p className="muted">Caricamento…</p>;

  const upcoming = zoneRuns(zone, runs, new Date(), 3);
  const messages = group.messages.filter((m) => !blocked.has(m.authorId) && !reported.has(m.id));

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const t = text;
    setText("");
    act(() => call(`/api/groups/${zone.id}/messages`, { text: t })).catch(() => setText(t));
  };

  return (
    <>
      <div className="topbar">
        <button className="icon-btn" onClick={() => (history.length > 1 ? router.back() : router.push("/gruppi"))} aria-label="Indietro">
          <Icon name="back" />
        </button>
        {group.isMember && (
          <button className="icon-btn" onClick={() => setMenu(true)} aria-label="Opzioni del gruppo">
            <Icon name="more" size={20} />
          </button>
        )}
      </div>

      <header className="group-head">
        <span className="kicker">{zone.kind === "quartiere" ? "Quartiere di Milano" : "Comune vicino"}</span>
        <h1>{zone.name}</h1>
        <div className="group-meta">
          <div className="avatars">
            {group.sampleMembers.slice(0, 4).map((rid) => (
              <Avatar key={rid} runner={runners.get(rid)} size={30} />
            ))}
          </div>
          <span>
            {group.members} {group.members === 1 ? "membro" : "membri"}
          </span>
        </div>
      </header>

      <section className="section">
        <div className="section-title">
          <h2>Prossime uscite in zona</h2>
          <Link href="/" className="small">
            Tutte
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="card">
            <p className="muted flush">Nessuna uscita in programma qui vicino.</p>
            <Link href="/nuova" className="btn btn-block" style={{ marginTop: 12 }}>
              Organizzane una
            </Link>
          </div>
        ) : (
          <div className="mini-list">
            {upcoming.map((r) => (
              <Link key={r.id} href={`/uscite/${r.id}`} className="mini">
                <b>
                  {formatDayShort(r.startsAt)} · {formatTime(r.startsAt)}
                </b>
                <span>{r.title}</span>
                <small>
                  {getMeetingPoint(r.meetingPoint)?.name} · {r.maxParticipants - r.participants.length} posti
                </small>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-title">
          <h2>Chat del gruppo</h2>
        </div>
        {!me ? (
          <div className="card empty">
            <p className="flush">Accedi per leggere e scrivere nella chat del gruppo.</p>
            <Link href={`/profilo?next=${encodeURIComponent(`/gruppi/${zone.id}`)}`} className="btn btn-primary btn-block">
              Accedi
            </Link>
          </div>
        ) : !group.isMember ? (
          <div className="card empty">
            <p className="flush">La chat è visibile solo ai membri del gruppo.</p>
            <button className="btn btn-primary btn-block" disabled={busy} onClick={() => act(() => call(`/api/groups/${zone.id}/join`, { action: "join" }))}>
              Unisciti al gruppo
            </button>
          </div>
        ) : (
          <div className="chat group-chat">
            {messages.length === 0 && <p className="muted small flush">Nessun messaggio. Saluta il gruppo!</p>}
            {messages.map((m, i) => {
              const author = runners.get(m.authorId);
              const mine = m.authorId === me.id;
              const sameAsPrev = i > 0 && messages[i - 1].authorId === m.authorId;
              return (
                <div key={m.id} className={`chat-row ${mine ? "mine" : ""} ${sameAsPrev ? "cont" : ""}`}>
                  {!mine && (sameAsPrev ? <span className="avatar-gap" /> : <Avatar runner={author} size={34} />)}
                  <Reactable messageId={m.id} reactions={m.reactions} canReact mine={mine} onChanged={load}>
                    <div className={`msg ${mine ? "mine" : ""}`}>
                      {!sameAsPrev && !mine && <span className="msg-author">{author?.name ?? "Runner"}</span>}
                      <p>{m.text}</p>
                      <span className="msg-time">{formatStamp(m.at)}</span>
                    </div>
                  </Reactable>
                  {!mine && <MessageMenu messageId={m.id} author={author} onDone={load} />}
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
        )}
      </section>

      <div className="cta-space" />

      {me && group.isMember && (
        <div className="cta-bar">
          {err && (
            <p className="error-text small" role="alert" style={{ textAlign: "center" }}>
              {err}
            </p>
          )}
          <form onSubmit={send} className="composer">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Scrivi a ${zone.name}…`} maxLength={500} aria-label="Messaggio" />
            <button className="btn btn-primary composer-send" disabled={busy || !text.trim()} aria-label="Invia">
              <Icon name="send" size={20} />
            </button>
          </form>
        </div>
      )}

      {menu && (
        <div className="sheet-backdrop" onClick={() => setMenu(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Opzioni del gruppo" onClick={(e) => e.stopPropagation()}>
            <div className="grip" />
            <div className="menu-list">
              <h2>{zone.name}</h2>
              <button
                className="menu-item danger"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    await call(`/api/groups/${zone.id}/join`, { action: "leave" });
                    setMenu(false);
                  })
                }
              >
                <Icon name="logout" size={20} />
                <span>
                  <b>Esci dal gruppo</b>
                  <small>Non vedrai più la chat. Puoi rientrare quando vuoi.</small>
                </span>
              </button>
              <button className="btn btn-block" onClick={() => setMenu(false)}>
                Annulla
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
