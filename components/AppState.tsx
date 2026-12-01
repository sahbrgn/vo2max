"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Db, Run, Runner } from "../lib/types";

const ME_KEY = "vo2max.meId";

interface AppState {
  loading: boolean;
  error: string | null;
  runs: Run[];
  runners: Map<string, Runner>;
  me: Runner | null;
  setMeId: (id: string | null) => void;
  refresh: () => Promise<void>;
  /** POST JSON e aggiorna i dati. Lancia un Error con il messaggio del server. */
  call: <T>(url: string, body: unknown, method?: string) => Promise<T>;
}

const Ctx = createContext<AppState | null>(null);

function readMeId(): string | null {
  try {
    return localStorage.getItem(ME_KEY);
  } catch {
    return null;
  }
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meId, setMeIdState] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setDb(await res.json());
      setError(null);
    } catch {
      setError("Impossibile caricare i dati. Riprova tra poco.");
    }
  }, []);

  useEffect(() => {
    setMeIdState(readMeId());
    refresh();
  }, [refresh]);

  const setMeId = useCallback((id: string | null) => {
    try {
      if (id) localStorage.setItem(ME_KEY, id);
      else localStorage.removeItem(ME_KEY);
    } catch {
      /* storage non disponibile: il profilo resta valido solo per questa sessione */
    }
    setMeIdState(id);
  }, []);

  const call = useCallback(
    async <T,>(url: string, body: unknown, method = "POST"): Promise<T> => {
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
    return {
      loading: db === null && error === null,
      error,
      runs: db?.runs ?? [],
      runners,
      me: (meId && runners.get(meId)) || null,
      setMeId,
      refresh,
      call,
    };
  }, [db, error, meId, setMeId, refresh, call]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp fuori da AppStateProvider");
  return v;
}
