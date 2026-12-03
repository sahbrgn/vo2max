"use client";

import { useState } from "react";
import { REACTIONS } from "../lib/reactions";
import type { Reaction } from "../lib/types";
import { useApp } from "./AppState";

/**
 * Un messaggio della chat con le reazioni, come su Slack: tocchi il messaggio e scegli l'emoji,
 * tocchi una reazione per aggiungere o togliere la tua.
 */
export function Reactable({
  messageId,
  reactions = [],
  canReact,
  mine,
  onChanged,
  children,
}: {
  messageId: string;
  reactions?: Reaction[];
  /** Solo chi può scrivere in questa chat. */
  canReact: boolean;
  /** Il messaggio è mio (le reazioni vanno a destra). */
  mine: boolean;
  onChanged?: () => void;
  children: React.ReactNode;
}) {
  const { me, runners, call, blocked } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const list = reactions.map((r) => ({ ...r, by: r.by.filter((id) => !blocked.has(id)) })).filter((r) => r.by.length > 0);
  const isMine = (emoji: string) => !!me && list.some((r) => r.emoji === emoji && r.by.includes(me.id));
  const first = (id: string) => (id === me?.id ? "Tu" : (runners.get(id)?.name.split(" ")[0] ?? "Runner"));

  async function toggle(emoji: string) {
    if (!canReact || busy) return;
    setBusy(true);
    try {
      await call(`/api/messages/${messageId}/react`, { emoji, on: !isMine(emoji) });
      onChanged?.();
    } catch {
      /* il messaggio può essere stato nascosto nel frattempo */
    } finally {
      setBusy(false);
      setOpen(false);
    }
  }

  return (
    <div className={`reactable ${mine ? "mine" : ""}`}>
      <div
        className={`reactable-tap ${canReact ? "can" : ""}`}
        onClick={() => canReact && setOpen((v) => !v)}
        role={canReact ? "button" : undefined}
        aria-label={canReact ? "Reagisci al messaggio" : undefined}
        aria-expanded={canReact ? open : undefined}
        tabIndex={canReact ? 0 : undefined}
        onKeyDown={(e) => canReact && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen((v) => !v))}
      >
        {children}
      </div>
      {open && (
        <div className="msg-reaction-bar" role="group" aria-label="Scegli una reazione">
          {REACTIONS.map((e) => (
            <button key={e} className={isMine(e) ? "on" : ""} aria-pressed={isMine(e)} disabled={busy} onClick={() => toggle(e)}>
              {e}
            </button>
          ))}
        </div>
      )}
      {list.length > 0 && (
        <div className="msg-reactions">
          {list.map((r) => (
            <button
              key={r.emoji}
              className={`msg-reaction ${isMine(r.emoji) ? "on" : ""}`}
              aria-pressed={isMine(r.emoji)}
              title={r.by.map(first).join(", ")}
              aria-label={`${r.emoji} ${r.by.map(first).join(", ")}`}
              disabled={!canReact || busy}
              onClick={() => toggle(r.emoji)}
            >
              {r.emoji} {r.by.length}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
