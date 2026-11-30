/* AlphaNova Mail Service Worker — App Shell + Offline Mailbox Thread Cache */
const APP_SHELL_CACHE = 'alphanova-app-shell-v1';
const MAILBOX_THREADS_CACHE = 'alphanova-mailbox-threads-v1';
const RUNTIME_ASSETS_CACHE = 'alphanova-runtime-assets-v1';

const APP_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
];

function buildAccountCacheUrl(accountEmail) {
  const safeAccount = encodeURIComponent(
    String(accountEmail || 'default').trim().toLowerCase() || 'default'
  );
  return `/__offline__/mailbox/threads?account=${safeAccount}`;
}

async function storeMailboxSnapshotInCache(accountEmail, threads, cachedAt) {
  const cache = await caches.open(MAILBOX_THREADS_CACHE);
  const safeThreads = Array.isArray(threads) ? threads : [];
  const messageCount = safeThreads.reduce(
    (sum, t) => sum + (Array.isArray(t && t.messages) ? t.messages.length : 0),
    0
  );
  const timestamp = cachedAt || new Date().toISOString();
  const payload = {
    accountEmail: String(accountEmail || 'default').toLowerCase(),
    threads: safeThreads,
    threadCount: safeThreads.length,
    messageCount,
    cachedAt: timestamp,
  };
  const body = JSON.stringify(payload);
  const sizeBytes = new Blob([body]).size;
  const responseHeaders = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-AlphaNova-Cache': 'STORED',
    'X-AlphaNova-Cached-At': timestamp,
    'X-AlphaNova-Thread-Count': String(safeThreads.length),
    'X-AlphaNova-Message-Count': String(messageCount),
    'X-AlphaNova-Cache-Bytes': String(sizeBytes),
  };

  const accountKey = buildAccountCacheUrl(accountEmail);
  await Promise.all([
    cache.put(new Request(accountKey), new Response(body, { status: 200, headers: responseHeaders })),
    cache.put(
      new Request('/api/mailbox/threads'),
      new Response(body, { status: 200, headers: responseHeaders })
    ),
  ]);

  return {
    accountEmail: payload.accountEmail,
    threadCount: safeThreads.length,
    messageCount,
    sizeBytes,
    cachedAt: timestamp,
  };
}

async function readMailboxSnapshotFromCache(accountEmail) {
  const cache = await caches.open(MAILBOX_THREADS_CACHE);
  const accountKey = buildAccountCacheUrl(accountEmail);
  const cachedRes =
    (await cache.match(accountKey)) || (await cache.match('/api/mailbox/threads'));
  if (!cachedRes) return null;
  try {
    const data = await cachedRes.json();
    const sizeBytes = Number(cachedRes.headers.get('X-AlphaNova-Cache-Bytes')) || 0;
    return {
      ...data,
      sizeBytes: sizeBytes || new Blob([JSON.stringify(data)]).size,
    };
  } catch {
    return null;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(APP_SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const activeCaches = new Set([
    APP_SHELL_CACHE,
    MAILBOX_THREADS_CACHE,
    RUNTIME_ASSETS_CACHE,
  ]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => (activeCaches.has(key) ? undefined : caches.delete(key)))
        )
      )
      .then(() => self.clients.claim())
      .then(async () => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        for (const client of clients) {
          client.postMessage({ type: 'SW_ACTIVATED' });
        }
      })
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  const replyPort = event.ports && event.ports[0];

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CACHE_MAILBOX_THREADS') {
    event.waitUntil(
      storeMailboxSnapshotInCache(data.accountEmail, data.threads, data.cachedAt)
        .then(async (stats) => {
          if (replyPort) {
            replyPort.postMessage({ ok: true, stats });
          }
          const clients = await self.clients.matchAll({ includeUncontrolled: true });
          for (const client of clients) {
            client.postMessage({ type: 'MAILBOX_CACHE_UPDATED', stats });
          }
        })
        .catch((err) => {
          if (replyPort) {
            replyPort.postMessage({ ok: false, error: String(err) });
          }
        })
    );
    return;
  }

  if (data.type === 'GET_CACHED_MAILBOX_THREADS') {
    event.waitUntil(
      readMailboxSnapshotFromCache(data.accountEmail)
        .then((snapshot) => {
          if (replyPort) {
            replyPort.postMessage({ ok: true, snapshot });
          }
        })
        .catch((err) => {
          if (replyPort) {
            replyPort.postMessage({ ok: false, error: String(err), snapshot: null });
          }
        })
    );
    return;
  }

  if (data.type === 'CLEAR_MAILBOX_CACHE') {
    event.waitUntil(
      caches
        .delete(MAILBOX_THREADS_CACHE)
        .then(() => {
          if (replyPort) replyPort.postMessage({ ok: true });
        })
        .catch(() => {
          if (replyPort) replyPort.postMessage({ ok: false });
        })
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle http(s) requests
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  // 1. Mailbox Threads API: Network-First with Offline Cache Fallback
  if (url.origin === self.location.origin && url.pathname === '/api/mailbox/threads') {
    if (request.method === 'GET') {
      event.respondWith(
        fetch(request)
          .then(async (networkRes) => {
            if (networkRes && networkRes.ok) {
              const cloned = networkRes.clone();
              try {
                const payload = await cloned.json();
                if (payload && Array.isArray(payload.threads)) {
                  await storeMailboxSnapshotInCache(
                    payload.accountEmail,
                    payload.threads,
                    payload.syncedAt
                  );
                }
              } catch {
                // ignore malformed json
              }
            }
            return networkRes;
          })
          .catch(async () => {
            const accountParam = url.searchParams.get('account') || 'default';
            const snapshot = await readMailboxSnapshotFromCache(accountParam);
            if (snapshot) {
              return new Response(
                JSON.stringify({
                  ...snapshot,
                  offline: true,
                }),
                {
                  status: 200,
                  headers: {
                    'Content-Type': 'application/json; charset=utf-8',
                    'X-AlphaNova-Cache': 'HIT-OFFLINE',
                  },
                }
              );
            }
            return new Response(
              JSON.stringify({
                threads: [],
                offline: true,
                error: 'No cached mailbox threads available offline yet.',
              }),
              {
                status: 503,
                headers: { 'Content-Type': 'application/json; charset=utf-8' },
              }
            );
          })
      );
      return;
    }
    return;
  }

  // Skip other non-GET requests and non-cacheable auth/AI APIs
  if (request.method !== 'GET') {
    return;
  }
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    return;
  }

  // 2. Navigation requests: Network-First with App Shell Offline Fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(APP_SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(APP_SHELL_CACHE);
          return (
            (await cache.match(request)) ||
            (await cache.match('/index.html')) ||
            (await cache.match('/')) ||
            new Response('Offline — AlphaNova Mail shell not cached yet.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // 3. Static assets & Google Fonts: Stale-While-Revalidate
  const isSameOriginAsset =
    url.origin === self.location.origin &&
    /\.(?:js|mjs|css|png|jpg|jpeg|svg|webp|ico|woff|woff2|webmanifest)$/i.test(url.pathname);
  const isGoogleFont =
    url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com';

  if (isSameOriginAsset || isGoogleFont) {
    event.respondWith(
      caches.open(RUNTIME_ASSETS_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const fetchPromise = fetch(request)
          .then((networkRes) => {
            if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
              cache.put(request, networkRes.clone());
            }
            return networkRes;
          })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
  }
});
