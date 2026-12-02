import path from "node:path";
import { FileStore } from "./file";
import { PostgresStore } from "./postgres";
import type { Store } from "./types";

export type { Store, StoreResult } from "./types";

const globalForStore = globalThis as unknown as { nafasStore?: Store };

/**
 * Con DATABASE_URL impostata usa Postgres (es. Supabase); altrimenti il file
 * data/db.json. L'istanza è condivisa per non aprire una connessione a ogni richiesta.
 */
export function getStore(): Store {
  if (!globalForStore.nafasStore) {
    const url = process.env.DATABASE_URL;
    globalForStore.nafasStore = url
      ? new PostgresStore(url)
      : new FileStore(process.env.NAFAS_DB ?? process.env.VO2MAX_DB ?? path.join(process.cwd(), "data", "db.json"));
  }
  return globalForStore.nafasStore;
}
