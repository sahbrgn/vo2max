// Service worker di Nafas: mostra una pagina "sei offline" quando manca la rete
// e riceve le notifiche push.
// Non mette in cache i dati (uscite, chat): devono essere sempre aggiornati.
// Tiene in cache voci e video dell'omina, così partono subito anche con poca rete.
const CACHE = "nafas-v3";
const MEDIA = "nafas-media-v1";
const VOICES = ["/benvenuto-voce.mp3", "/guida/profilo.mp3", "/guida/gara.mp3", "/guida/uscita.mp3", "/guida/cero.mp3", "/guida/fatto.mp3", "/guida/fine.mp3"];
const isMedia = (p) => p.startsWith("/guida/") || p === "/benvenuto-voce.mp3" || /^\/(guida|benvenuto)[^/]*\.(webm|mp4|jpg)$/.test(p);
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE).then((cache) => cache.addAll([OFFLINE_URL, "/icon-192.png"])),
      // Le voci prima di tutto: se una manca non blocca l'installazione.
      caches.open(MEDIA).then((cache) => Promise.all(VOICES.map((u) => cache.add(u).catch(() => {})))),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== MEDIA).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Il file intero dalla cache (o dalla rete, poi in cache). Le richieste a pezzi (Range, Safari)
// ricevono il pezzo giusto con 206.
async function media(request) {
  const url = new URL(request.url);
  const cache = await caches.open(MEDIA);
  let res = await cache.match(url.pathname);
  if (!res) {
    const full = await fetch(url.pathname);
    if (!full.ok) return fetch(request);
    await cache.put(url.pathname, full.clone());
    res = full;
  }
  const range = request.headers.get("range");
  if (!range) return res;
  const buf = await res.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const start = m && m[1] ? Number(m[1]) : 0;
  const end = m && m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "application/octet-stream",
      "Content-Range": `bytes ${start}-${end}/${buf.byteLength}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "GET" && url.origin === self.location.origin && isMedia(url.pathname)) {
    event.respondWith(media(event.request).catch(() => fetch(event.request)));
    return;
  }
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()),
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Nafas", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag,
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(self.location.origin));
      if (open) return open.navigate(url).then((c) => (c || open).focus());
      return self.clients.openWindow(url);
    }),
  );
});
