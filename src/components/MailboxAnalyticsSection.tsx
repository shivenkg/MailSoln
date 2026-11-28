import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { QuotaAlertingConfig, QuotaThresholdLevel, Tenant } from '../types';
import {
  buildAnalyticsCsv,
  buildTenantMailboxAnalytics,
  DomainTrafficCategory,
  DomainTrafficEntry,
} from '../utils/mailboxAnalyticsData';
import { QuotaAlertingPanel } from './QuotaAlertingPanel';

interface MailboxAnalyticsSectionProps {
  tenant: Tenant;
  onUpdateQuotaAlerting: (tenantId: string, config: QuotaAlertingConfig) => void;
  onRunQuotaAlertSweep: (tenantId: string) => void;
  onSendTestQuotaAlert: (tenantId: string, thresholdPct: QuotaThresholdLevel) => void;
  onNotify: (message: string) => void;
}

type VolumeRange = 7 | 14 | 30;
type VolumeChartStyle = 'bar' | 'area';
type StorageRange = 6 | 12;
type DomainCategoryFilter = 'All' | DomainTrafficCategory;
type AnalyticsSubView = 'all' | 'metrics' | 'alerting';

function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

function formatCompactCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return value.toString();
}

function formatExactCount(value: number): string {
  return value.toLocaleString();
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: CustomTooltipPayloadItem[];
  unit?: 'msgs' | 'TB';
}

function AnalyticsTooltip({ active, label, payload, unit = 'msgs' }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const total = payload.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  return (
    <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg px-3 py-2.5 text-xs">
      <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5 pb-1 border-b border-slate-100 dark:border-slate-800">
        {label}
      </div>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.dataKey ?? entry.name}
            className="flex items-center justify-between gap-5"
          >
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
              {unit === 'TB'
                ? `${Number(entry.value ?? 0).toFixed(2)} TB`
                : formatExactCount(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
      {payload.length > 1 && (
        <div className="mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-5 font-semibold text-slate-900 dark:text-slate-100">
          <span>Total</span>
          <span className="font-mono tabular-nums">
            {unit === 'TB' ? `${total.toFixed(2)} TB` : formatExactCount(total)}
          </span>
        </div>
      )}
    </div>
  );
}

interface DomainTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DomainTrafficEntry }>;
}

function DomainTrafficTooltip({ active, payload }: DomainTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0].payload;
  return (
    <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg px-3 py-2.5 text-xs space-y-1">
      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
        {entry.domain}
      </div>
      <div className="text-slate-500 dark:text-slate-400">
        {entry.category} · Avg {entry.avgSizeKb} KB/msg
      </div>
      <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-0.5 font-mono tabular-nums">
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Messages</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {formatExactCount(entry.messages)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">TLS 1.3</span>
          <span className="text-emerald-700 dark:text-emerald-400">{entry.tlsPct.toFixed(1)}%</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">DMARC Pass</span>
          <span className="text-slate-800 dark:text-slate-200">{entry.authPassPct.toFixed(1)}%</span>
        </div>
      </div>
    </div>
  );
}

