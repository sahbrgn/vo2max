"use client";

import { useEffect, useState } from "react";
import type { Buddy } from "../lib/buddies";
import { namesLine } from "../lib/buddies";
import type { Run, Runner } from "../lib/types";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { VerifiedMark } from "./Verified";

let cache: { me: string; at: number; promise: Promise<Buddy[]> } | null = null;

/** I miei compagni di corsa (una sola richiesta per pagina, ricaricata dopo un minuto). */
export function useBuddies(me: Runner | null): Buddy[] {
  const [list, setList] = useState<Buddy[]>([]);
  useEffect(() => {
    if (!me) return setList([]);
    if (!cache || cache.me !== me.id || Date.now() - cache.at > 60_000) {
      cache = {
        me: me.id,
        at: Date.now(),
        promise: fetch("/api/me/buddies", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { buddies: [] }))
          .then((d: { buddies: Buddy[] }) => d.buddies)
          .catch(() => []),
      };
    }
    let alive = true;
    cache.promise.then((b) => alive && setList(b));
    return () => {
      alive = false;
    };
  }, [me]);
  return list;
}

/** "Ci sono Marco e Anna": i miei compagni di corsa già iscritti a un'uscita futura. */
export function BuddyLine({ run, me, runners }: { run: Run; me: Runner | null; runners: Map<string, Runner> }) {
  const buddies = useBuddies(me);
  if (!me || new Date(run.startsAt) < new Date()) return null;
  const ids = buddies.map((b) => b.runnerId).filter((id) => id !== me.id && run.participants.includes(id) && runners.has(id));
  if (!ids.length) return null;
  const names = ids.map((id) => runners.get(id)!.name.split(" ")[0]);
  return (
    <p className="buddy-line">
      <span className="avatar-stack">
        {ids.slice(0, 3).map((id) => (
          <Avatar key={id} runner={runners.get(id)!} size={22} />
        ))}
      </span>
      {ids.length === 1 ? "C'è" : "Ci sono"} {namesLine(names)}
    </p>
  );
}

/** Profilo: "Compagni di corsa", chi c'era con me più spesso. */
export function BuddiesBox({ me, runners }: { me: Runner; runners: Map<string, Runner> }) {
  const buddies = useBuddies(me).filter((b) => runners.has(b.runnerId));
  return (
    <section className="section">
      <div className="section-title">
        <h2>Compagni di corsa</h2>
        {buddies.length > 0 && <span className="muted small">{buddies.length === 1 ? "1 persona" : `${buddies.length} persone`}</span>}
      </div>
      {buddies.length === 0 ? (
        <div className="card empty">
          <Icon name="users" size={22} />
          <p className="flush small">Corri con il club e conferma &quot;c&apos;ero&quot;: qui compare chi c&apos;era con te più spesso.</p>
        </div>
      ) : (
        <div className="buddies">
          {buddies.slice(0, 8).map((b) => {
            const r = runners.get(b.runnerId)!;
            return (
              <div key={b.runnerId} className="buddy">
                <Avatar runner={r} size={48} />
                <b>
                  {r.name.split(" ")[0]}
                  <VerifiedMark runner={r} size={13} />
                </b>
                <small>{b.together === 1 ? "1 uscita" : `${b.together} uscite`}</small>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
