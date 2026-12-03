"use client";

import { useState } from "react";
import { formatPace } from "../lib/pace";
import { groupOf, paceGroupMembers } from "../lib/paceGroups";
import type { Run, Runner } from "../lib/types";
import { useApp } from "./AppState";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

/** Sottogruppi per ritmo: chi corre con chi. Gli iscritti scelgono il proprio prima della partenza. */
export function PaceGroupsBox({ run, me, runners }: { run: Run; me: Runner | null; runners: Map<string, Runner> }) {
  const { call } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!run.paceGroups?.length) return null;
  const groups = paceGroupMembers(run, [...runners.values()]);
  const joined = !!me && run.participants.includes(me.id);
  const canPick = joined && new Date(run.startsAt) > new Date();
  const mine = me && joined ? groupOf(run, me) : null;

  async function pick(pace: number) {
    if (!canPick || busy || (mine?.chosen && mine.pace === pace)) return;
    setBusy(true);
    setErr(null);
    try {
      await call(`/api/runs/${run.id}/pace-group`, { pace });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" style={{ marginTop: 12 }}>
      <h2 style={{ marginBottom: 4 }}>
        <Icon name="gauge" size={20} /> Gruppi di ritmo
      </h2>
      <p className="flush muted small">
        Stesso ritrovo, {groups.length} gruppi.{" "}
        {canPick ? (mine?.chosen ? "Tocca un gruppo per cambiare." : "Ti abbiamo messo nel gruppo più vicino al tuo ritmo: tocca per cambiare.") : ""}
      </p>
      <div className="pace-groups">
        {groups.map((g) => {
          const isMine = mine?.pace === g.pace;
          return (
            <button
              key={g.pace}
              type="button"
              className={`pace-group ${isMine ? "on" : ""}`}
              onClick={() => pick(g.pace)}
              disabled={!canPick || busy}
              aria-pressed={isMine}
            >
              <span className="pace-group-pace">
                <b>{formatPace(g.pace)}</b>
                <small>/km</small>
              </span>
              <span className="pace-group-people">
                {g.ids.length ? (
                  <span className="avatar-stack">
                    {g.ids.slice(0, 5).map((id) => (
                      <Avatar key={id} runner={runners.get(id)} size={26} />
                    ))}
                  </span>
                ) : (
                  <small className="muted">Ancora nessuno</small>
                )}
                {g.ids.length > 5 && <small className="muted">+{g.ids.length - 5}</small>}
              </span>
              <span className="pace-group-count">
                {isMine ? "Il tuo" : g.ids.length === 1 ? "1 runner" : `${g.ids.length} runner`}
              </span>
            </button>
          );
        })}
      </div>
      {err && <p className="error-text small">{err}</p>}
    </section>
  );
}
