import type { MetadataRoute } from "next";

/** Permette di installare l'app sulla schermata Home (Android e iPhone). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "vo2max · Corri insieme a Milano",
    short_name: "vo2max",
    description: "Trova runner con il tuo ritmo e uscite di gruppo vicino a casa.",
    lang: "it",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0b0e",
    theme_color: "#0b0b0e",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
