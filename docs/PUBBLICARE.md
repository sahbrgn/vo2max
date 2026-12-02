# Pubblicare Nafas online

Alla fine avrai un link (tipo `https://nafas.vercel.app`) che si apre da qualsiasi telefono e si può installare sulla schermata Home.
Servono tre account gratuiti: **Supabase** (il database), **Resend** (le email di accesso) e **Vercel** (che fa girare l'app).
Tempo stimato: 30–40 minuti. Per il Play Store, dopo questa guida, segui [PLAY-STORE.md](PLAY-STORE.md).

---

## 1. Crea il database su Supabase

1. Vai su [supabase.com](https://supabase.com) e registrati (anche con l'account GitHub).
2. **New project**:
   - *Name*: `nafas`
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

Quando una nuova versione dell'app aggiunge tabelle, ripeti questo passo: lo schema si può rieseguire senza perdere dati.

## 3. Configura l'invio delle email (Resend)

Il login avviene con un link via email, quindi l'app deve poter inviare email.

1. Registrati su [resend.com](https://resend.com).
2. **API Keys → Create API Key** (permesso *Sending access*). Copia la chiave (inizia con `re_`): è la tua
   **`RESEND_API_KEY`**. Anche questa è come una password.
3. **Domains → Add Domain**: aggiungi il tuo dominio (es. `nafas.run`) e inserisci presso il tuo registrar i record DNS
   che Resend ti indica. Finché il dominio non è verificato, Resend consegna le email **solo al tuo indirizzo**:
   va bene per provare, non per far entrare altre persone.
4. Il mittente sarà, per esempio, `Nafas Run Club <accesso@nafas.run>`: è la tua **`EMAIL_FROM`**.
   Finché non hai un dominio verificato usa `Nafas Run Club <onboarding@resend.dev>`.

## 4. Pubblica su Vercel

1. Il codice deve essere sul branch principale (`main`) del repository GitHub. Se è su un altro branch, unisci prima le modifiche in `main` (con una pull request).
2. Vai su [vercel.com](https://vercel.com), registrati con GitHub e premi **Add New → Project**.
3. Importa il repository `vo2max` (il nome del repository resta quello storico). Vercel riconosce da solo che è un progetto Next.js.
4. Apri **Environment Variables** e aggiungi:
   | Nome | Valore |
   |---|---|
   | `DATABASE_URL` | la stringa del punto 1 |
   | `RESEND_API_KEY` | la chiave del punto 3 |
   | `EMAIL_FROM` | il mittente del punto 3 |
   | `APP_URL` | l'indirizzo dell'app, es. `https://nafas.vercel.app` (puoi aggiungerlo dopo il primo deploy) |
   | `NEXT_PUBLIC_PRIVACY_OWNER` | il tuo nome (o della tua associazione/azienda), mostrato nell'informativa privacy |
   | `NEXT_PUBLIC_PRIVACY_EMAIL` | l'email a cui gli utenti possono scrivere per la privacy |
   | `NEXT_PUBLIC_DEMO_PROFILES` | `on` *(facoltativo: mostra i runner di esempio nella pagina Profilo, utile per le demo)* |
5. Premi **Deploy**. Dopo un paio di minuti ricevi il link.

Da qui in poi, ogni modifica che arriva su `main` viene pubblicata in automatico.

## 5. Installa l'app sul telefono

- **iPhone (Safari)**: apri il link → tasto **Condividi** → **Aggiungi alla schermata Home**.
- **Android (Chrome)**: apri il link → menu **⋮** → **Installa app** (oppure *Aggiungi a schermata Home*).

L'app si apre a schermo intero con la sua icona, come un'app vera.

---

## Prima di condividere il link con molte persone

- Completa e fai rileggere l'**informativa privacy** (`/privacy`): è un modello da adattare, non una consulenza legale.
- Manca ancora la **moderazione**: segnalare o bloccare un utente, rimuovere messaggi.

## Problemi comuni

| Sintomo | Causa probabile |
|---|---|
| La pagina dice "Impossibile caricare i dati" | `DATABASE_URL` mancante o sbagliata su Vercel (dopo averla corretta: *Deployments → Redeploy*). |
| `password authentication failed` | Password errata nella stringa, o con caratteri speciali. |
| `relation "runners" does not exist` | Le tabelle non sono state create: ripeti il passo 2. |
| Errori di connessione con porta 5432 | Stai usando la connessione diretta: usa il *Transaction pooler* (porta 6543). |
| "L'invio delle email non è configurato" | Manca `RESEND_API_KEY` su Vercel. |
| L'email di accesso non arriva | Dominio non ancora verificato su Resend (arrivano solo al tuo indirizzo), oppure è finita nello spam. |
| Il link nell'email porta a un indirizzo sbagliato | Imposta `APP_URL` con l'indirizzo pubblico dell'app. |
