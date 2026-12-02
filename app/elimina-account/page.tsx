"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "../../components/AppState";
import { LoginForm } from "../../components/LoginForm";

/** Eliminazione dell'account: raggiungibile dall'app e dal web (richiesto da Google Play). */
export default function DeleteAccountPage() {
  const { loggedIn, email, demo, loading, call } = useApp();
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function remove() {
    setBusy(true);
    setErr(null);
    try {
      await call("/api/me", {}, "DELETE");
      setDone(true);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted">Caricamento…</p>;

  return (
    <div className="narrow">
      <header className="page-title"><h1>Elimina il tuo account</h1></header>

      {done ? (
        <div className="card form">
          <p className="flush">✅ Account eliminato. Tutti i tuoi dati sono stati cancellati.</p>
          <button className="btn" onClick={() => router.push("/")}>
            Torna alla home
          </button>
        </div>
      ) : (
        <>
          <section className="card">
            <h2 className="flush">Cosa viene cancellato</h2>
            <ul>
              <li>il tuo indirizzo email e l&apos;accesso a Nafas;</li>
              <li>il profilo da runner (nome, foto, ritmi, zona, gara obiettivo, presentazione);</li>
              <li>le uscite che hai organizzato, comprese quelle future;</li>
              <li>le tue iscrizioni alle uscite e la partecipazione ai gruppi di zona;</li>
              <li>tutti i messaggi che hai scritto, nelle chat delle uscite e dei gruppi;</li>
              <li>le segnalazioni che hai fatto e gli utenti che hai bloccato.</li>
            </ul>
            <p className="muted small flush">
              La cancellazione è immediata e definitiva. Le copie di sicurezza del database vengono sovrascritte entro 30
              giorni.
            </p>
          </section>

          {!loggedIn ? (
            <>
              <p>Per confermare che l&apos;account è tuo, accedi con la tua email:</p>
              <LoginForm next="/elimina-account" intro="Ti mandiamo un link: aprilo e potrai eliminare l'account." />
            </>
          ) : demo ? (
            <p className="note">Stai usando un runner di esempio: non c&apos;è nessun account da eliminare.</p>
          ) : (
            <div className="card form">
              <p className="flush">
                Account: <strong>{email}</strong>
              </p>
              <label className="check">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                Ho capito che l&apos;eliminazione è definitiva
              </label>
              {err && <p className="error-text">{err}</p>}
              <button className="btn btn-danger" disabled={!confirmed || busy} onClick={remove}>
                {busy ? "Eliminazione…" : "Elimina definitivamente"}
              </button>
            </div>
          )}
        </>
      )}
      <p className="muted small">
        <Link href="/privacy">Informativa privacy</Link>
      </p>
    </div>
  );
}
