"use client";

import { useCallback, useEffect, useState } from "react";
import { currentSubscription, disablePush, enablePush, pushSupport, type PushSupport } from "../lib/pushClient";
import type { NotifyPrefs } from "../lib/types";
import { Icon } from "./Icon";

const OPTIONS: { k: keyof NotifyPrefs; t: string; s: string }[] = [
  { k: "zone", t: "Nuove uscite vicino a te", s: "Nella tua zona" },
  { k: "dream", t: "Uscite per il tuo sogno", s: "Preparazione per la tua gara" },
  { k: "reminder", t: "Promemoria", s: "La sera prima di ogni uscita, e dopo per confermare che c'eri" },
];

/** Notifiche push: attivazione su questo dispositivo e cosa ricevere. */
export function NotifyBox() {
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [available, setAvailable] = useState(true);
  const [on, setOn] = useState(false);
  const [prefs, setPrefs] = useState<NotifyPrefs | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setSupport(pushSupport());
    const [key, p, sub] = await Promise.all([
      fetch("/api/push").then((r) => r.json()),
      fetch("/api/me/notifications").then((r) => (r.ok ? r.json() : null)),
      currentSubscription().catch(() => null),
    ]);
    setAvailable(!!key.publicKey);
    setPrefs(p);
    setOn(!!sub);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function run(fn: () => Promise<void>) {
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

  async function toggle(k: keyof NotifyPrefs) {
    if (!prefs) return;
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next);
    await fetch("/api/me/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
  }

  return (
    <section className="card account notify-box">
      <h2 className="flush">
        <Icon name="bell" size={20} /> Notifiche
      </h2>
      {!available ? (
        <p className="muted small flush">Presto disponibili.</p>
      ) : support === "ios-home" ? (
        <p className="muted small flush">Su iPhone: tocca Condividi → &quot;Aggiungi alla schermata Home&quot;, poi apri Nafas da lì.</p>
      ) : support === "unsupported" ? (
        <p className="muted small flush">Questo browser non supporta le notifiche.</p>
      ) : support === "denied" ? (
        <p className="muted small flush">Notifiche bloccate: riattivale dalle impostazioni del browser.</p>
      ) : !on ? (
        <>
          <p className="muted small" style={{ margin: "4px 0 12px" }}>
            Nuove uscite vicino a te, promemoria e posti liberati in lista d&apos;attesa.
          </p>
          <button className="btn btn-primary btn-block" onClick={() => run(enablePush)} disabled={busy}>
            {busy ? "Un attimo…" : "Attiva le notifiche"}
          </button>
        </>
      ) : (
        <>
          <p className="muted small" style={{ margin: "4px 0 8px" }}>
            Attive su questo dispositivo. Lista d&apos;attesa e annullamenti arrivano sempre.
          </p>
          {prefs &&
            OPTIONS.map((o) => (
              <label key={o.k} className="check">
                <input type="checkbox" checked={prefs[o.k]} onChange={() => toggle(o.k)} />
                <span>
                  <b>{o.t}</b>
                  <small>{o.s}</small>
                </span>
              </label>
            ))}
          <button className="btn btn-block" style={{ marginTop: 10 }} onClick={() => run(disablePush)} disabled={busy}>
            Disattiva su questo dispositivo
          </button>
        </>
      )}
      {err && <p className="error-text small">{err}</p>}
    </section>
  );
}
