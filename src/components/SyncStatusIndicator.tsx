import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  HeaderSyncStatus,
  OfflineMailboxCacheStats,
  formatCacheSizeKb,
} from '../utils/offlineMailboxSync';

interface SyncStatusIndicatorProps {
  status: HeaderSyncStatus;
  cacheStats: OfflineMailboxCacheStats;
  lastSyncAt: string;
  isSimulatedOffline: boolean;
  browserOnline: boolean;
  onSyncNow: () => void;
  onToggleSimulatedOffline: () => void;
}

export function SyncStatusIndicator({
  status,
  cacheStats,
  lastSyncAt,
  isSimulatedOffline,
  browserOnline,
  onSyncNow,
  onToggleSimulatedOffline,
}: SyncStatusIndicatorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const statusConfig =
    status === 'offline'
      ? {
          label: 'Offline',
          dotClass: 'bg-amber-500 animate-pulse',
          buttonClass:
            'border-amber-300/90 bg-amber-50/90 text-amber-900 hover:bg-amber-100/90 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-950/80',
          icon: <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />,
        }
      : status === 'syncing'
        ? {
            label: 'Syncing',
            dotClass: 'bg-blue-600 dark:bg-blue-400',
            buttonClass:
              'border-blue-300/90 bg-blue-50/90 text-blue-900 hover:bg-blue-100/90 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-950/80',
            icon: (
              <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin text-blue-700 dark:text-blue-400" />
            ),
          }
        : {
            label: 'Up-to-date',
            dotClass: 'bg-emerald-500',
            buttonClass:
              'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900',
            icon: (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ),
          };

  const formattedCachedAt = cacheStats.cachedAt
    ? new Date(cacheStats.cachedAt).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      })
    : lastSyncAt;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Mailbox sync status: ${statusConfig.label}`}
        title={`Sync status: ${statusConfig.label} · ${cacheStats.threadCount} threads cached offline`}
        className={`group/syncbtn inline-flex items-center px-2.5 py-1.5 rounded-md border text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${statusConfig.buttonClass}`}
      >
        <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/syncbtn:max-w-[110px] group-hover/syncbtn:opacity-100 group-hover/syncbtn:translate-x-0 group-hover/syncbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
          {statusConfig.label}
        </span>
        <span aria-hidden="true" className={`w-1.5 h-1.5 mr-1.5 rounded-full shrink-0 ${statusConfig.dotClass}`} />
        {statusConfig.icon}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Mailbox synchronization and offline cache details"
          className="absolute right-0 mt-2 w-72 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg p-3.5 z-40 text-xs space-y-3"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="font-semibold text-slate-950 dark:text-white flex items-center gap-1.5">
                {statusConfig.icon}
                <span>Mailbox {statusConfig.label}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {status === 'offline'
                  ? 'Viewing cached mailbox threads from Service Worker storage.'
                  : status === 'syncing'
                    ? 'Refreshing threads and updating offline Service Worker cache…'
                    : 'All mailbox threads are synced and cached for offline reading.'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <Database className="w-3 h-3" />
                Offline Cache
              </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {cacheStats.threadCount} threads · {cacheStats.messageCount} msgs
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Cache Footprint</span>
              <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                {formatCacheSizeKb(cacheStats.sizeBytes)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Service Worker</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {cacheStats.swState === 'active'
                  ? 'Active (/sw.js)'
                  : cacheStats.swState === 'registering'
                    ? 'Activating…'
                    : 'Cache Storage'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Last Synced</span>
              <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                {formattedCachedAt}
              </span>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <button
              type="button"
              disabled={status === 'offline' || status === 'syncing'}
              onClick={() => onSyncNow()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${status === 'syncing' ? 'animate-spin' : ''}`} />
              <span>{status === 'syncing' ? 'Syncing…' : 'Sync & Refresh Offline Cache'}</span>
            </button>

            <button
              type="button"
              disabled={!browserOnline && !isSimulatedOffline}
              onClick={onToggleSimulatedOffline}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                isSimulatedOffline
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isSimulatedOffline ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Reconnect &amp; Resume Sync</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Preview Offline Mode</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function OfflineBanner({
  isOffline,
  cachedThreadCount,
  isSimulatedOffline,
  onReconnect,
}: {
  isOffline: boolean;
  cachedThreadCount: number;
  isSimulatedOffline: boolean;
  onReconnect: () => void;
}) {
  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-lg border border-amber-400/50 bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
    >
      <span className="h-2 w-2 rounded-full bg-white animate-pulse shrink-0" />
      <span>
        Offline Mode — Viewing {cachedThreadCount} cached mailbox thread
        {cachedThreadCount === 1 ? '' : 's'}.
      </span>
      {isSimulatedOffline && (
        <button
          type="button"
          onClick={onReconnect}
          className="ml-1 px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 text-[11px] font-semibold cursor-pointer"
        >
          Go Online
        </button>
      )}
    </div>
  );
}