export function MailboxAnalyticsSection({
  tenant,
  onUpdateQuotaAlerting,
  onRunQuotaAlertSweep,
  onSendTestQuotaAlert,
  onNotify,
}: MailboxAnalyticsSectionProps) {
  const isDark = useIsDarkTheme();
  const [subView, setSubView] = useState<AnalyticsSubView>('all');
  const [volumeRange, setVolumeRange] = useState<VolumeRange>(14);
  const [volumeChartStyle, setVolumeChartStyle] = useState<VolumeChartStyle>('bar');
  const [showInbound, setShowInbound] = useState(true);
  const [showOutbound, setShowOutbound] = useState(true);
  const [showBlocked, setShowBlocked] = useState(true);
  const [storageRange, setStorageRange] = useState<StorageRange>(12);
  const [domainCategoryFilter, setDomainCategoryFilter] =
    useState<DomainCategoryFilter>('All');

  const analytics = useMemo(() => buildTenantMailboxAnalytics(tenant), [tenant]);
  const atRiskMailboxCount = useMemo(
    () =>
      tenant.users.filter(
        (u) => u.quotaLimitGb > 0 && (u.quotaUsedGb / u.quotaLimitGb) * 100 >= 80
      ).length,
    [tenant.users]
  );

  const visibleVolume = useMemo(
    () => analytics.volume30d.slice(-volumeRange),
    [analytics.volume30d, volumeRange]
  );

  const visibleStorage = useMemo(
    () => analytics.storageTrends12m.slice(-storageRange),
    [analytics.storageTrends12m, storageRange]
  );

  const filteredSenderDomains = useMemo(
    () =>
      domainCategoryFilter === 'All'
        ? analytics.topSenderDomains
        : analytics.topSenderDomains.filter((d) => d.category === domainCategoryFilter),
    [analytics.topSenderDomains, domainCategoryFilter]
  );

  const filteredRecipientDomains = useMemo(
    () =>
      domainCategoryFilter === 'All'
        ? analytics.topRecipientDomains
        : analytics.topRecipientDomains.filter((d) => d.category === domainCategoryFilter),
    [analytics.topRecipientDomains, domainCategoryFilter]
  );

  const volumeTotals = useMemo(() => {
    let inbound = 0;
    let outbound = 0;
    let blocked = 0;
    for (const pt of visibleVolume) {
      inbound += pt.inbound;
      outbound += pt.outbound;
      blocked += pt.blocked;
    }
    const total = inbound + outbound + blocked;
    const blockedPct = total > 0 ? (blocked / total) * 100 : 0;
    return { inbound, outbound, blocked, total, blockedPct };
  }, [visibleVolume]);

  const storagePct = Math.min(
    100,
    Math.round((tenant.storageUsedTb / Math.max(1, tenant.storageQuotaTb)) * 100)
  );
  const latestStorage = analytics.storageTrends12m[analytics.storageTrends12m.length - 1];
  const topExternalSender =
    analytics.topSenderDomains.find((d) => d.category !== 'Internal') ??
    analytics.topSenderDomains[0];

  // Theme-synced SVG palette for Recharts axes & grid
  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const axisTickColor = isDark ? '#94a3b8' : '#64748b';
  const cursorFill = isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.04)';

  const handleExportCsv = () => {
    const csv = buildAnalyticsCsv(tenant, analytics, volumeRange);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `alphanova-analytics-${tenant.slug}-${volumeRange}d.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    onNotify(`Exported ${volumeRange}-day mailbox analytics CSV for ${tenant.name}.`);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header Row + Window Filter & CSV Export */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950 dark:text-white">
            Mailbox Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            SMTP throughput, storage capacity trajectory, and top sender/recipient domains for{' '}
            {tenant.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            role="group"
            aria-label="Analytics section filter"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'metrics', label: 'Traffic & Storage' },
                {
                  id: 'alerting',
                  label:
                    atRiskMailboxCount > 0 ? `Alerting (${atRiskMailboxCount})` : 'Alerting',
                },
              ] as Array<{ id: AnalyticsSubView; label: string }>
            ).map((view) => (
              <button
                key={view.id}
                type="button"
                onClick={() => setSubView(view.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  subView === view.id
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {view.label}
              </button>
            ))}
          </div>

          {subView !== 'alerting' && (
            <div
              className="inline-flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              role="group"
              aria-label="Analytics time range"
            >
              {([7, 14, 30] as VolumeRange[]).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setVolumeRange(days)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    volumeRange === days
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {subView !== 'alerting' && (
        <>
      {/* KPI Strip — 4-Column Flat Hairline Stat Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Volume ({volumeRange}D)
          </div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
            {formatCompactCount(volumeTotals.total)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {formatCompactCount(volumeTotals.inbound)} in · {formatCompactCount(volumeTotals.outbound)} out
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Threat &amp; Spam Filtered
          </div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
            {volumeTotals.blockedPct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs text-amber-700 dark:text-amber-400 font-mono tabular-nums">
            {formatExactCount(volumeTotals.blocked)} messages blocked
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Storage Footprint
          </div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
            {tenant.storageUsedTb.toFixed(1)} TB
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {storagePct}% of {tenant.storageQuotaTb.toFixed(0)} TB · +{analytics.monthlyGrowthTb.toFixed(1)} TB/mo
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Top External Sender
          </div>
          <div className="mt-1.5 text-lg font-semibold font-mono text-slate-950 dark:text-white truncate">
            {topExternalSender.domain}
          </div>
          <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
            {formatCompactCount(topExternalSender.messages)} msgs · {topExternalSender.tlsPct.toFixed(1)}% TLS 1.3
          </div>
        </div>
      </div>

      {/* Primary Chart Row: Message Volume & Storage Usage Trends */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Message Volume Chart */}
        <section className="xl:col-span-7 p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Message Volume ({volumeRange}-Day Throughput)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Daily inbound, outbound, and edge-blocked SMTP envelopes
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setVolumeChartStyle('bar')}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    volumeChartStyle === 'bar'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Stacked Bar
                </button>
                <button
                  type="button"
                  onClick={() => setVolumeChartStyle('area')}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    volumeChartStyle === 'area'
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Trend Area
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Series Toggles */}
          <div className="flex flex-wrap items-center gap-4 mb-4 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showInbound}
                onChange={(e) => setShowInbound(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
              />
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 dark:bg-blue-500" />
              <span>Inbound</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showOutbound}
                onChange={(e) => setShowOutbound(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600 cursor-pointer"
              />
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 dark:bg-teal-400" />
              <span>Outbound</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showBlocked}
                onChange={(e) => setShowBlocked(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-600 cursor-pointer"
              />
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 dark:bg-amber-400" />
              <span>Blocked / Quarantined</span>
            </label>
          </div>

          <div className="w-full h-[290px]">
            {!showInbound && !showOutbound && !showBlocked ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                Select at least one traffic stream above to render the volume chart.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {volumeChartStyle === 'bar' ? (
                  <BarChart
                    data={visibleVolume}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={{ stroke: gridStroke }}
                      tickLine={false}
                      interval={volumeRange === 30 ? 4 : volumeRange === 14 ? 1 : 0}
                    />
                    <YAxis
                      tickFormatter={formatCompactCount}
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: cursorFill }}
                      content={<AnalyticsTooltip unit="msgs" />}
                    />
                    {showInbound && (
                      <Bar
                        dataKey="inbound"
                        name="Inbound"
                        stackId="vol"
                        fill={isDark ? '#3b82f6' : '#1d4ed8'}
                        radius={!showOutbound && !showBlocked ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                      />
                    )}
                    {showOutbound && (
                      <Bar
                        dataKey="outbound"
                        name="Outbound"
                        stackId="vol"
                        fill={isDark ? '#2dd4bf' : '#0d9488'}
                        radius={!showBlocked ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                      />
                    )}
                    {showBlocked && (
                      <Bar
                        dataKey="blocked"
                        name="Blocked"
                        stackId="vol"
                        fill={isDark ? '#fbbf24' : '#d97706'}
                        radius={[3, 3, 0, 0]}
                      />
                    )}
                  </BarChart>
                ) : (
                  <AreaChart
                    data={visibleVolume}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={{ stroke: gridStroke }}
                      tickLine={false}
                      interval={volumeRange === 30 ? 4 : volumeRange === 14 ? 1 : 0}
                    />
                    <YAxis
                      tickFormatter={formatCompactCount}
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<AnalyticsTooltip unit="msgs" />} />
                    {showInbound && (
                      <Area
                        type="monotone"
                        dataKey="inbound"
                        name="Inbound"
                        stroke={isDark ? '#60a5fa' : '#1d4ed8'}
                        fill={isDark ? 'rgba(59,130,246,0.22)' : 'rgba(29,78,216,0.14)'}
                        strokeWidth={2}
                      />
                    )}
                    {showOutbound && (
                      <Area
                        type="monotone"
                        dataKey="outbound"
                        name="Outbound"
                        stroke={isDark ? '#2dd4bf' : '#0d9488'}
                        fill={isDark ? 'rgba(45,212,191,0.18)' : 'rgba(13,148,136,0.12)'}
                        strokeWidth={2}
                      />
                    )}
                    {showBlocked && (
                      <Area
                        type="monotone"
                        dataKey="blocked"
                        name="Blocked"
                        stroke={isDark ? '#fbbf24' : '#d97706'}
                        fill={isDark ? 'rgba(251,191,36,0.16)' : 'rgba(217,119,6,0.12)'}
                        strokeWidth={2}
                      />
                    )}
                  </AreaChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Storage Usage Trends Chart */}
        <section className="xl:col-span-5 p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Storage Usage Trends
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Stacked tier growth vs. {tenant.storageQuotaTb.toFixed(0)} TB tenant quota
              </p>
            </div>

            <div className="inline-flex items-center p-0.5 rounded bg-slate-100 dark:bg-slate-800">
              {([6, 12] as StorageRange[]).map((months) => (
                <button
                  key={months}
                  type="button"
                  onClick={() => setStorageRange(months)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    storageRange === months
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {months}M
                </button>
              ))}
            </div>
          </div>

          <div className="w-full h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={visibleStorage}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
                <XAxis
                  dataKey="period"
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                  interval={storageRange === 12 ? 1 : 0}
                />
                <YAxis
                  domain={[0, Math.ceil(tenant.storageQuotaTb * 1.05)]}
                  tickFormatter={(v) => `${v} TB`}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<AnalyticsTooltip unit="TB" />} />
                <ReferenceLine
                  y={tenant.storageQuotaTb}
                  stroke={isDark ? '#f87171' : '#dc2626'}
                  strokeDasharray="4 4"
                  label={{
                    value: `Quota ${tenant.storageQuotaTb} TB`,
                    position: 'insideTopRight',
                    fill: isDark ? '#fca5a5' : '#b91c1c',
                    fontSize: 10,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="activeMailboxTb"
                  name="Active Mailboxes (SSD)"
                  stackId="storage"
                  stroke={isDark ? '#60a5fa' : '#1d4ed8'}
                  fill={isDark ? 'rgba(59,130,246,0.42)' : 'rgba(29,78,216,0.28)'}
                  strokeWidth={1.75}
                />
                <Area
                  type="monotone"
                  dataKey="attachmentsTb"
                  name="Attachments & MIME"
                  stackId="storage"
                  stroke={isDark ? '#38bdf8' : '#0284c7'}
                  fill={isDark ? 'rgba(56,189,248,0.34)' : 'rgba(2,132,199,0.22)'}
                  strokeWidth={1.75}
                />
                <Area
                  type="monotone"
                  dataKey="coldArchiveTb"
                  name="S3 Cold Archive"
                  stackId="storage"
                  stroke={isDark ? '#94a3b8' : '#475569'}
                  fill={isDark ? 'rgba(148,163,184,0.28)' : 'rgba(100,116,139,0.22)'}
                  strokeWidth={1.75}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Active SSD</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {latestStorage.activeMailboxTb.toFixed(1)} TB
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Attachments</div>
              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {latestStorage.attachmentsTb.toFixed(1)} TB
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">90D Forecast</div>
              <div className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400 mt-0.5">
                {analytics.projected90dTb.toFixed(1)} TB
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Top Sender & Recipient Domains Row */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Top Sender &amp; Recipient Domains
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              30-day message distribution, TLS 1.3 negotiation, and DMARC pass rates by peer domain
            </p>
          </div>

          <div
            className="inline-flex items-center p-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            role="group"
            aria-label="Filter domain category"
          >
            {(
              ['All', 'Internal', 'Partner', 'Cloud SaaS', 'External'] as DomainCategoryFilter[]
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setDomainCategoryFilter(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  domainCategoryFilter === cat
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Top Sender Domains */}
          <section className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Top Sender Domains (Inbound)
              </h4>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {filteredSenderDomains.length} domains
              </span>
            </div>

            {filteredSenderDomains.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                No sender domains match the {domainCategoryFilter} category.
              </div>
            ) : (
              <>
                <div className="w-full h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={filteredSenderDomains}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                      <XAxis
                        type="number"
                        tickFormatter={formatCompactCount}
                        tick={{ fill: axisTickColor, fontSize: 11 }}
                        axisLine={{ stroke: gridStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="domain"
                        width={142}
                        tick={{ fill: axisTickColor, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: cursorFill }}
                        content={<DomainTrafficTooltip />}
                      />
                      <Bar
                        dataKey="messages"
                        name="Messages"
                        fill={isDark ? '#3b82f6' : '#1d4ed8'}
                        radius={[0, 3, 3, 0]}
                        barSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                        <th className="pb-2 font-medium">Domain</th>
                        <th className="pb-2 font-medium">Type</th>
                        <th className="pb-2 font-medium text-right">Messages</th>
                        <th className="pb-2 font-medium text-right">TLS 1.3</th>
                        <th className="pb-2 font-medium text-right">DMARC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {filteredSenderDomains.map((row) => (
                        <tr key={row.domain} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2 font-mono text-slate-900 dark:text-slate-100">
                            {row.domain}
                          </td>
                          <td className="py-2 text-slate-500 dark:text-slate-400">{row.category}</td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {formatExactCount(row.messages)}
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {row.tlsPct.toFixed(1)}%
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.authPassPct.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* Top Recipient Domains */}
          <section className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Top Recipient Domains (Outbound)
              </h4>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {filteredRecipientDomains.length} domains
              </span>
            </div>

            {filteredRecipientDomains.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                No recipient domains match the {domainCategoryFilter} category.
              </div>
            ) : (
              <>
                <div className="w-full h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={filteredRecipientDomains}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
                      <XAxis
                        type="number"
                        tickFormatter={formatCompactCount}
                        tick={{ fill: axisTickColor, fontSize: 11 }}
                        axisLine={{ stroke: gridStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="domain"
                        width={142}
                        tick={{ fill: axisTickColor, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: cursorFill }}
                        content={<DomainTrafficTooltip />}
                      />
                      <Bar
                        dataKey="messages"
                        name="Messages"
                        fill={isDark ? '#2dd4bf' : '#0d9488'}
                        radius={[0, 3, 3, 0]}
                        barSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                        <th className="pb-2 font-medium">Domain</th>
                        <th className="pb-2 font-medium">Type</th>
                        <th className="pb-2 font-medium text-right">Messages</th>
                        <th className="pb-2 font-medium text-right">TLS 1.3</th>
                        <th className="pb-2 font-medium text-right">DMARC</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {filteredRecipientDomains.map((row) => (
                        <tr key={row.domain} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2 font-mono text-slate-900 dark:text-slate-100">
                            {row.domain}
                          </td>
                          <td className="py-2 text-slate-500 dark:text-slate-400">{row.category}</td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {formatExactCount(row.messages)}
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {row.tlsPct.toFixed(1)}%
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {row.authPassPct.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
        </>
      )}

      {subView !== 'metrics' && (
        <QuotaAlertingPanel
          tenant={tenant}
          onUpdateQuotaAlerting={onUpdateQuotaAlerting}
          onRunQuotaAlertSweep={onRunQuotaAlertSweep}
          onSendTestQuotaAlert={onSendTestQuotaAlert}
        />
      )}
    </div>
  );
}
