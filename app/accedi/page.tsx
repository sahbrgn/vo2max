"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useApp } from "../../components/AppState";

export default function AccediPage() {
  return (
    <Suspense fallback={<p className="muted">Caricamento…</p>}>
      <Verify />
    </Suspense>
  );
}

/** Pagina del link ricevuto via email: l'accesso avviene solo premendo il pulsante. */
function Verify() {
  const params = useSearchParams();
  const token = params.get("token");
  const next = params.get("next");
  const { refresh } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Accesso non riuscito.");
      await refresh();
      const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      router.replace(data.hasProfile ? dest : `/profilo${dest !== "/" ? `?next=${encodeURIComponent(dest)}` : ""}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  if (!token)
    return (
      <div className="narrow empty card">
        <p>Link di accesso non valido.</p>
        <Link href="/profilo">Chiedine uno nuovo</Link>
      </div>
    );

  return (
    <div className="narrow">
      <header className="page-title"><h1>Ci sei quasi 👟</h1></header>
      <div className="card form">
        <p className="flush">Premi il pulsante per entrare in vo2max su questo dispositivo.</p>
        <button className="btn btn-primary btn-lg btn-block" onClick={confirm} disabled={busy}>
          {busy ? "Accesso…" : "Accedi"}
        </button>
        {err && (
          <p className="error-text flush">
            {err} <Link href="/profilo">Chiedi un nuovo link</Link>
          </p>
        )}
      </div>
    </div>
  );
}
