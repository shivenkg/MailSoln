import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Laptop,
  RotateCcw,
  ShieldAlert,
  ShieldOff,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { DeviceWipeScope, MobileDevice } from '../types';

interface MobileDevicesPanelProps {
  devices: MobileDevice[];
  onRevokeDevice: (deviceId: string) => void;
  onRequestDeviceWipe: (deviceId: string, scope: DeviceWipeScope) => void;
  onCancelDeviceWipe: (deviceId: string) => void;
  onCompleteDeviceWipe: (deviceId: string) => void;
  onRestoreDevice: (deviceId: string) => void;
  onRemoveDevice: (deviceId: string) => void;
  onClose: () => void;
}

type ProtocolFilter = 'all' | 'activesync' | 'imap_dav';
type PendingConfirmAction = 'revoke' | 'wipe' | null;

function DeviceIcon({
  platform,
  className = 'w-4 h-4',
}: {
  platform: MobileDevice['platform'];
  className?: string;
}) {
  if (platform === 'iPadOS') return <Tablet className={className} />;
  if (platform === 'macOS') return <Laptop className={className} />;
  return <Smartphone className={className} />;
}

function getStatusColor(status: MobileDevice['status']): string {
  switch (status) {
    case 'Active':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Wipe Pending':
      return 'text-amber-700 dark:text-amber-400';
    case 'Wiped':
      return 'text-red-700 dark:text-red-400';
    case 'Revoked':
      return 'text-slate-500 dark:text-slate-400';
  }
}

