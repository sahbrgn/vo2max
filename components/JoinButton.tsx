"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { isFull } from "../lib/match";
import { womenOnlyLocked } from "../lib/safety";
import { waitPosition } from "../lib/series";
import type { Run } from "../lib/types";
import { useApp } from "./AppState";
import { Icon } from "./Icon";

/** Il pulsante principale di una scheda: Partecipo / Ci sei / Al completo… */
export function JoinButton({ run, size = "md" }: { run: Run; size?: "md" | "lg" }) {
  const { me, call } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cls = `btn btn-block ${size === "lg" ? "btn-lg" : ""}`;
  const past = new Date(run.startsAt) < new Date();
  const joined = !!me && run.participants.includes(me.id);

  if (past) return <button className={cls} disabled>Già partita</button>;
  if (me && run.organizerId === me.id)
    return (
      <Link href={`/uscite/${run.id}`} className={cls}>
        <Icon name="users" size={20} /> Organizzi tu
      </Link>
    );
  if (joined)
    return (
      <Link href={`/uscite/${run.id}`} className={cls}>
        <Icon name="check" size={20} stroke={2.6} /> Ci sei
      </Link>
    );
  if (womenOnlyLocked(run, me)) return <button className={cls} disabled>Solo donne</button>;
  const waiting = waitPosition(run, me?.id);
  if (waiting)
    return (
      <Link href={`/uscite/${run.id}`} className={cls}>
        <Icon name="hourglass" size={18} /> In attesa · {waiting}°
      </Link>
    );
  const full = isFull(run);

  async function join() {
    if (!me) {
      router.push(`/profilo?next=${encodeURIComponent(`/uscite/${run.id}`)}`);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await call(`/api/runs/${run.id}/join`, { action: full ? "wait" : "join" });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className={`${cls} ${full ? "" : "btn-primary"}`} onClick={join} disabled={busy}>
        {busy ? "Un attimo…" : full ? "Lista d'attesa" : "Partecipo"}
      </button>
      {err && <p className="error-text small" role="alert">{err}</p>}
    </>
  );
}
