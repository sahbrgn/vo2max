# Pubblicare Nafas Run Club sul Google Play Store

L'app Android è un "involucro" (Trusted Web Activity) attorno al sito pubblicato: si apre a schermo intero, con la sua icona,
e ogni aggiornamento del sito arriva subito anche nell'app, senza ripubblicarla sullo Store.

> Le regole e i menu di Google cambiano spesso: quelli qui sotto valgono a fine 2025. Se qualcosa non torna,
> fa fede la [guida ufficiale della Play Console](https://support.google.com/googleplay/android-developer).

## Prima di iniziare

- [ ] L'app è online con il suo link ([docs/PUBBLICARE.md](PUBBLICARE.md)), con **login via email funzionante**
      (`RESEND_API_KEY` impostata) e **informativa privacy completata** (`NEXT_PUBLIC_PRIVACY_OWNER`,
      `NEXT_PUBLIC_PRIVACY_EMAIL`). Fai rileggere l'informativa a chi se ne intende: è un modello, non una consulenza legale.
- [ ] Meglio con un **dominio tuo** (es. `nafas.run`) invece di `vercel.app`: il nome del pacchetto Android
      di solito lo richiama al contrario (`run.nafas.app`) e il dominio non cambia più. Si collega su Vercel → Settings → Domains.
- [ ] **Account sviluppatore Google Play**: [play.google.com/console](https://play.google.com/console), 25 dollari una
      tantum, verifica dell'identità con documento (può richiedere qualche giorno).

## 1. Genera il pacchetto Android con PWABuilder

1. Vai su [pwabuilder.com](https://www.pwabuilder.com) e inserisci l'indirizzo della tua app.
2. Controlla il punteggio: manifest, icone e service worker sono già pronti in Nafas.
3. **Package for stores → Android → Generate package**. Nelle opzioni:
   - **Package ID**: ad esempio `run.nafas.app`. **Non potrai più cambiarlo**: sceglilo pensando al dominio che userai.
   - **App name** `Nafas Run Club`, **Short name** `Nafas` (è il nome che compare sotto l'icona).
   - **Signing key**: *Create new*. Inserisci i tuoi dati e una password robusta.
4. Scarica lo zip. Contiene:
   - il file **`.aab`** da caricare sullo Store;
   - **`signing.keystore`** e **`signing-key-info.txt`**: la chiave con cui firmi l'app.
     **Conservali al sicuro e fanne una copia di backup**: senza, non potrai pubblicare aggiornamenti dell'app.
     Non metterli nel repository.

## 2. Crea l'app nella Play Console

1. **Crea app**: nome `Nafas Run Club` (esistono altre app chiamate solo "Nafas"), lingua predefinita Italiano, tipo *App*, *Gratuita*.
2. Compila **Contenuti dell'app** (menu a sinistra). Le risposte per Nafas:

   | Sezione | Cosa rispondere |
   |---|---|
   | Norme sulla privacy | `https://<il-tuo-dominio>/privacy` |
   | Eliminazione dell'account | Sì, gli utenti possono creare un account. Link web: `https://<il-tuo-dominio>/elimina-account` |
   | Accesso all'app | Alcune funzioni richiedono l'accesso. Fornisci a Google un'email di prova a cui hai accesso e spiega che il login è via link email (oppure abilita `NEXT_PUBLIC_DEMO_PROFILES=on` e indica di usare i runner di esempio nella pagina Profilo). |
   | Annunci | Nessun annuncio |
   | Classificazione dei contenuti | Questionario: app social/community; gli utenti possono comunicare tra loro (chat delle uscite) |
   | Pubblico di destinazione | 18+ (o 16+); non rivolta ai bambini |
   | App di notizie, salute, governo… | No |

3. **Sicurezza dei dati**. Dati raccolti, tutti *obbligatori per il funzionamento*, *non condivisi con terze parti*,
   *crittografati in transito*, *eliminabili su richiesta*:
   - **Informazioni personali → Indirizzo email**: gestione dell'account.
   - **Informazioni personali → Nome**: funzionalità dell'app (visibile agli altri utenti).
   - **Messaggi → Altri messaggi in-app**: funzionalità dell'app (chat delle uscite).
   - **Posizione → Posizione approssimativa**: *no*, perché il quartiere lo scegli tu da un elenco e non viene rilevato dal
     telefono. Se un giorno l'app usa il GPS, va aggiornato.
   - **Salute e fitness**: i ritmi di corsa inseriti a mano possono rientrare in *Informazioni sul fitness*: dichiarali,
     per prudenza.

## 3. Scheda dello Store

I materiali grafici sono in [`docs/play-store/`](play-store). Logo ufficiale: figura che corre a linea singola più la scritta "Nafas Run Club" in Outfit. L'icona con la scritta si usa solo a 512 px (store); sul telefono e come favicon c'è solo la figura, perché sotto i 48 px la scritta non si legge.

| Elemento | File |
|---|---|
| Icona 512×512 dello store (figura + scritta "Nafas Run Club") | `icon-512-store.png` |
| Grafica in evidenza 1024×500 | `feature-graphic-1024x500.png` |
| Screenshot del telefono (min. 2) | `screenshot-1-home.png`, `screenshot-2-uscita.png`, `screenshot-3-filtri.png`, `screenshot-4-organizza.png`, `screenshot-5-ritrovo.png` |

Testi proposti (modificali come vuoi):

**Nome** (max 30): `Nafas Run Club`

**Descrizione breve** (max 80):
`Trova chi corre verso il tuo stesso sogno.`

**Descrizione completa**:

```
Nafas è per chi si concede, ancora una volta, la possibilità di stupirsi. (Nafas, in arabo, significa "respiro".)

Trova chi corre verso il tuo stesso sogno.

Con Nafas Run Club trovi persone che corrono al tuo ritmo, vicino a casa: dall'alzaia del Naviglio Grande all'Idroscalo, dal Monte Stella al Parco Nord.

• IL TUO RITMO, NON QUELLO DEGLI ALTRI
Inserisci il ritmo facile e il ritmo maratona: ogni uscita ti dice subito se fa per te ("Il tuo ritmo", "Ritmo vicino", "Fuori ritmo"). Un lungo, una corsa facile e un medio si confrontano con ritmi diversi, come farebbe un allenatore.

• USCITE DI GRUPPO VICINO A CASA
Lunghi della domenica, corse facili dopo il lavoro, medi e ripetute. Filtra per giorno, orario, tipo di allenamento e distanza da casa.

• ORGANIZZA IN UN MINUTO
Una procedura guidata in 5 passi: tipo di allenamento, giorno e ora, ritrovo, distanza e ritmo. Si iscrive solo chi sta davvero con il gruppo.

• LA MAPPA DEI RITROVI DI MILANO
Darsena, Idroscalo, Monte Stella, Parco Nord, Martesana e altri, con le informazioni che servono a chi corre: acqua, fondo, illuminazione.

• CHAT PER OGNI USCITA
Ritrovo, rifornimenti, cambi di programma: tutto nel posto giusto, non in un gruppo WhatsApp infinito.

Accesso senza password con un link via email. Puoi eliminare il tuo account e tutti i tuoi dati in qualsiasi momento dall'app.
```

**Categoria**: Salute e fitness (oppure Sport). **Tag**: corsa, running, maratona.

## 4. Collega sito e app (importante)

Senza questo passaggio l'app mostra in alto la barra del browser con l'indirizzo.

1. Play Console → la tua app → **Test e rilascio → Configurazione → Integrità dell'app → Firma dell'app**.
2. Copia l'**impronta SHA-256 del certificato della chiave di firma dell'app**. Copia anche quella del
   *certificato della chiave di caricamento* (la chiave di PWABuilder).
3. Su Vercel → Settings → Environment Variables aggiungi:
   | Nome | Valore |
   |---|---|
   | `ANDROID_PACKAGE_NAME` | il Package ID scelto, es. `run.nafas.app` |
   | `ANDROID_SHA256_FINGERPRINTS` | le due impronte, separate da una virgola |
4. Ripubblica (Deployments → Redeploy) e controlla che `https://<il-tuo-dominio>/.well-known/assetlinks.json`
   mostri il nome del pacchetto e le impronte.

## 5. Test chiuso, poi pubblicazione

Per gli **account personali creati di recente** Google chiede un **test chiuso con almeno 12 tester per 14 giorni
consecutivi** prima di poter pubblicare per tutti. Gli account di organizzazioni ne sono esenti.

1. **Test e rilascio → Test → Test chiuso → Crea traccia**, carica il `.aab`.
2. Aggiungi i tester tramite un elenco di email (o un Google Group). Un club di corsa è perfetto: chiedi a tutti di
   installare l'app dal link di partecipazione e di **tenerla installata** per tutti i 14 giorni.
3. Passati i 14 giorni chiedi l'**accesso alla produzione** (Dashboard), rispondi alle domande sul test e invia.
   La revisione di Google richiede di solito da qualche giorno a una settimana.

## Aggiornamenti

- **Modifiche all'app** (pagine, funzioni, testi): basta pubblicarle sul sito, l'app le mostra subito.
- **Ogni anno** Google alza la versione minima di Android richiesta (*target API level*): rigenera il pacchetto con
  PWABuilder usando **la stessa chiave** (`signing.keystore`) e un *version code* più alto, poi caricalo come nuova release.

## Note

- Il link di accesso ricevuto via email può aprirsi in Chrome invece che nell'app: va bene lo stesso, perché l'app e
  Chrome condividono l'accesso. Basta aprirlo sullo stesso telefono.
- iPhone: l'App Store non accetta app che sono solo un sito impacchettato. Su iPhone si usa "Aggiungi alla schermata Home".
