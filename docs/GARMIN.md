# Collegare Garmin (e Strava) a Nafas

Oggi l'app legge i file delle corse (GPX, FIT, TCX, zip di Garmin Connect) caricati a mano.
Il collegamento automatico richiede il permesso di Garmin. Questa guida spiega come chiederlo e cosa
succede dopo.

## 1. Cosa serve prima di fare domanda

- **Un soggetto legale.** Garmin accetta solo aziende e organizzazioni, non privati. Va bene una ditta
  individuale, una società o un'associazione sportiva (ASD) con codice fiscale o partita IVA.
- **Il sito dell'app online**, per esempio il dominio su Vercel.
- **La privacy policy pubblica**, cioè la pagina `/privacy` dell'app. Imposta `NEXT_PUBLIC_PRIVACY_OWNER`
  e `NEXT_PUBLIC_PRIVACY_EMAIL` su Vercel, così titolare ed email non restano tra parentesi quadre.
- **Un'email di contatto** del titolare.

## 2. Dove fare domanda

Garmin Connect Developer Program: <https://developer.garmin.com/gc-developer-program/>.
Si compila il modulo di richiesta e si chiede l'accesso all'**Activity API**: arrivano le corse appena
l'orologio le sincronizza. Non costa niente; l'approvazione dipende da Garmin e i tempi non sono garantiti.

## 3. Testo da usare nella domanda (in inglese, da adattare)

> **App name:** Nafas Run Club
>
> **Organization:** [ragione sociale / nome dell'associazione], Milan, Italy
>
> **Website:** [https://…] · **Privacy policy:** [https://…/privacy]
>
> **Description:** Nafas Run Club is a free community web app (PWA) that helps people in Milan find
> group runs that match their pace and neighborhood. Members create and join group runs, cheer each
> other after the run and take part in a monthly "zone vs zone" community challenge.
>
> **Why we need the Activity API:** after a group run, members confirm they attended. Today they upload
> the FIT/GPX file by hand. With the Activity API, a member who connects their Garmin account would see
> their run automatically linked to the group run they joined, so their kilometers count for their
> neighborhood in the monthly challenge.
>
> **Data we use:** activity start time, type, distance, duration, elevation gain and a simplified route
> (max 300 points, with the first and last 200 m removed for privacy). We do not use health or
> wellness data. Activities are visible only to the member; other members only see that the person
> attended the group run. Members can disconnect Garmin and delete any activity or their whole account
> at any time from the app.
>
> **Users:** [numero di iscritti attuali] members today, mostly in the Milan area.
>
> **Attribution:** we will show "Garmin" attribution and follow the Garmin brand guidelines wherever
> Garmin data is displayed.

## 4. Strava (alternativa o in più)

Su <https://www.strava.com/settings/api> si crea l'app. Il livello base ha dei limiti:
- massimo 10 atleti;
- ognuno vede solo i propri dati;
- serve un abbonamento Strava.

Per avere più utenti bisogna chiedere a Strava l'accesso esteso. La descrizione è la stessa di sopra.

## 5. Cosa faccio io quando arriva l'approvazione

Le chiavi (client id e secret) vanno **solo su Vercel**, mai in chat. L'app è già pronta:

- le corse hanno un campo `source` (`garmin` / `strava`) e un `externalId`, così la stessa corsa non
  entra due volte;
- il lettore dei file FIT (`lib/track/fit.ts`) funziona anche sul server, quindi legge il file che manda
  Garmin;
- il collegamento all'uscita e la conferma del "c'ero" (`addActivity`) sono gli stessi del caricamento
  a mano.

Da aggiungere a quel punto:
- il pulsante "Collega Garmin" (OAuth);
- l'indirizzo che riceve le corse da Garmin;
- "Scollega" nel profilo;
- la scritta "Garmin" accanto alle corse importate.
