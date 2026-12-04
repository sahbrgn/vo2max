/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Voci e video dell'omina cambiano di rado: il telefono li tiene un giorno senza richiederli.
  async headers() {
    const cache = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      { source: "/guida/:file*", headers: cache },
      { source: "/benvenuto-voce.mp3", headers: cache },
      { source: "/:file(guida-.*|benvenuto\\..*|guida\\.jpg)", headers: cache },
    ];
  },
};

export default nextConfig;
