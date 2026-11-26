// Offline support: network first, so a deploy shows up at once; the cache is the fallback.
// SHELL must list every file the page loads (tests/sw.test.js checks it against the disk).
// Every request skips the browser's HTTP cache (a CDN may stretch it to hours), so the page
// never mixes an old module with a new one.
const CACHE = 'kickoff-shell';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'fonts/bricolage-grotesque-1.woff2',
  'fonts/fonts.css',
  'fonts/ibm-plex-mono-1.woff2',
  'fonts/ibm-plex-mono-2.woff2',
  'fonts/ibm-plex-mono-3.woff2',
  'fonts/ibm-plex-sans-1.woff2',
  'src/catalog.js',
  'src/main.js',
  'src/models.js',
  'src/prompt.js',
  'src/state.js',
  'src/storage.js',
  'src/store.js',
  'src/ui/dom.js',
  'src/ui/fields.js',
  'src/ui/step-models.js',
  'src/ui/step-platform.js',
  'src/ui/step-project.js',
  'src/ui/step-prompt.js',
  'src/ui/prompt-view.js',
  'src/ui/icons.js',
  'src/ui/step-look.js',
  'src/ui/step-rules.js',
  'src/ui/step-start.js',
  'src/ui/wizard.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(url => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(new Request(req, { cache: 'no-cache' }))
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit ?? Response.error())),
  );
});
