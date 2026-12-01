import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AppStateProvider } from "../components/AppState";
import { NavProfile } from "../components/NavProfile";
import { ServiceWorker } from "../components/ServiceWorker";

export const metadata: Metadata = {
  title: "vo2max · Corri insieme a Milano",
  description: "Trova runner con il tuo ritmo e uscite di gruppo vicino a casa. Prototipo su Milano.",
  applicationName: "vo2max",
  appleWebApp: { capable: true, title: "vo2max", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#171e1c" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>
        <AppStateProvider>
          <header className="topbar">
            <div className="topbar-inner">
              <Link href="/" className="brand">
                vo2<span>max</span> <small>Milano</small>
              </Link>
              <nav>
                <Link href="/">Uscite</Link>
                <Link href="/mappa">Mappa</Link>
                <Link href="/nuova" className="nav-cta">
                  + Organizza
                </Link>
                <NavProfile />
              </nav>
            </div>
          </header>
          <main className="container">{children}</main>
          <footer className="footer container">
            <Link href="/privacy">Privacy</Link> · <Link href="/elimina-account">Elimina account</Link> · mappe ©
            OpenStreetMap
          </footer>
          <ServiceWorker />
        </AppStateProvider>
      </body>
    </html>
  );
}
