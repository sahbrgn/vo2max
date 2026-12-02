import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Informativa privacy · Nafas Run Club" };

// Da completare prima della pubblicazione: impostare queste variabili su Vercel.
const OWNER = process.env.NEXT_PUBLIC_PRIVACY_OWNER || "[Nome e cognome o ragione sociale del titolare]";
const CONTACT = process.env.NEXT_PUBLIC_PRIVACY_EMAIL || "[email di contatto]";
const UPDATED = "2 dicembre 2026";

export default function PrivacyPage() {
  return (
    <article className="narrow prose">
      <header className="page-title"><h1>Informativa privacy</h1></header>
      <p className="muted">Ultimo aggiornamento: {UPDATED}</p>

      <p>
        Questa informativa riguarda <strong>Nafas Run Club</strong> (app &quot;Nafas&quot;), la community per trovare
        persone con cui correre a Milano e dintorni.
      </p>

      <h2>Chi tratta i tuoi dati</h2>
      <p>
        Il titolare del trattamento è <strong>{OWNER}</strong>. Per qualsiasi richiesta sui tuoi dati scrivi a{" "}
        <strong>{CONTACT}</strong>.
      </p>

      <h2>Quali dati raccogliamo</h2>
      <ul>
        <li>
          <strong>Email</strong>: per inviarti il link di accesso. Non è visibile agli altri utenti.
        </li>
        <li>
          <strong>Profilo da runner</strong>: nome come lo inserisci, ritmo facile e ritmo maratona, quartiere di
          Milano o comune dell&apos;hinterland (non l&apos;indirizzo), gara obiettivo e presentazione facoltative. Sono visibili agli altri utenti.
        </li>
        <li>
          <strong>Genere</strong> (facoltativo): serve solo a permetterti di creare uscite &quot;solo donne&quot; e di
          iscriverti. Non è mai visibile agli altri utenti.
        </li>
        <li>
          <strong>Foto profilo</strong> (facoltativa): la carichi tu, ridotta a una piccola immagine; è visibile agli
          altri utenti accanto al tuo nome.
        </li>
        <li>
          <strong>Attività nell&apos;app</strong>: uscite che organizzi, iscrizioni, il ruolo di chiudifila e messaggi nelle chat
          delle uscite, visibili agli altri utenti. Il punto di ritrovo esatto, se chi organizza lo indica, lo vedono
          solo gli iscritti.
        </li>
        <li>
          <strong>Gruppi di zona</strong>: i gruppi di cui fai parte (entri in automatico in quello della zona del tuo
          profilo e puoi uscirne quando vuoi) e i messaggi che scrivi nelle loro chat, visibili solo agli altri membri
          del gruppo. Il numero di membri di ogni gruppo è visibile a tutti.
        </li>
        <li>
          <strong>Segnalazioni e blocchi</strong>: i messaggi, gli utenti e le uscite che segnali (con il motivo) e gli
          utenti che blocchi. Chi
          blocchi non riceve alcun avviso.
        </li>
        <li>
          <strong>Notifiche</strong> (facoltative): se le attivi, salviamo l&apos;indirizzo tecnico fornito dal tuo
          browser per recapitarle (un abbonamento per dispositivo) e le tue preferenze. Le disattivi quando vuoi dal
          profilo o dalle impostazioni del telefono.
        </li>
        <li>
          <strong>Dopo le uscite</strong>: la conferma &quot;c&apos;ero&quot; o &quot;non c&apos;ero&quot;, gli applausi e le foto
          dell&apos;uscita che carichi. Le conferme e gli applausi sono visibili agli altri utenti; le foto solo a chi
          era iscritto all&apos;uscita.
        </li>
        <li>
          <strong>Corse registrate</strong> (facoltative): se carichi il file di una corsa (GPX, FIT, TCX), il file
          viene letto nel tuo telefono e non arriva a noi. Salviamo solo data e ora, distanza, tempo, dislivello e un
          percorso semplificato, senza i primi e gli ultimi 200 metri. Le corse le vedi solo tu; se una corsa coincide
          con un&apos;uscita a cui eri iscritto, la colleghiamo a quell&apos;uscita e confermiamo il tuo &quot;c&apos;ero&quot;.
          Puoi togliere ogni corsa quando vuoi.
        </li>
        <li>
          <strong>Lista d&apos;attesa</strong>: le uscite al completo per cui ti metti in attesa, visibili agli altri
          utenti come le iscrizioni.
        </li>
        <li>
          <strong>Dati tecnici</strong>: un cookie di sessione indispensabile per restare collegato e i log tecnici
          dei fornitori di hosting (ad esempio l&apos;indirizzo IP). Non usiamo cookie di profilazione né pubblicità.
        </li>
      </ul>
      <p>
        Non accediamo alla posizione del tuo telefono: il percorso arriva solo dalle corse che scegli di caricare.
        Non raccogliamo i contatti della rubrica, altre foto oltre a quelle che carichi, dati sanitari diversi da
        distanza e tempo delle corse, né dati di pagamento.
      </p>

      <h2>Perché e su quale base</h2>
      <p>
        Trattiamo i dati per fornirti il servizio che hai chiesto: trovare e organizzare uscite di corsa di gruppo
        (art. 6.1.b GDPR, esecuzione del servizio). I dati tecnici servono alla sicurezza e al funzionamento
        dell&apos;app (art. 6.1.f, legittimo interesse).
      </p>

      <h2>Moderazione e sicurezza</h2>
      <p>
        Ogni messaggio, utente e uscita può essere segnalato; ogni utente può essere bloccato. Chi blocchi non può
        iscriversi alle tue uscite, e tu non vedi più i suoi messaggi e le sue uscite. Un messaggio segnalato sparisce
        subito per chi lo segnala; se lo segnalano 3 persone diverse
        viene nascosto a tutti. Le segnalazioni possono essere esaminate dal titolare per far rispettare un uso
        corretto della community, anche limitando l&apos;accesso di chi viola le regole. Per segnalare un problema
        urgente scrivi a <strong>{CONTACT}</strong>.
      </p>

      <h2>A chi li affidiamo</h2>
      <ul>
        <li>Vercel Inc. — hosting dell&apos;applicazione.</li>
        <li>Supabase Inc. — database, su server nell&apos;Unione Europea (Francoforte).</li>
        <li>Resend — invio delle email di accesso.</li>
        <li>OpenStreetMap — tessere della mappa (ricevono l&apos;indirizzo IP quando apri la mappa).</li>
        <li>Open-Meteo — previsioni meteo, richieste dal nostro server solo con le coordinate dei punti di ritrovo.</li>
        <li>
          Servizi push del tuo browser (Google, Apple, Mozilla o Microsoft) — recapitano le notifiche, se le attivi.
        </li>
      </ul>
      <p>
        Alcuni fornitori hanno sede negli Stati Uniti: il trasferimento avviene sulla base delle garanzie previste dal
        GDPR (Data Privacy Framework o clausole contrattuali standard). Non vendiamo i tuoi dati a nessuno.
      </p>

      <h2>Per quanto tempo</h2>
      <p>
        Finché hai un account. Le uscite passate restano visibili per 7 giorni. I link di accesso scadono dopo 20
        minuti e vengono cancellati entro un giorno; le sessioni scadono dopo 60 giorni. Gli abbonamenti alle notifiche si cancellano quando li disattivi o quando il browser li fa scadere.
      </p>

      <h2>I tuoi diritti</h2>
      <p>
        Puoi accedere ai tuoi dati, correggerli dal profilo, chiederne la portabilità, opporti al trattamento e{" "}
        <Link href="/elimina-account">cancellare il tuo account</Link> in qualsiasi momento, anche dall&apos;app.
        Puoi anche presentare reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).
      </p>

      <h2>Età minima</h2>
      <p>Il servizio è riservato a chi ha almeno 14 anni.</p>
    </article>
  );
}
