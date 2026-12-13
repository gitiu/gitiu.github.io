// The build supplies only public pages and static assets for this release.
const prefix = 'gitiu-journal-';
const version = prefix + 'dd3fae5ba352a301';
const pages = new Set(["/", "/tag.html", "/talk.html", "/link.html", "/about.html", "/pages/talk.html", "/page2.html", "/post/1.html", "/post/10.html", "/post/11.html", "/post/12.html", "/post/13.html", "/post/14.html", "/post/15.html", "/post/16.html", "/post/17.html", "/post/18.html", "/post/6.html", "/post/7.html", "/post/8.html", "/post/9.html"]);
const assets = new Set(["/journal-nav.js", "/logos/mark.svg", "/plugins/lightbox.js?v=20260910m", "/logos/gitiu-cat-dark.svg", "/logos/gitiu-cat.svg", "/logos/gitiu-fold-dark.svg", "/logos/gitiu-fold.svg", "/logos/gitiu-neighbor.svg", "/logos/gitiu-seal-dark.svg", "/logos/gitiu-seal.svg", "/logos/gitiu-slogan-dark.svg", "/logos/gitiu-slogan.svg"]);
const pending = new Map();
let storage;
// Reuse the handle across navigations while this worker is alive.
function openCache() {
  return storage ||= caches.open(version).catch(error => {
    storage = null;
    throw error;
  });
}

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  await self.clients.claim();
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix) && name !== version) await caches.delete(name);
  }
})()));

function route(url) {
  if (url.origin !== location.origin) return;
  const path = url.pathname === '/index.html' ? '/' : url.pathname;
  if (!pages.has(path)) return;
  // Search, filters and logo options are resolved client-side in the same HTML.
  for (const key of url.searchParams.keys()) {
    if (key !== 'logo' && !(path === '/tag.html' && ['q', 'search'].includes(key))) return;
  }
  return path;
}

function refresh(key, cache, request, speculative, reuse = false) {
  if (!pending.has(key)) {
    const network = fetch(request || key, {
      cache: reuse ? 'default' : 'no-cache', priority: speculative ? 'low' : 'auto'
    });
    // A slow disk or streaming response must not hold up the first render.
    const saved = network.then(response => {
      const type = response.headers.get('content-type') || '';
      const allowed = !/no-store|private/i.test(response.headers.get('cache-control') || '');
      if (response.status === 200 && !response.redirected && allowed &&
          (pages.has(key) ? type.startsWith('text/html') : !type.startsWith('text/html'))) {
        return cache.put(key, response.clone());
      }
      if ([404, 410].includes(response.status) || !allowed) return cache.delete(key);
    }).catch(() => {}).finally(() => pending.delete(key));
    pending.set(key, {network, saved});
  }
  return pending.get(key);
}


function fresh(response, key) {
  const age = Date.now() - Date.parse(response.headers.get('date'));
  return age < (pages.has(key) ? 120000 : 86400000);
}

self.addEventListener('message', event => {
  const key = event.data?.warm;
  if (!pages.has(key) && !assets.has(key)) return;
  event.waitUntil((async () => {
    const cache = await openCache();
    const hit = await cache.match(key);
    if (!hit || !fresh(hit, key)) await refresh(key, cache, null, true, !hit && event.data.reuse === true).saved;
  })().catch(() => {}));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range') || req.cache === 'no-store') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const key = req.mode === 'navigate' ? route(url) :
    assets.has(url.pathname + url.search) && url.pathname + url.search;
  if (!key) return;
  // Keep background revalidation alive even after a cached response is returned.
  const lookup = openCache().then(async cache => {
    const hit = await cache.match(key);
    const reload = req.cache === 'reload' || req.cache === 'no-cache';
    if (hit && !reload && fresh(hit, key)) return {hit};
    const update = refresh(key, cache, req, false, !hit && !reload && assets.has(key));
    return {hit, update, reload};
  });
  event.waitUntil(lookup.then(result => result.update?.saved).catch(() => {}));
  event.respondWith(lookup.then(({hit, update, reload}) => {
    if (hit && !reload) return hit;
    return update.network.then(response => response.clone()).catch(error => {
      if (hit) return hit;
      throw error;
    });
  }, () => fetch(req)));
});
