// Makes Ruko work offline and lets other apps share a message to it.
const CACHE = 'ruko-v2';
const SHARED = 'ruko-shared';
const SHELL = ['./', 'style.css', 'icon.svg', 'manifest.webmanifest', 'src/app.js', 'src/engine.js', 'src/rules.js', 'src/words.js', 'src/report.js', 'src/version.js',
  'vendor/mukta/latin-400.woff2', 'vendor/mukta/latin-700.woff2', 'vendor/mukta/devanagari-400.woff2', 'vendor/mukta/devanagari-700.woff2'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ruko-') && k !== CACHE && k !== SHARED).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// A shared message is handled here, on the device. It is kept only until the
// page reads it, and is never sent to the server.
async function receiveShare(request) {
  const form = await request.formData();
  const cache = await caches.open(SHARED);
  const image = form.get('image');
  if (image instanceof File && image.size) await cache.put('shared-image', new Response(image));
  const text = ['title', 'text', 'url'].map((k) => form.get(k)).filter(Boolean).join('\n');
  if (text) await cache.put('shared-text', new Response(text));
  return Response.redirect('./?shared', 303);
}

// Use the network first so updates arrive, and the saved copy when offline.
async function fromNetwork(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    throw error;
  }
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  if (event.request.method === 'POST' && url.pathname.endsWith('/share')) event.respondWith(receiveShare(event.request));
  else if (event.request.method === 'GET') event.respondWith(fromNetwork(event.request));
});
