"use client";

import { useState } from "react";

/** Accesso senza password: l'utente riceve un link via email. */
export function LoginForm({ next = "/", intro }: { next?: string; intro?: string }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Qualcosa è andato storto.");
      setSentTo(email.trim());
      setDevLink(data.devLink ?? null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo)
    return (
      <div className="card form">
        <h2 className="flush">📬 Controlla la posta</h2>
        <p>
          Abbiamo inviato un link di accesso a <strong>{sentTo}</strong>. Aprilo da questo dispositivo: vale 20 minuti.
        </p>
        <p className="muted small">Non lo trovi? Guarda nella cartella spam, oppure riprova tra un minuto.</p>
        {devLink && (
          <p className="note small">
            Modalità sviluppo: l&apos;invio delle email non è configurato.{" "}
            <a href={devLink}>Apri il link di accesso</a>
          </p>
        )}
        <button type="button" className="btn-link" onClick={() => setSentTo(null)}>
          Usa un&apos;altra email
        </button>
      </div>
    );

  return (
    <form onSubmit={submit} className="form card">
      <p className="flush">
        {intro ?? "Inserisci la tua email: ti mandiamo un link per entrare, senza password."}
      </p>
      <label className="field">
        <span>Email</span>
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nome@esempio.it"
        />
      </label>
      {err && <p className="error-text">{err}</p>}
      <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
        {busy ? "Invio…" : "Inviami il link"}
      </button>
      <p className="muted small flush">
        Continuando accetti l&apos;<a href="/privacy">informativa privacy</a>.
      </p>
    </form>
  );
}
