# Nafas Run Club · Corri insieme a Milano

> *Nafas è per chi si concede, ancora una volta, la possibilità di stupirsi.*
> (Nafas, in arabo, significa "respiro".)

L'app si chiama **Nafas** (sotto l'icona) e la community **Nafas Run Club** (nome completo, anche sugli store).
Il repository mantiene il nome storico `vo2max`.

Community di corsa per città: trova runner con il tuo ritmo e uscite di gruppo vicino a casa.
Prototipo che parte da **Milano**.

## Cosa fa il prototipo

Interfaccia pensata per il telefono: tema bianco e nero, scuro con sfumatura dal nero al grigio (chiaro o automatico dal profilo), barra di navigazione
in basso (Uscite, Mappa, Organizza, Profilo), schede con giorno e ora, luogo, km, ritmo, posti liberi e pulsante
"Partecipo", uscite raggruppate per giorno, filtri rapidi più un pannello "Filtri", creazione guidata in 5 passi.

- **Accesso senza password** con un link via email; **eliminazione dell'account** dall'app e dal web.
- **Profilo runner**: ritmo facile, ritmo maratona, zona (15 quartieri di Milano o 26 comuni della prima cintura) e gara obiettivo.
- **Uscite di gruppo**: easy, lunghi, medi e ripetute, con punto di ritrovo, distanza, fascia di ritmo e posti disponibili.
- **Compatibilità di ritmo**: ogni uscita viene etichettata come *Il tuo ritmo*, *Ritmo vicino* o *Fuori ritmo*, a seconda del tipo di allenamento (un lungo si confronta con un ritmo diverso da quello di una corsa facile).
- **Consigliate per te**: uscite compatibili con il tuo ritmo, ordinate per distanza da casa.
- **Filtri**: tipo, giorno, fascia oraria, zona (Milano o comuni vicini), distanza da casa, solo gruppi compatibili.
- **Iscrizione e chat** per ogni uscita.
- **Gruppi di zona**: uno per ogni quartiere e comune, con chat aggiornata ogni pochi secondi, membri e prossime
  uscite della zona. Si entra in automatico nel gruppo della propria zona; ci si può unire ad altri o uscirne.
- **Il sogno comune**: nel profilo "Il mio sogno" (una gara di Milano e dintorni, un traguardo personale o testo
  libero); in home "Corrono verso il tuo stesso sogno" (stesso obiettivo, ritmo simile) e le uscite di preparazione;
  pagina **Gare** con chi si prepara per ogni gara. Le gare (Milano, Monza e dintorni) in `lib/dreams.ts` vengono dai siti ufficiali e da Finishers, verificate il 2 dicembre 2026, con distanze e fonti; se la data non è pubblicata l'app indica il periodo e "da confermare".
- **Foto profilo** facoltativa (ridotta nel telefono prima dell'invio).
- **Sicurezza nelle chat**: segnalazione dei messaggi (nascosti a tutti dopo 3 segnalazioni), blocco degli utenti.
- **Organizza un'uscita** in 5 passi guidati, con ritmo e titolo proposti in base al profilo.
- **Mappa dei ritrovi** milanesi (Darsena, Idroscalo, Monte Stella, Parco Nord, Martesana…) con informazioni pratiche: acqua, fondo, illuminazione.
- **Installabile sul telefono**: icona e apertura a schermo intero con "Aggiungi a schermata Home", pagina "sei offline",
  pronta per il **Google Play Store** (Trusted Web Activity).

Tutti gli orari sono gestiti nel fuso di Milano, a prescindere da dove gira il server.

## Avvio

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # test della logica (ritmi, orari, compatibilità, validazione)
npm run build      # build di produzione
```

Senza configurazione i dati stanno in `data/db.json`, creato al primo avvio con 10 runner e 12 uscite di esempio
nelle due settimane successive. Per ripartire da zero basta cancellare il file.
In sviluppo il link di accesso compare direttamente a schermo (non serve configurare le email) e dalla pagina
**Profilo** puoi anche entrare come uno dei runner di esempio.

Per aprirla dal telefono sulla stessa rete Wi-Fi: `npm run dev -- -H 0.0.0.0` e poi `http://<IP-del-computer>:3000`.

## Database e pubblicazione online

Con la variabile `DATABASE_URL` impostata l'app usa **Postgres** (per esempio Supabase) al posto del file:

```bash
DATABASE_URL="postgresql://..." npm run db:setup -- --seed   # crea le tabelle e i dati di esempio
DATABASE_URL="postgresql://..." npm run dev
```

Guide passo passo:
- **[docs/PUBBLICARE.md](docs/PUBBLICARE.md)**: link pubblico con Supabase, Resend e Vercel; installazione sul telefono.
- **[docs/PLAY-STORE.md](docs/PLAY-STORE.md)**: pacchetto Android, scheda dello Store (testi e immagini in `docs/play-store/`), test chiuso.

Tutte le variabili d'ambiente sono descritte in [`.env.example`](.env.example).

I test dell'archivio girano sempre sul file; per provarli anche su Postgres (il database indicato viene **svuotato**):

```bash
TEST_DATABASE_URL="postgres://postgres:postgres@localhost:5432/nafas_test" npm test
```

## Struttura

```
app/              pagine (Next.js App Router) e API (app/api)
components/       componenti condivisi e stato del client
lib/
  milano.ts       quartieri, comuni vicini e punti di ritrovo, con coordinate
  match.ts        compatibilità di ritmo, filtri, consigli
  pace.ts         conversione e formattazione dei ritmi
  time.ts         orari nel fuso Europe/Rome
  validate.ts     validazione degli input delle API
  seed.ts         dati di esempio
  ui.ts           raggruppamento per giorno, filtri rapidi, titoli proposti
  store/          accesso ai dati: file JSON (sviluppo) o Postgres (produzione)
  auth.ts         sessioni, cookie e link di accesso
  email.ts        invio delle email (Resend)
db/schema.sql     tabelle del database
scripts/          installazione del database
docs/             guida alla pubblicazione
tests/            test con Vitest
```

## Limiti del prototipo (da fare prima di andare online)

- La chat si aggiorna solo ricaricando o inviando un messaggio (niente tempo reale).
- Nessuna moderazione (segnalazioni, blocco utenti) né funzioni di sicurezza (gruppi solo donne, condivisione della posizione).
- Ritmi inseriti a mano: il prossimo passo naturale è l'import da Strava.
