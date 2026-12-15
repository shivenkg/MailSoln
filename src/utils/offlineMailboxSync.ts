import { EmailThread } from '../types';

export type HeaderSyncStatus = 'offline' | 'syncing' | 'up-to-date';

export interface OfflineMailboxCacheStats {
  threadCount: number;
  messageCount: number;
  sizeBytes: number;
  cachedAt: string | null;
  swState: 'active' | 'registering' | 'fallback' | 'unsupported';
}

export interface OfflineMailboxSnapshot {
  accountEmail: string;
  threads: EmailThread[];
  threadCount: number;
  messageCount: number;
  sizeBytes: number;
  cachedAt: string;
}

const MAILBOX_THREADS_CACHE = 'alphanova-mailbox-threads-v1';

function buildAccountCacheUrl(accountEmail: string): string {
  const safe = encodeURIComponent(
    (accountEmail || 'default').trim().toLowerCase() || 'default'
  );
  return `/__offline__/mailbox/threads?account=${safe}`;
}

function sendSwMessage<T>(
  worker: ServiceWorker,
  message: Record<string, unknown>,
  timeoutMs = 2500
): Promise<T | null> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => {
      resolve(null);
    }, timeoutMs);

    channel.port1.onmessage = (event) => {
      window.clearTimeout(timer);
      resolve(event.data as T);
    };

    try {
      worker.postMessage(message, [channel.port2]);
    } catch {
      window.clearTimeout(timer);
      resolve(null);
    }
  });
}

async function getActiveServiceWorker(): Promise<ServiceWorker | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (navigator.serviceWorker.controller) {
    return navigator.serviceWorker.controller;
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    return reg?.active ?? reg?.waiting ?? reg?.installing ?? null;
  } catch {
    return null;
  }
}

export async function registerMailboxServiceWorker(
  onSwMessage?: (payload: { type: string; stats?: Partial<OfflineMailboxCacheStats> }) => void
): Promise<'active' | 'registering' | 'unsupported'> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return 'unsupported';
  }

  if (onSwMessage) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && typeof event.data === 'object') {
        onSwMessage(
          event.data as { type: string; stats?: Partial<OfflineMailboxCacheStats> }
        );
      }
    });
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    void registration.update().catch(() => {});
    if (registration.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
    if (registration.active || navigator.serviceWorker.controller) {
      return 'active';
    }
    return 'registering';
  } catch {
    return 'unsupported';
  }
}

async function writeDirectCacheStorage(
  accountEmail: string,
  threads: EmailThread[],
  cachedAt: string
): Promise<OfflineMailboxCacheStats> {
  const messageCount = threads.reduce((sum, t) => sum + t.messages.length, 0);
  const payload = {
    accountEmail: (accountEmail || 'default').toLowerCase(),
    threads,
    threadCount: threads.length,
    messageCount,
    cachedAt,
  };
  const body = JSON.stringify(payload);
  const sizeBytes = new Blob([body]).size;

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MAILBOX_THREADS_CACHE);
      const headers = {
        'Content-Type': 'application/json; charset=utf-8',
        'X-AlphaNova-Cache': 'STORED-CLIENT',
        'X-AlphaNova-Cached-At': cachedAt,
        'X-AlphaNova-Thread-Count': String(threads.length),
        'X-AlphaNova-Message-Count': String(messageCount),
        'X-AlphaNova-Cache-Bytes': String(sizeBytes),
      };
      await Promise.all([
        cache.put(
          new Request(buildAccountCacheUrl(accountEmail)),
          new Response(body, { status: 200, headers })
        ),
        cache.put(
          new Request('/api/mailbox/threads'),
          new Response(body, { status: 200, headers })
        ),
      ]);
    } catch {
      // Cache Storage blocked in restricted contexts
    }
  }

  return {
    threadCount: threads.length,
    messageCount,
    sizeBytes,
    cachedAt,
    swState: 'fallback',
  };
}

export async function cacheMailboxThreadsOffline(
  accountEmail: string,
  threads: EmailThread[],
  options: { syncServer?: boolean; isOffline?: boolean } = {}
): Promise<{
  stats: OfflineMailboxCacheStats;
  serverSynced: boolean;
}> {
  const cachedAt = new Date().toISOString();
  let serverSynced = false;

  // 1. Sync to backend endpoint when online so SW network-first intercepts real HTTP payloads
  if (options.syncServer && !options.isOffline) {
    try {
      const res = await fetch('/api/mailbox/threads', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountEmail,
          threads,
          syncedAt: cachedAt,
        }),
      });
      serverSynced = res.ok;
    } catch {
      serverSynced = false;
    }
  }

  // 2. Store in Service Worker Cache Storage for offline viewing
  const worker = await getActiveServiceWorker();
  if (worker) {
    const reply = await sendSwMessage<{
      ok?: boolean;
      stats?: {
        threadCount: number;
        messageCount: number;
        sizeBytes: number;
        cachedAt: string;
      };
    }>(worker, {
      type: 'CACHE_MAILBOX_THREADS',
      accountEmail,
      threads,
      cachedAt,
    });

    if (reply?.ok && reply.stats) {
      return {
        stats: {
          ...reply.stats,
          swState: 'active',
        },
        serverSynced,
      };
    }
  }

  // 3. Direct Cache Storage fallback (identical cache bucket used by /sw.js)
  const fallbackStats = await writeDirectCacheStorage(accountEmail, threads, cachedAt);
  return {
    stats: fallbackStats,
    serverSynced,
  };
}

export async function loadCachedMailboxThreads(
  accountEmail: string
): Promise<OfflineMailboxSnapshot | null> {
  // 1. Ask active Service Worker first
  const worker = await getActiveServiceWorker();
  if (worker) {
    const reply = await sendSwMessage<{
      ok?: boolean;
      snapshot?: OfflineMailboxSnapshot | null;
    }>(worker, {
      type: 'GET_CACHED_MAILBOX_THREADS',
      accountEmail,
    });
    if (reply?.ok && reply.snapshot && Array.isArray(reply.snapshot.threads)) {
      return reply.snapshot;
    }
  }

  // 2. Read directly from shared Cache Storage bucket
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MAILBOX_THREADS_CACHE);
      const match =
        (await cache.match(buildAccountCacheUrl(accountEmail))) ||
        (await cache.match('/api/mailbox/threads'));
      if (match) {
        const parsed = (await match.json()) as OfflineMailboxSnapshot;
        if (parsed && Array.isArray(parsed.threads)) {
          return parsed;
        }
      }
    } catch {
      return null;
    }
  }

  return null;
}

export function formatCacheSizeKb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
