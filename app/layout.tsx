import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AppStateProvider } from "../components/AppState";
import { BottomNav } from "../components/BottomNav";
import { Guide } from "../components/Guide";
import { ServiceWorker } from "../components/ServiceWorker";
import { Splash } from "../components/Splash";
import { Welcome } from "../components/Welcome";
import { THEME_SCRIPT } from "../components/theme";
import { PRELOAD_VOICE_SCRIPT } from "../lib/voice";

// Carattere del logo e dei titoli (Outfit, licenza SIL OFL: vedi app/fonts/OFL.txt).
const outfit = localFont({
  src: "./fonts/Outfit-Variable.woff2",
  variable: "--font-title",
  weight: "100 900",
  display: "swap",
});

// Indirizzo pubblico del sito: serve alle anteprime dei link (WhatsApp, Instagram). Su Vercel arriva da solo.
const SITE =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Nafas Run Club · Corri insieme a Milano",
  description: "Nafas è per chi si concede, ancora una volta, la possibilità di stupirsi. Trova chi corre verso il tuo stesso sogno.",
  applicationName: "Nafas",
  appleWebApp: { capable: true, title: "Nafas", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0b0e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" data-theme="dark" className={outfit.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: PRELOAD_VOICE_SCRIPT }} />
      </head>
      <body>
        <div className="app-glow" aria-hidden />
        <AppStateProvider>
          <main className="page">{children}</main>
          <BottomNav />
          <Guide />
          <Welcome />
        </AppStateProvider>
        <Splash />
        <ServiceWorker />
      </body>
    </html>
  );
}
