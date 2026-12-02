"use client";

import { useEffect, useState } from "react";
import { REPORT_REASONS } from "../lib/groups";
import type { Runner } from "../lib/types";
import { useApp } from "./AppState";
import { Icon } from "./Icon";

/** Pulsante "⋯" su un messaggio altrui: segnala il messaggio o blocca l'autore. */
export function MessageMenu({ messageId, author, onDone }: { messageId: string; author?: Runner; onDone?: () => void }) {
  const { refresh } = useApp();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"menu" | "report" | "block" | "done">("menu");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  /** Invia senza aggiornare subito la pagina: il messaggio sparirebbe insieme a questa finestra. */
  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Qualcosa è andato storto.");
  }

  async function close() {
    setOpen(false);
    if (step === "done") {
      await refresh();
      onDone?.();
    }
  }

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      setMsg(done);
      setStep("done");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const name = author?.name ?? "questo utente";

  return (
    <>
      <button
        className="msg-more"
        aria-label="Altre azioni sul messaggio"
        onClick={() => {
          setStep("menu");
          setErr(null);
          setOpen(true);
        }}
      >
        <Icon name="more" size={16} />
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={close}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Azioni sul messaggio" onClick={(e) => e.stopPropagation()}>
            <div className="grip" />
            {step === "menu" && (
              <div className="menu-list">
                <button className="menu-item" onClick={() => setStep("report")}>
                  <Icon name="flag" size={20} />
                  <span>
                    <b>Segnala il messaggio</b>
                    <small>Lo nascondiamo subito per te</small>
                  </span>
                </button>
                <button className="menu-item danger" onClick={() => setStep("block")}>
                  <Icon name="block" size={20} />
                  <span>
                    <b>Blocca {name}</b>
                    <small>Non vedrai più i suoi messaggi</small>
                  </span>
                </button>
                <button className="btn btn-block" onClick={() => setOpen(false)}>
                  Annulla
                </button>
              </div>
            )}
            {step === "report" && (
              <div className="menu-list">
                <h2>Perché lo segnali?</h2>
                {REPORT_REASONS.map((r) => (
                  <button
                    key={r}
                    className="menu-item"
                    disabled={busy}
                    onClick={() => run(() => post("/api/reports", { messageId, reason: r }), "Grazie: messaggio segnalato e nascosto.")}
                  >
                    <span>
                      <b>{r}</b>
                    </span>
                  </button>
                ))}
                <button className="btn btn-block" onClick={() => setStep("menu")}>
                  Indietro
                </button>
              </div>
            )}
            {step === "block" && (
              <div className="menu-list">
                <h2>Bloccare {name}?</h2>
                <p className="muted flush">
                  Non vedrai più i suoi messaggi nei gruppi e nelle uscite. Non riceve nessun avviso. Puoi sbloccarlo dal profilo.
                </p>
                <button
                  className="btn btn-danger btn-block"
                  disabled={busy || !author}
                  onClick={() => run(() => post("/api/blocks", { runnerId: author!.id, action: "block" }), `${name} è bloccato.`)}
                >
                  Blocca
                </button>
                <button className="btn btn-block" onClick={() => setStep("menu")}>
                  Indietro
                </button>
              </div>
            )}
            {step === "done" && (
              <div className="menu-list">
                <p className="note flush">
                  <Icon name="check" size={20} stroke={2.5} />
                  {msg}
                </p>
                <button className="btn btn-primary btn-block" onClick={close}>
                  Ok
                </button>
              </div>
            )}
            {err && <p className="error-text">{err}</p>}
          </div>
        </div>
      )}
    </>
  );
}
