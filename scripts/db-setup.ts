/**
 * Crea le tabelle nel database indicato da DATABASE_URL e, con --seed,
 * carica (o rinfresca) i dati dimostrativi con date nelle prossime due settimane.
 *
 *   DATABASE_URL=postgres://... npm run db:setup
 *   DATABASE_URL=postgres://... npm run db:setup -- --seed
 */
import fs from "node:fs";
import path from "node:path";
import { buildSeed } from "../lib/seed";
import { PostgresStore } from "../lib/store/postgres";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("Imposta DATABASE_URL (la stringa di connessione del database).");
    process.exit(1);
  }
  const store = new PostgresStore(url);
  try {
    const schema = fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8");
    await store.sql.unsafe(schema);
    console.log("✓ Tabelle pronte");
    if (process.argv.includes("--seed")) {
      await store.seed(buildSeed());
      console.log("✓ Dati dimostrativi caricati");
    }
  } finally {
    await store.close();
  }
}

main().catch((e) => {
  console.error("Errore:", e.message);
  process.exit(1);
});
