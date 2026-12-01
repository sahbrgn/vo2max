# Pubblicare vo2max online

Alla fine avrai un link (tipo `https://vo2max.vercel.app`) che si apre da qualsiasi telefono e si può installare sulla schermata Home.
Servono due account gratuiti: **Supabase** (il database) e **Vercel** (che fa girare l'app). Tempo stimato: 20–30 minuti.

---

## 1. Crea il database su Supabase

1. Vai su [supabase.com](https://supabase.com) e registrati (anche con l'account GitHub).
2. **New project**:
   - *Name*: `vo2max`
   - *Database password*: generane una e **salvala** (ti servirà subito).
   - *Region*: **Central EU (Frankfurt)**, la più vicina all'Italia.
3. Quando il progetto è pronto, premi **Connect** in alto.
4. Scegli **Transaction pooler** e copia la stringa di connessione. Somiglia a questa:
   ```
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-eu-central-1.pooler.supabase.com:6543/postgres
   ```
5. Sostituisci `[YOUR-PASSWORD]` con la password del punto 2.
   Se la password contiene caratteri come `@ # / ? %`, rigenerala senza simboli (Settings → Database → Reset password): nella stringa darebbero problemi.

Questa stringa è la tua **`DATABASE_URL`**. Trattala come una password: non condividerla e non metterla nel codice.

## 2. Crea le tabelle (e, se vuoi, i dati di esempio)

**Opzione A, dal tuo computer** (crea le tabelle e carica i dati dimostrativi):

```bash
npm install
DATABASE_URL="postgresql://..." npm run db:setup -- --seed
```

Su Windows (PowerShell):

```powershell
$env:DATABASE_URL="postgresql://..."; npm run db:setup -- --seed
```

Senza `--seed` vengono create solo le tabelle, senza dati di esempio.
Il comando si può rieseguire: con `--seed` rinfresca le uscite dimostrative con date nuove senza toccare quelle vere.

**Opzione B, senza computer**: in Supabase apri **SQL Editor**, incolla il contenuto di [`db/schema.sql`](../db/schema.sql) e premi **Run**. L'app partirà vuota, senza dati di esempio.

## 3. Pubblica su Vercel

1. Il codice deve essere sul branch principale (`main`) del repository GitHub. Se è su un altro branch, unisci prima le modifiche in `main` (con una pull request).
2. Vai su [vercel.com](https://vercel.com), registrati con GitHub e premi **Add New → Project**.
3. Importa il repository `vo2max`. Vercel riconosce da solo che è un progetto Next.js.
4. Apri **Environment Variables** e aggiungi:
   | Nome | Valore |
   |---|---|
   | `DATABASE_URL` | la stringa del punto 1 |
   | `NEXT_PUBLIC_DEMO_PROFILES` | `on` *(facoltativo: mostra i runner di esempio nella pagina Profilo, utile per le demo)* |
5. Premi **Deploy**. Dopo un paio di minuti ricevi il link.

Da qui in poi, ogni modifica che arriva su `main` viene pubblicata in automatico.

## 4. Installa l'app sul telefono

- **iPhone (Safari)**: apri il link → tasto **Condividi** → **Aggiungi alla schermata Home**.
- **Android (Chrome)**: apri il link → menu **⋮** → **Installa app** (oppure *Aggiungi a schermata Home*).

L'app si apre a schermo intero con la sua icona, come un'app vera.

---

## Prima di condividere il link con molte persone

Il prototipo **non ha ancora un login**: il profilo è legato al browser. Va bene per una prova con amici o con un club,
ma tecnicamente chi conosce il funzionamento delle API potrebbe agire a nome di un altro runner.
Prima di un lancio pubblico vanno aggiunti:

- **login** (email con link magico oppure "Accedi con Strava");
- **moderazione** e la possibilità di segnalare utenti;
- **informativa privacy** (GDPR): si raccolgono nomi, zona e abitudini di allenamento.

## Problemi comuni

| Sintomo | Causa probabile |
|---|---|
| La pagina dice "Impossibile caricare i dati" | `DATABASE_URL` mancante o sbagliata su Vercel (dopo averla corretta: *Deployments → Redeploy*). |
| `password authentication failed` | Password errata nella stringa, o con caratteri speciali. |
| `relation "runners" does not exist` | Le tabelle non sono state create: ripeti il passo 2. |
| Errori di connessione con porta 5432 | Stai usando la connessione diretta: usa il *Transaction pooler* (porta 6543). |