export function MobileDevicesPanel({
  devices,
  onRevokeDevice,
  onRequestDeviceWipe,
  onCancelDeviceWipe,
  onCompleteDeviceWipe,
  onRestoreDevice,
  onRemoveDevice,
  onClose,
}: MobileDevicesPanelProps) {
  const [protocolFilter, setProtocolFilter] = useState<ProtocolFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(devices[0]?.id ?? null);
  const [confirmAction, setConfirmAction] = useState<PendingConfirmAction>(null);
  const [wipeScope, setWipeScope] = useState<DeviceWipeScope>('account_only');

  const filteredDevices = useMemo(() => {
    return devices.filter((dev) => {
      if (protocolFilter === 'activesync') {
        return dev.protocol.startsWith('ActiveSync');
      }
      if (protocolFilter === 'imap_dav') {
        return dev.protocol.startsWith('IMAP');
      }
      return true;
    });
  }, [devices, protocolFilter]);

  const selectedDevice = useMemo(() => {
    if (selectedId) {
      const found = filteredDevices.find((d) => d.id === selectedId);
      if (found) return found;
    }
    return filteredDevices[0] ?? null;
  }, [filteredDevices, selectedId]);

  const counts = useMemo(() => {
    let active = 0;
    let pendingWipe = 0;
    let revokedOrWiped = 0;
    for (const d of devices) {
      if (d.status === 'Active') active += 1;
      else if (d.status === 'Wipe Pending') pendingWipe += 1;
      else revokedOrWiped += 1;
    }
    return { active, pendingWipe, revokedOrWiped };
  }, [devices]);

  const handleSelectDevice = (id: string) => {
    setSelectedId(id);
    setConfirmAction(null);
    setWipeScope('account_only');
  };

  const handleConfirmRevoke = () => {
    if (!selectedDevice) return;
    onRevokeDevice(selectedDevice.id);
    setConfirmAction(null);
  };

  const handleConfirmWipe = () => {
    if (!selectedDevice) return;
    const effectiveScope: DeviceWipeScope = selectedDevice.supportsFullDeviceWipe
      ? wipeScope
      : 'account_only';
    onRequestDeviceWipe(selectedDevice.id, effectiveScope);
    setConfirmAction(null);
    setWipeScope('account_only');
  };

  const handleRemoveSelected = () => {
    if (!selectedDevice) return;
    const remaining = devices.filter((d) => d.id !== selectedDevice.id);
    onRemoveDevice(selectedDevice.id);
    setSelectedId(remaining[0]?.id ?? null);
    setConfirmAction(null);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Top Filter & Summary Strip */}
      <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800/80">
          {(
            [
              { id: 'all', label: `All Clients (${devices.length})` },
              {
                id: 'activesync',
                label: `ActiveSync (${devices.filter((d) => d.protocol.startsWith('ActiveSync')).length})`,
              },
              {
                id: 'imap_dav',
                label: `IMAP / CalDAV (${devices.filter((d) => d.protocol.startsWith('IMAP')).length})`,
              },
            ] as Array<{ id: ProtocolFilter; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setProtocolFilter(item.id);
                setConfirmAction(null);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                protocolFilter === item.id
                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {counts.active} active
          {counts.pendingWipe > 0 ? ` · ${counts.pendingWipe} wipe pending` : ''}
          {counts.revokedOrWiped > 0 ? ` · ${counts.revokedOrWiped} blocked` : ''}
        </div>
      </div>

      {/* Main Split View */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Left Connected Clients List */}
        <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col max-h-48 md:max-h-none">
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Connected Devices
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {filteredDevices.map((dev) => {
              const isSelected = selectedDevice?.id === dev.id;
              return (
                <button
                  key={dev.id}
                  type="button"
                  onClick={() => handleSelectDevice(dev.id)}
                  className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-950/60'
                      : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-2 min-w-0">
                      <DeviceIcon
                        platform={dev.platform}
                        className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0"
                      />
                      <span
                        className={`text-xs truncate ${
                          isSelected
                            ? 'font-semibold text-blue-900 dark:text-blue-200'
                            : 'font-medium text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {dev.name}
                      </span>
                    </span>
                    <span className={`text-[11px] font-medium shrink-0 ${getStatusColor(dev.status)}`}>
                      {dev.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                    {dev.protocol}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                    Last sync {dev.lastSyncAt}
                  </div>
                </button>
              );
            })}
            {filteredDevices.length === 0 && (
              <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                No connected clients match this protocol filter.
              </div>
            )}
          </div>
        </aside>

        {/* Right Device Inspector & Remote Security Actions */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col justify-between gap-5 min-w-0">
          {!selectedDevice ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-2">
              <Smartphone className="w-8 h-8 text-slate-300 dark:text-slate-700" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No connected mobile devices
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                ActiveSync (EAS) and IMAP/CalDAV clients paired with your mailbox will appear here
                for session management and remote wipe control.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Device Title & Status Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 shrink-0">
                    <DeviceIcon platform={selectedDevice.platform} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-950 dark:text-white truncate">
                      {selectedDevice.name}
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{selectedDevice.model}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedDevice.osVersion}</span>
                    </div>
                  </div>
                </div>
                <div className={`text-xs font-semibold ${getStatusColor(selectedDevice.status)}`}>
                  {selectedDevice.status}
                </div>
              </div>

              {/* Device Specification Grid */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
                <div className="space-y-0.5">
                  <dt className="text-slate-500 dark:text-slate-400">Sync Protocol</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {selectedDevice.protocol}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-slate-500 dark:text-slate-400">Client Application</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {selectedDevice.clientApp}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-slate-500 dark:text-slate-400">Device Partnership ID</dt>
                  <dd className="font-mono text-slate-900 dark:text-slate-100">
                    {selectedDevice.deviceId}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-slate-500 dark:text-slate-400">Synchronized Scopes</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {selectedDevice.syncScopes.join(' · ')}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-slate-500 dark:text-slate-400">Last Sync Activity</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedDevice.lastSyncAt}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-slate-500 dark:text-slate-400">Last Network Location</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedDevice.lastIp} · {selectedDevice.lastLocation}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-slate-500 dark:text-slate-400">Hardware Encryption</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {selectedDevice.encrypted
                      ? 'Verified (File-Based AES-256)'
                      : 'Not Reported'}
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="text-slate-500 dark:text-slate-400">First Paired</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedDevice.firstPairedAt}
                  </dd>
                </div>
              </dl>

              {/* State-Specific Security Notice & Action Controls */}
              {selectedDevice.status === 'Wipe Pending' && (
                <div className="p-4 rounded-md border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <div className="font-semibold text-amber-900 dark:text-amber-200">
                        Remote Wipe Queued ({selectedDevice.wipeScope === 'full_device' ? 'Full Device Factory Reset' : 'Account Mail & Calendar Data'})
                      </div>
                      <p className="text-amber-800 dark:text-amber-300/90 leading-relaxed">
                        Queued at{' '}
                        <span className="font-mono tabular-nums">
                          {selectedDevice.wipeRequestedAt}
                        </span>
                        . The command will execute automatically the next time this client contacts
                        AlphaNova Mail. Active sync tokens are already suspended.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onCompleteDeviceWipe(selectedDevice.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-red-700 hover:bg-red-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirm Wipe Acknowledged
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelDeviceWipe(selectedDevice.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Cancel Pending Wipe
                    </button>
                  </div>
                </div>
              )}

              {selectedDevice.status === 'Wiped' && (
                <div className="p-4 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50/60 dark:bg-red-950/30 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <div className="font-semibold text-red-900 dark:text-red-200">
                        Remote Wipe Completed &amp; Access Blocked
                      </div>
                      <p className="text-red-800 dark:text-red-300/90 leading-relaxed">
                        Device acknowledged{' '}
                        {selectedDevice.wipeScope === 'full_device'
                          ? 'full factory reset'
                          : 'corporate mail & calendar purge'}{' '}
                        at{' '}
                        <span className="font-mono tabular-nums">
                          {selectedDevice.wipeCompletedAt}
                        </span>
                        . All OAuth and protocol credentials for this partnership have been
                        permanently revoked.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveSelected}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-700 dark:text-red-400 text-xs font-medium whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove Device Record
                  </button>
                </div>
              )}

              {selectedDevice.status === 'Revoked' && (
                <div className="p-4 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldOff className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        Client Access Revoked
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        Revoked at{' '}
                        <span className="font-mono tabular-nums">
                          {selectedDevice.revokedAt}
                        </span>
                        . This client can no longer sync mail, calendars, or contacts until access
                        is restored or the device is re-enrolled with MFA.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRestoreDevice(selectedDevice.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restore Access
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveSelected}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-700 dark:text-red-400 text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove Device Record
                    </button>
                  </div>
                </div>
              )}

              {selectedDevice.status === 'Active' && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Device Security Controls
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Revoke active sync tokens immediately or issue a remote data wipe if this
                      device is lost, stolen, or decommissioned.
                    </p>
                  </div>

                  {confirmAction === null && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setConfirmAction('revoke')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <ShieldOff className="w-3.5 h-3.5" />
                        Revoke Access
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWipeScope('account_only');
                          setConfirmAction('wipe');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-red-700 hover:bg-red-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Remote Wipe Data
                      </button>
                    </div>
                  )}

                  {confirmAction === 'revoke' && (
                    <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 space-y-3">
                      <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        <span className="font-semibold text-slate-950 dark:text-white">
                          Revoke access for {selectedDevice.name}?
                        </span>{' '}
                        Active {selectedDevice.protocol} sessions and refresh tokens will be
                        invalidated immediately. Previously downloaded data remains on the device
                        unless wiped.
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmRevoke}
                          className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-950 text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Confirm Revoke Access
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {confirmAction === 'wipe' && (
                    <div className="p-3.5 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50/60 dark:bg-red-950/30 space-y-3">
                      <div className="text-xs text-red-900 dark:text-red-200 space-y-1">
                        <div className="font-semibold">
                          Queue remote wipe for {selectedDevice.name}
                        </div>
                        <p className="text-red-800 dark:text-red-300/90 leading-relaxed">
                          {selectedDevice.supportsFullDeviceWipe
                            ? 'Select the ActiveSync EAS RemoteWipe scope. Sync access is suspended immediately and the wipe executes on the next check-in.'
                            : 'For IMAP/CalDAV clients, AlphaNova revokes OAuth tokens immediately and dispatches a managed account-container purge instruction on next check-in.'}
                        </p>
                      </div>

                      <div className="space-y-2 text-xs text-slate-800 dark:text-slate-200">
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name="wipe-scope"
                            checked={wipeScope === 'account_only'}
                            onChange={() => setWipeScope('account_only')}
                            className="mt-0.5"
                          />
                          <span>
                            <span className="font-semibold">Account Data Only</span> — Erase
                            AlphaNova Mail, calendars, contacts, and cached attachments while keeping
                            personal device files intact.
                          </span>
                        </label>
                        {selectedDevice.supportsFullDeviceWipe && (
                          <label className="flex items-start gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="wipe-scope"
                              checked={wipeScope === 'full_device'}
                              onChange={() => setWipeScope('full_device')}
                              className="mt-0.5"
                            />
                            <span>
                              <span className="font-semibold">Full Device Factory Reset (EAS)</span>{' '}
                              — Issue an Exchange ActiveSync remote factory wipe across the entire
                              handset.
                            </span>
                          </label>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmWipe}
                          className="px-3 py-1.5 rounded-md bg-red-700 hover:bg-red-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Confirm Remote Wipe
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="px-3 py-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Footer Close Bar */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              All device revocations and remote wipe commands are recorded in the tenant Audit Log.
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
