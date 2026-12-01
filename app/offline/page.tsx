export const metadata = { title: "Offline · vo2max" };

/** Mostrata dal service worker quando manca la connessione. */
export default function OfflinePage() {
  return (
    <div className="narrow empty card">
      <p style={{ fontSize: "2.5rem", margin: 0 }}>📡</p>
      <h1>Sei offline</h1>
      <p className="muted">Serve una connessione per vedere le uscite e la chat. Riprova quando torna il segnale.</p>
      <a href="/" className="btn btn-primary">
        Riprova
      </a>
    </div>
  );
}
