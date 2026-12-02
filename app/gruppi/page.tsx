"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "../../components/AppState";
import { Icon } from "../../components/Icon";
import { zoneRuns } from "../../lib/groups";
import { NEIGHBORHOODS, ZONE_GROUPS, type Neighborhood } from "../../lib/milano";
import { formatStamp } from "../../lib/time";
import type { GroupSummary } from "../../lib/types";

export default function GroupsPage() {
  const { me, runs, runners, loading, call } = useApp();
  const [summaries, setSummaries] = useState<GroupSummary[] | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/groups", { cache: "no-store" });
    if (res.ok) setSummaries(await res.json());
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load, me?.id]);

  const byZone = useMemo(() => new Map((summaries ?? []).map((s) => [s.zoneId, s])), [summaries]);
  const mine = NEIGHBORHOODS.filter((z) => byZone.get(z.id)?.isMember).sort((a, b) =>
    a.id === me?.neighborhood ? -1 : b.id === me?.neighborhood ? 1 : (byZone.get(b.id)?.lastMessage?.at ?? "").localeCompare(byZone.get(a.id)?.lastMessage?.at ?? ""),
  );
  const q = query.trim().toLowerCase();
  const others = NEIGHBORHOODS.filter((z) => !byZone.get(z.id)?.isMember && (!q || z.name.toLowerCase().includes(q)));

  async function join(zoneId: string) {
    setBusy(zoneId);
    setErr(null);
    try {
      await call(`/api/groups/${zoneId}/join`, { action: "join" });
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (loading || summaries === null) return <p className="muted">Caricamento…</p>;

  const row = (z: Neighborhood, member: boolean) => {
    const s = byZone.get(z.id);
    const upcoming = zoneRuns(z, runs).length;
    const last = s?.lastMessage;
    return (
      <div key={z.id} className="card group-row">
        <Link href={`/gruppi/${z.id}`} className="group-link">
          <span className="group-badge" aria-hidden>
            {z.name.slice(0, 2).toUpperCase()}
          </span>
          <span className="group-main">
            <b>
              {z.name}
              {z.id === me?.neighborhood && <span className="badge">La tua zona</span>}
            </b>
            {member && last ? (
              <small className="group-last">
                {runners.get(last.authorId)?.name.split(" ")[0] ?? "Runner"}: {last.text}
              </small>
            ) : (
              <small>
                {s?.members ?? 0} {s?.members === 1 ? "membro" : "membri"} · {upcoming} {upcoming === 1 ? "uscita in programma" : "uscite in programma"}
              </small>
            )}
          </span>
          {member && last && <span className="group-time">{formatStamp(last.at)}</span>}
        </Link>
        {!member && me && (
          <button className="btn btn-sm" disabled={busy === z.id} onClick={() => join(z.id)}>
            Unisciti
          </button>
        )}
      </div>
    );
  };

  return (
    <>
      <header className="page-title">
        <h1>Gruppi di zona</h1>
        <p>Chiacchiera con chi corre vicino a te e scopri le uscite della tua zona.</p>
      </header>

      {!me ? (
        <div className="card empty">
          <p className="flush">Accedi e crea il profilo: entrerai in automatico nel gruppo della tua zona.</p>
          <Link href="/profilo?next=%2Fgruppi" className="btn btn-primary btn-block">
            Accedi
          </Link>
        </div>
      ) : (
        <section className="section">
          <div className="section-title">
            <h2>I tuoi gruppi</h2>
          </div>
          {mine.length === 0 ? (
            <p className="muted">Non fai parte di nessun gruppo. Unisciti a uno qui sotto.</p>
          ) : (
            <div className="stack">{mine.map((z) => row(z, true))}</div>
          )}
        </section>
      )}

      <section className="section">
        <div className="section-title">
          <h2>Tutti i gruppi</h2>
        </div>
        <label className="search">
          <Icon name="search" size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca un quartiere o un comune" aria-label="Cerca un gruppo" />
        </label>
        {err && <p className="error-text">{err}</p>}
        {ZONE_GROUPS.map((g) => {
          const list = others.filter((z) => z.kind === g.kind);
          if (list.length === 0) return null;
          return (
            <div key={g.kind}>
              <div className="day-head">
                <strong>{g.label}</strong>
                <span>{list.length}</span>
              </div>
              <div className="stack">{list.map((z) => row(z, false))}</div>
            </div>
          );
        })}
        {others.length === 0 && <p className="muted">Nessun gruppo trovato per “{query}”.</p>}
      </section>
    </>
  );
}
