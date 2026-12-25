// Sert l'application rangée dans le téléphone par coffre.js. Tant qu'elle n'y est pas, montre la page d'entrée.
const PORTE = "porte-dd4b3857966b", FIXES = ["./", "coffre.js", "manifest.webmanifest", "icone-180.png", "icone-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(PORTE).then(c => c.addAll(FIXES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith("porte-") && n !== PORTE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
async function application() {
  for (const n of (await caches.keys()).filter(n => /^carnet-\d+$/.test(n)).sort((a, b) => b.slice(7) - a.slice(7))) { const c = await caches.open(n); if (await c.match("pret")) return c; }
}
async function repond(q) {
  const page = q.mode === "navigate", c = await application(), r = c && await c.match(page ? "index.html" : q, { ignoreSearch: true });
  return r || await (await caches.open(PORTE)).match(page ? "./" : q, { ignoreSearch: true }) || await caches.match(q) || fetch(q); // caches.match : le moteur de traduction, rangé à part par traducteur.js
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || /\/(version\.json|coffre\/[^/]*)$/.test(u.pathname)) return;
  e.respondWith(repond(e.request));
});
