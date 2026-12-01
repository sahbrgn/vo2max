# vo2max · Corri insieme a Milano

Community di corsa per città: trova runner con il tuo ritmo e uscite di gruppo vicino a casa.
Prototipo che parte da **Milano**.

## Cosa fa il prototipo

- **Profilo runner**: ritmo facile, ritmo maratona, quartiere e gara obiettivo.
- **Uscite di gruppo**: easy, lunghi, medi e ripetute, con punto di ritrovo, distanza, fascia di ritmo e posti disponibili.
- **Compatibilità di ritmo**: ogni uscita viene etichettata come *Il tuo ritmo*, *Ritmo vicino* o *Fuori ritmo*, a seconda del tipo di allenamento (un lungo si confronta con un ritmo diverso da quello di una corsa facile).
- **Consigliate per te**: uscite compatibili con il tuo ritmo, ordinate per distanza da casa.
- **Filtri**: tipo, giorno, fascia oraria, distanza da casa, solo gruppi compatibili.
- **Iscrizione e chat** per ogni uscita.
- **Organizza un'uscita**, con fascia di ritmo suggerita in base al tuo profilo.
- **Mappa dei ritrovi** milanesi (Darsena, Idroscalo, Monte Stella, Parco Nord, Martesana…) con informazioni pratiche: acqua, fondo, illuminazione.

Tutti gli orari sono gestiti nel fuso di Milano, a prescindere da dove gira il server.

## Avvio

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # test della logica (ritmi, orari, compatibilità, validazione)
npm run build      # build di produzione
```

Al primo avvio viene creato `data/db.json` con 10 runner e 12 uscite di esempio nelle due settimane successive.
Per ripartire da zero basta cancellare il file. Dalla pagina **Profilo** puoi anche "entrare" come uno dei runner di esempio.

## Struttura

```
app/              pagine (Next.js App Router) e API (app/api)
components/       componenti condivisi e stato del client
lib/
  milano.ts       quartieri e punti di ritrovo, con coordinate
  match.ts        compatibilità di ritmo, filtri, consigli
  pace.ts         conversione e formattazione dei ritmi
  time.ts         orari nel fuso Europe/Rome
  validate.ts     validazione degli input delle API
  db.ts, seed.ts  archivio JSON locale e dati di esempio
tests/            test con Vitest
```

## Limiti del prototipo (da fare prima di andare online)

- **Nessuna autenticazione**: l'identità è un id salvato nel browser. Serve un login vero (email o Strava).
- **Archivio su file JSON**: va sostituito da un database (es. Postgres + PostGIS, o Supabase).
- La chat si aggiorna solo ricaricando o inviando un messaggio (niente tempo reale).
- Nessuna moderazione né funzioni di sicurezza (profili verificati, gruppi solo donne, condivisione della posizione).
- Ritmi inseriti a mano: il prossimo passo naturale è l'import da Strava.
