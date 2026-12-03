"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useApp } from "../../components/AppState";
import { EventCard, upcomingEvents } from "../../components/Events";
import { Icon } from "../../components/Icon";

/** Eventi del club: gare a cui andiamo insieme, ritrovi, allenamenti speciali. */
export default function EventsPage() {
  const { events, me, loading, error } = useApp();
  const list = useMemo(() => upcomingEvents(events), [events]);

  if (loading) return <p className="muted">Caricamento…</p>;
  if (error) return <p className="error-text">{error}</p>;

  return (
    <>
      <div className="topbar">
        <Link href="/" className="icon-btn" aria-label="Indietro">
          <Icon name="back" size={20} />
        </Link>
      </div>
      <header className="hello">
        <h1>Eventi del club</h1>
        <p className="small">Gare insieme, ritrovi, allenamenti speciali.</p>
      </header>
      {list.length === 0 ? (
        <div className="card empty">
          <p className="flush">Nessun evento in programma.</p>
        </div>
      ) : (
        <div className="stack">
          {list.map((e) => (
            <EventCard key={e.id} e={e} me={me} />
          ))}
        </div>
      )}
      {me && (
        <Link href="/eventi/nuovo" className="btn btn-block" style={{ marginTop: 16 }}>
          <Icon name="plus" size={20} /> Organizza un evento
        </Link>
      )}
    </>
  );
}
