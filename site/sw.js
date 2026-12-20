// Offline support: app shell is served cache-first and refreshed in the background;
// data/*.json is network-first so updates always win when online.
const VERSION = 'tp-v14';
// Books: the shared engine plus each book's chapters are cached up front. The React playground runtime
// (book/react/vendor/*, ~3 MB with Babel) and the Angular runtime (book/angular/vendor/*, ~3.5 MB) are cached on
// first use by the fetch handler below instead, as are the markdown books' chapters and Mermaid (books/vendor/mermaid.min.js).
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'voice.js', 'manifest.webmanifest', 'icons/icon.svg',
  'icons/icon-192.png', 'icons/icon-512.png',
  'azure-from-zero/index.html', 'azure-from-zero/chapters.js', 'azure-from-zero/services.js', 'azure-from-zero/extras.js',
  'books/book.html', 'books/vendor/marked.min.js', 'book/engine.js', 'book/book.css', 'book/azure/index.html', 'book/react/index.html', 'book/react/book.config.js',
  ...['01-foundations', '02-identity', '03-networking', '04-entry', '05-compute', '06-integration', '07-messaging', '08-data',
    '09-security', '10-observability', '11-reliability', '12-scale', '13-cost', '14-devops', '15-governance', '16-ai', '17-cases',
    '18-ref-services', '18-ref-integration', '18-ref-functions-apim']
    .map(f => `book/azure/chapters/${f}.js`),
  ...['01-foundations', '02-components', '03-state', '04-rendering', '05-hooks', '06-sharing-state', '07-data', '08-routing',
    '09-forms', '10-styling', '11-performance', '12-modern', '13-typescript', '14-testing', '15-quality', '16-architecture',
    '17-deploy', '18-cases', '19-reference']
    .map(f => `book/react/chapters/${f}.js`),
  'book/angular/index.html', 'book/angular/book.config.js',
  ...['01-foundations', '02-components', '03-signals', '04-rxjs', '05-change-detection', '06-di', '07-directives', '08-state',
    '09-http', '10-routing', '11-forms', '12-styling', '13-performance', '14-ssr', '15-testing', '16-quality', '17-architecture',
    '18-deploy', '19-cases', '20-reference', '20-reference-libs']
    .map(f => `book/angular/chapters/${f}.js`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;

  // Data, pages, book/notes contents and chapters: network-first so a new upload shows on the next open;
  // the cache is only the offline fallback.
  if (url.pathname.includes('/data/') || e.request.mode === 'navigate' || /\.(html|json|md)$/.test(url.pathname)) {
    e.respondWith(fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }

  e.respondWith(caches.match(e.request, { ignoreSearch: url.pathname.endsWith('/books/book.html') }).then(hit => {
    const net = fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
