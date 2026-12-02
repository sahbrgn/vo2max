"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { REPORT_REASONS } from "../lib/groups";
import type { Runner } from "../lib/types";
import { useApp } from "./AppState";
import { Icon } from "./Icon";

/**
 * Pulsante "⋯" per segnalare e bloccare: su un messaggio altrui (`messageId`),
 * su una persona (solo `author`) o su un'uscita (`runId`, `author` = chi la organizza).
 */
export function MessageMenu({
  messageId,
  runId,
  author,
  onDone,
}: {
  messageId?: string;
  runId?: string;
  author?: Runner;
  onDone?: () => void;
}) {
  const { refresh, blocked } = useApp();
  const what = messageId ? "il messaggio" : runId ? "l'uscita" : author ? author.name : "l'utente";
  const reportBody = messageId ? { messageId } : runId ? { runId } : { runnerId: author?.id };
  const isBlocked = !!author && blocked.has(author.id);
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
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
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
        aria-label={messageId ? "Altre azioni sul messaggio" : `Segnala o blocca ${what}`}
        onClick={() => {
          setStep("menu");
          setErr(null);
          setOpen(true);
        }}
      >
        <Icon name="more" size={16} />
      </button>
      {open &&
        createPortal(
          <div className="sheet-backdrop" onClick={close}>
            <div className="sheet" role="dialog" aria-modal="true" aria-label="Segnala o blocca" onClick={(e) => e.stopPropagation()}>
              <div className="grip" />
              {step === "menu" && (
                <div className="menu-list">
                  <button className="menu-item" onClick={() => setStep("report")}>
                    <Icon name="flag" size={20} />
                    <span>
                      <b>Segnala {what}</b>
                      <small>{messageId ? "Lo nascondiamo subito per te" : "Lo controlliamo noi, in privato"}</small>
                    </span>
                  </button>
                  {author && !isBlocked && (
                    <button className="menu-item danger" onClick={() => setStep("block")}>
                      <Icon name="block" size={20} />
                      <span>
                        <b>Blocca {name}</b>
                        <small>Non vedrai più i suoi messaggi e le sue uscite</small>
                      </span>
                    </button>
                  )}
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
                      onClick={() =>
                        run(
                          () => post("/api/reports", { ...reportBody, reason: r }),
                          messageId ? "Grazie: messaggio segnalato e nascosto." : "Grazie, segnalazione inviata.",
                        )
                      }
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
                    Non vedrai più i suoi messaggi e le sue uscite, e non potrà iscriversi alle tue. Non riceve nessun avviso. Puoi
                    sbloccarlo dal profilo.
                  </p>
                  <button
                    className="btn btn-danger btn-block"
                    disabled={busy || !author}
                    onClick={() =>
                      run(
                        () =>
                          post("/api/blocks", {
                            runnerId: author!.id,
                            action: "block",
                          }),
                        `${name} è bloccato.`,
                      )
                    }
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
          </div>,
          document.body,
        )}
    </>
  );
}
