"use client";

import Link from "next/link";
import { useState } from "react";
import { REACTIONS } from "../lib/reactions";
import type { Run } from "../lib/types";
import { useApp } from "./AppState";

const names = (list: string[]) => (list.length <= 2 ? list.join(" e ") : `${list.slice(0, 2).join(", ")} e altri ${list.length - 2}`);

/** Reazioni all'uscita, come su Slack: tocchi per aggiungere o togliere la tua. */
export function Reactions({ run }: { run: Run }) {
  const { me, runners, call, blocked } = useApp();
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Nascondo le reazioni di chi ho bloccato.
  const list = (run.reactions ?? []).map((r) => ({ ...r, by: r.by.filter((id) => !blocked.has(id)) })).filter((r) => r.by.length > 0);
  const mine = (emoji: string) => !!me && list.some((r) => r.emoji === emoji && r.by.includes(me.id));
  const first = (id: string) => (id === me?.id ? "Tu" : (runners.get(id)?.name.split(" ")[0] ?? "Runner"));

  async function toggle(emoji: string) {
    if (!me) return;
    setBusy(emoji);
    setErr(null);
    try {
      await call(`/api/runs/${run.id}/react`, { emoji, on: !mine(emoji) });
      setPicker(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="reactions">
      <div className="reaction-row">
        {list.map((r) => (
          <button
            key={r.emoji}
            className={`reaction ${mine(r.emoji) ? "on" : ""}`}
            aria-pressed={mine(r.emoji)}
            aria-label={`${r.emoji} ${names(r.by.map(first))}`}
            title={names(r.by.map(first))}
            disabled={!me || busy === r.emoji}
            onClick={() => toggle(r.emoji)}
          >
            <span className="emoji">{r.emoji}</span> {r.by.length}
          </button>
        ))}
        {me ? (
          <button className={`reaction add ${picker ? "on" : ""}`} onClick={() => setPicker((v) => !v)} aria-expanded={picker} aria-label="Aggiungi una reazione">
            <span className="emoji">☺</span>+
          </button>
        ) : (
          list.length === 0 && (
            <Link href={`/profilo?next=${encodeURIComponent(`/uscite/${run.id}`)}`} className="small muted">
              Accedi per reagire
            </Link>
          )
        )}
      </div>

      {picker && (
        <div className="reaction-picker" role="group" aria-label="Scegli una reazione">
          <div className="reaction-choices">
            {REACTIONS.map((e) => (
              <button key={e} className={mine(e) ? "on" : ""} aria-pressed={mine(e)} disabled={busy === e} onClick={() => toggle(e)}>
                {e}
              </button>
            ))}
          </div>
          {list.length > 0 && (
            <ul className="reaction-who">
              {list.map((r) => (
                <li key={r.emoji}>
                  <span className="emoji">{r.emoji}</span> {r.by.map(first).join(", ")}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {err && (
        <p className="error-text small" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

/** Riassunto compatto (sola lettura) per le schede e gli elenchi: "🔥 3 · 👏 2". */
export function ReactionSummary({ run }: { run: Run }) {
  const list = run.reactions ?? [];
  if (!list.length) return null;
  return (
    <span className="reaction-summary" aria-label="Reazioni">
      {list.slice(0, 3).map((r) => (
        <span key={r.emoji}>
          {r.emoji} {r.by.length}
        </span>
      ))}
    </span>
  );
}
