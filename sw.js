/* Service worker — offline support for a home-screen install.

   Strategy is cache-first: a file that is in the cache is served from it
   with no network request at all — so the app opens instantly with zero
   network, which is the whole point on an iPad with no signal. A cache miss
   falls through to the network and caches a successful response for next
   time. If both cache and network fail on a page navigation, fall back to
   index.html rather than the browser's own offline error page.

   Updates don't come from re-checking files; they come from the cache name.
   Every release bumps CACHE_NAME in src/cache-manifest.js, which changes
   that file's bytes, so the browser sees a new worker. The new worker
   installs every file fresh into a new cache, takes over, and src/offline.js
   reloads the app onto it at a safe moment. A version is only ever served
   from its own cache, so an old and a new file can never mix — which the
   earlier stale-while-revalidate strategy could do, by writing new files
   into the old cache. The flip side: a change shipped WITHOUT a CACHE_NAME
   bump never reaches installed iPads. tests.yml fails a PR that does that.

   Registered with { type: 'module' } (see src/offline.js) so the file list
   lives in one place — src/cache-manifest.js — shared with the rest of the
   app instead of a second copy that could drift out of sync.
*/

import { CACHE_NAME, SHELL } from './src/cache-manifest.js';

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      // One missing file must not fail the whole install, so warm entries
      // individually rather than with addAll().
      // cache: 'reload' skips the browser's HTTP cache, so an update
      // really fetches the new files rather than a copy of the old ones.
      .then((c) => Promise.allSettled(SHELL.map((url) => c.add(new Request(url, { cache: 'reload' })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  // Leave other origins (the visit counter in src/visits.js) to the browser:
  // never cached, never answered from cache, never held up by this worker.
  if (new URL(request.url).origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // A page opened with a query string (a shared link with ?ref=...) is
    // still the same app shell.
    const navigate = request.mode === 'navigate';
    const hit = await cache.match(request, { ignoreSearch: navigate });
    if (hit) return hit;

    try {
      const res = await fetch(request);
      if (res.ok) e.waitUntil(cache.put(request, res.clone()).catch(() => {}));
      return res;
    } catch {
      // Both cache and network failed. For a page navigation, the app shell
      // is a far better fallback than the browser's own offline error page.
      if (navigate) return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
