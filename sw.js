// Rede primeiro; cópia em cache para abrir sem internet.
const CACHE = 'dashboard-__V__';
const BASE = ['./', 'index.html', 'styles.css?v=__V__', 'app.js?v=__V__', 'manifest.webmanifest', 'inspiracao.json', 'icon.svg', 'icon-192.png', 'icon-512.png'];
const GUARDAR = [/^https:\/\/adrianobarrosc\.github\.io\//, /^https:\/\/api\.open-meteo\.com\//, /^https:\/\/fonts\.(googleapis|gstatic)\.com\//, /^https:\/\/image\.tmdb\.org\//];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.pathname.endsWith('.mp3')) return;                       // áudio fica com o navegador
  if (!GUARDAR.some(r => r.test(req.url))) return;                 // speedtest, IP, Spotify: sempre ao vivo
  const chave = url.origin + url.pathname + url.search.replace(/[?&](v|x|nocache)=[^&]*/g, '');
  const proprio = url.origin === location.origin;
  e.respondWith(
    fetch(req, proprio ? { cache: 'no-cache' } : undefined).then(r => {
      if (r.ok && r.type !== 'opaque') { const c = r.clone(); caches.open(CACHE).then(k => k.put(chave, c)); }
      return r;
    }).catch(() => caches.match(chave).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
