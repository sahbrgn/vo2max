"use client";

import { useState } from "react";
import { homeWindowOpen, isEveningRun } from "../lib/safehome";
import type { Run, Runner } from "../lib/types";
import { useApp } from "./AppState";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

/** Prima della partenza: avviso che dopo l'uscita serale ognuno segnala "Sono a casa". */
export function SafeHomeNote({ run }: { run: Run }) {
  if (!isEveningRun(run) || new Date(run.startsAt) < new Date()) return null;
  return (
    <p className="note" style={{ marginTop: 12 }}>
      <Icon name="moon" size={20} />
      <span>Uscita serale: dopo la corsa ognuno tocca &quot;Sono a casa&quot;, così il gruppo sa che siete rientrati tutti.</span>
    </p>
  );
}

/** Dopo un'uscita serale: chi è arrivato a casa. Lo vedono solo gli iscritti. */
export function SafeHomeCard({ run, me }: { run: Run; me: Runner | null }) {
  const { runners, call } = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!me || !run.participants.includes(me.id) || !isEveningRun(run) || !homeWindowOpen(run)) return null;
  const home = new Set(run.homeSafe ?? []);
  // Chi ha detto "non c'ero" non serve che segnali.
  const absent = new Set((run.checkins ?? []).filter((c) => !c.present).map((c) => c.runnerId));
  const expected = run.participants.filter((p) => !absent.has(p));
  const missing = expected.filter((p) => !home.has(p));
  const iAmHome = home.has(me.id);
  const lead = me.id === run.organizerId || me.id === run.sweeperId;

  async function toggle() {
    setBusy(true);
    setErr(null);
    try {
      await call(`/api/runs/${run.id}/home`, { home: !iAmHome });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`card safe-home ${iAmHome ? "on" : ""}`} style={{ marginTop: 12 }}>
      <div className="safe-home-head">
        <span className="safe-home-ico">
          <Icon name={iAmHome ? "check" : "moon"} size={22} stroke={2.4} />
        </span>
        <div>
          <b>{iAmHome ? "Sei a casa: il gruppo lo sa" : "Tutto bene, sei a casa?"}</b>
          <small className="muted">
            {home.size} su {expected.length} a casa{missing.length === 0 ? " · tutti rientrati" : ""}
          </small>
        </div>
      </div>
      {!absent.has(me.id) && (
        <button className={`btn ${iAmHome ? "" : "btn-primary"} btn-lg safe-home-btn`} onClick={toggle} disabled={busy}>
          {iAmHome ? "Non sono ancora a casa" : "Sono a casa"}
        </button>
      )}
      <ul className="safe-home-list">
        {expected.map((id) => {
          const r = runners.get(id);
          if (!r) return null;
          return (
            <li key={id} className={home.has(id) ? "on" : ""}>
              <Avatar runner={r} size={30} />
              <span>{id === me.id ? "Tu" : r.name.split(" ")[0]}</span>
              <span className="safe-home-state" aria-label={home.has(id) ? "A casa" : "Non ancora"}>
                <Icon name={home.has(id) ? "check" : "hourglass"} size={15} stroke={2.4} />
              </span>
            </li>
          );
        })}
      </ul>
      {lead && missing.length > 0 && (
        <p className="small muted flush">Organizzi o fai da chiudifila: se qualcuno non segnala, scrivigli nella chat.</p>
      )}
      {err && <p className="error-text small">{err}</p>}
    </section>
  );
}
