import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AppStateProvider } from "../components/AppState";
import { BottomNav } from "../components/BottomNav";
import { ServiceWorker } from "../components/ServiceWorker";
import { THEME_SCRIPT } from "../components/theme";

export const metadata: Metadata = {
  title: "vo2max · Corri insieme a Milano",
  description: "Trova runner con il tuo ritmo e uscite di gruppo vicino a casa, a Milano e dintorni.",
  applicationName: "vo2max",
  appleWebApp: { capable: true, title: "vo2max", statusBarStyle: "black-translucent" },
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
    <html lang="it" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <div className="app-glow" aria-hidden />
        <AppStateProvider>
          <main className="page">{children}</main>
          <BottomNav />
        </AppStateProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
