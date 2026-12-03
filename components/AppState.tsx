"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { visibleRuns } from "../lib/safety";
import type { ClubEvent, Db, RaceGoer, Run, Runner } from "../lib/types";

interface Me {
  loggedIn: boolean;
  email: string | null;
  runner: Runner | null;
  demo: boolean;
  blocked: string[];
  reported: string[];
  vouched?: string[];
}

interface AppState {
  loading: boolean;
  error: string | null;
  runs: Run[];
  /** Eventi del club (senza quelli creati da chi ho bloccato). */
  events: ClubEvent[];
  /** Chi del club va a quale gara. */
  raceGoers: RaceGoer[];
  runners: Map<string, Runner>;
  /** Il profilo da runner dell'utente collegato (null se non ha ancora un profilo o non è collegato). */
  me: Runner | null;
  loggedIn: boolean;
  email: string | null;
  demo: boolean;
  /** Utenti che ho bloccato: i loro messaggi non li vedo. */
  blocked: Set<string>;
  /** Messaggi che ho segnalato: li nascondo subito. */
  reported: Set<string>;
  /** Runner per cui ho garantito ("Garantisco io"). */
  vouched: Set<string>;
  refresh: () => Promise<void>;
  /** Invia JSON e aggiorna i dati. Lancia un Error con il messaggio del server. */
  call: <T>(url: string, body?: unknown, method?: string) => Promise<T>;
}

const Ctx = createContext<AppState | null>(null);
const NOBODY: Me = { loggedIn: false, email: null, runner: null, demo: false, blocked: [], reported: [] };

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [state, who] = await Promise.all([
        fetch("/api/state", { cache: "no-store" }),
        fetch("/api/me", { cache: "no-store" }),
      ]);
      if (!state.ok || !who.ok) throw new Error("HTTP");
      setDb(await state.json());
      setMe(await who.json());
      setError(null);
    } catch {
      setError("Impossibile caricare i dati. Controlla la connessione e riprova.");
      setMe((m) => m ?? NOBODY);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const call = useCallback(
    async <T,>(url: string, body: unknown = {}, method = "POST"): Promise<T> => {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Qualcosa è andato storto.");
      await refresh();
      return data as T;
    },
    [refresh],
  );

  const value = useMemo<AppState>(() => {
    const runners = new Map((db?.runners ?? []).map((r) => [r.id, r]));
    const who = me ?? NOBODY;
    const blocked = new Set(who.blocked ?? []);
    return {
      loading: (db === null || me === null) && error === null,
      error,
      // Le uscite organizzate da chi ho bloccato non le vedo.
      runs: visibleRuns(db?.runs ?? [], blocked),
      events: (db?.events ?? []).filter((e) => !blocked.has(e.organizerId)),
      raceGoers: db?.raceGoers ?? [],
      runners,
      me: who.runner,
      loggedIn: who.loggedIn,
      email: who.email,
      demo: who.demo,
      blocked,
      reported: new Set(who.reported ?? []),
      vouched: new Set(who.vouched ?? []),
      refresh,
      call,
    };
  }, [db, me, error, refresh, call]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp fuori da AppStateProvider");
  return v;
}
