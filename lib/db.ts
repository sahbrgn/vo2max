import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { buildSeed } from "./seed";
import type { Db } from "./types";

/**
 * Archivio del prototipo: un file JSON locale, precaricato con dati di esempio.
 * Va sostituito da un database vero (es. Postgres + PostGIS) prima di andare online.
 */
const DB_PATH = process.env.VO2MAX_DB ?? path.join(process.cwd(), "data", "db.json");

export function readDb(): Db {
  if (!fs.existsSync(DB_PATH)) {
    const seed = buildSeed();
    writeDb(seed);
    return seed;
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf8")) as Db;
}

export function writeDb(db: Db): void {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const tmp = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
}

/** Legge, modifica e salva in un colpo solo. */
export function updateDb<T>(fn: (db: Db) => T): T {
  const db = readDb();
  const result = fn(db);
  writeDb(db);
  return result;
}

export function newId(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}
