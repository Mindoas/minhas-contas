// Service worker: guarda os arquivos do site para abrir mais rápido.
// Os dados (Supabase) NUNCA passam pelo cache.
const VERSAO = 'minhas-contas-v3';
const ARQUIVOS = [
  './', './index.html', './css/style.css', './js/config.js', './js/voz.js', './js/app.js',
  './manifest.json', './icon.svg',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const ehDoSite = url.origin === self.location.origin;
  const ehCdn = url.hostname === 'cdn.jsdelivr.net';
  if (!ehDoSite && !ehCdn) return; // Supabase e outros: sempre direto da internet

  e.respondWith(
    caches.open(VERSAO).then(async (cache) => {
      const guardado = await cache.match(req, { ignoreSearch: ehDoSite });

      // Biblioteca da CDN tem versão fixa: usa a cópia guardada direto
      if (ehCdn && guardado) return guardado;

      // Arquivos do site: tenta a versão nova (até 3 s); se a internet estiver lenta, usa a guardada
      const daRede = fetch(req).then((resp) => {
        if (resp && resp.ok) cache.put(req, resp.clone());
        return resp;
      });
      if (!guardado) return daRede;
      const espera = new Promise((r) => setTimeout(() => r(guardado), 3000));
      return Promise.race([daRede.catch(() => guardado), espera]);
    })
  );
});
