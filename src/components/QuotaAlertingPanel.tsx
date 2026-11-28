import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Eye,
  Mail,
  Play,
  Send,
  AlertTriangle,
} from 'lucide-react';
import {
  ManagedUser,
  QuotaAlertingConfig,
  QuotaAlertRule,
  QuotaThresholdLevel,
  Tenant,
} from '../types';

interface QuotaAlertingPanelProps {
  tenant: Tenant;
  onUpdateQuotaAlerting: (tenantId: string, config: QuotaAlertingConfig) => void;
  onRunQuotaAlertSweep: (tenantId: string) => void;
  onSendTestQuotaAlert: (tenantId: string, thresholdPct: QuotaThresholdLevel) => void;
}

interface AtRiskMailbox {
  user: ManagedUser;
  usagePct: number;
  highestThreshold: QuotaThresholdLevel;
  ruleEnabled: boolean;
}

function interpolateTemplate(
  template: string,
  vars: {
    userName: string;
    usagePct: string;
    usedGb: string;
    limitGb: string;
    tenantName: string;
  }
): string {
  return template
    .replace(/\{\{UserName\}\}/g, vars.userName)
    .replace(/\{\{UsagePct\}\}/g, vars.usagePct)
    .replace(/\{\{UsedGb\}\}/g, vars.usedGb)
    .replace(/\{\{LimitGb\}\}/g, vars.limitGb)
    .replace(/\{\{TenantName\}\}/g, vars.tenantName);
}

export function QuotaAlertingPanel({
  tenant,
  onUpdateQuotaAlerting,
  onRunQuotaAlertSweep,
  onSendTestQuotaAlert,
}: QuotaAlertingPanelProps) {
  const [enabled, setEnabled] = useState(tenant.quotaAlerting.enabled);
  const [senderAddress, setSenderAddress] = useState(tenant.quotaAlerting.senderAddress);
  const [adminCcAddress, setAdminCcAddress] = useState(tenant.quotaAlerting.adminCcAddress);
  const [cooldownHours, setCooldownHours] = useState(tenant.quotaAlerting.cooldownHours);
  const [rules, setRules] = useState<QuotaAlertRule[]>(tenant.quotaAlerting.rules);
  const [activeThreshold, setActiveThreshold] = useState<QuotaThresholdLevel>(80);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    setEnabled(tenant.quotaAlerting.enabled);
    setSenderAddress(tenant.quotaAlerting.senderAddress);
    setAdminCcAddress(tenant.quotaAlerting.adminCcAddress);
    setCooldownHours(tenant.quotaAlerting.cooldownHours);
    setRules(tenant.quotaAlerting.rules);
  }, [tenant.id, tenant.quotaAlerting]);

  const activeRule = useMemo(
    () => rules.find((r) => r.thresholdPct === activeThreshold) ?? rules[0],
    [rules, activeThreshold]
  );

  const atRiskMailboxes = useMemo<AtRiskMailbox[]>(() => {
    const enabledMap = new Map(rules.map((r) => [r.thresholdPct, r.enabled]));
    const list: AtRiskMailbox[] = [];

    for (const user of tenant.users) {
      if (user.quotaLimitGb <= 0) continue;
      const pct = Number(((user.quotaUsedGb / user.quotaLimitGb) * 100).toFixed(1));
      if (pct < 80) continue;
      const highestThreshold: QuotaThresholdLevel = pct >= 95 ? 95 : pct >= 90 ? 90 : 80;
      list.push({
        user,
        usagePct: pct,
        highestThreshold,
        ruleEnabled: Boolean(enabled && enabledMap.get(highestThreshold)),
      });
    }

    return list.sort((a, b) => b.usagePct - a.usagePct);
  }, [tenant.users, rules, enabled]);

  const thresholdCounts = useMemo(() => {
    const counts: Record<QuotaThresholdLevel, number> = { 80: 0, 90: 0, 95: 0 };
    for (const item of atRiskMailboxes) {
      if (item.usagePct >= 80) counts[80] += 1;
      if (item.usagePct >= 90) counts[90] += 1;
      if (item.usagePct >= 95) counts[95] += 1;
    }
    return counts;
  }, [atRiskMailboxes]);

  const hasUnsavedChanges = useMemo(() => {
    const src = tenant.quotaAlerting;
    if (
      enabled !== src.enabled ||
      senderAddress !== src.senderAddress ||
      adminCcAddress !== src.adminCcAddress ||
      cooldownHours !== src.cooldownHours
    ) {
      return true;
    }
    return JSON.stringify(rules) !== JSON.stringify(src.rules);
  }, [tenant.quotaAlerting, enabled, senderAddress, adminCcAddress, cooldownHours, rules]);

  const updateRule = (
    thresholdPct: QuotaThresholdLevel,
    patch: Partial<QuotaAlertRule>
  ) => {
    setRules((prev) =>
      prev.map((r) => (r.thresholdPct === thresholdPct ? { ...r, ...patch } : r))
    );
  };

  const handleSavePolicy = (e?: React.FormEvent) => {
    e?.preventDefault();
    onUpdateQuotaAlerting(tenant.id, {
      ...tenant.quotaAlerting,
      enabled,
      senderAddress: senderAddress.trim(),
      adminCcAddress: adminCcAddress.trim(),
      cooldownHours: Math.max(1, Number(cooldownHours) || 24),
      rules,
    });
  };

  const sampleUser =
    atRiskMailboxes.find((m) => m.highestThreshold === activeThreshold)?.user ??
    atRiskMailboxes[0]?.user ??
    tenant.users[0];

  const sampleUsedGb = sampleUser
    ? ((sampleUser.quotaLimitGb * (activeThreshold + 1.4)) / 100).toFixed(1)
    : ((50 * (activeThreshold + 1.4)) / 100).toFixed(1);
  const sampleLimitGb = sampleUser ? sampleUser.quotaLimitGb.toString() : '50';

  const previewSubject = activeRule
    ? interpolateTemplate(activeRule.subjectTemplate, {
        userName: sampleUser?.name ?? 'Alex Morgan',
        usagePct: (activeThreshold + 1.4).toFixed(1),
        usedGb: sampleUsedGb,
        limitGb: sampleLimitGb,
        tenantName: tenant.name,
      })
    : '';

  const previewBody = activeRule
    ? interpolateTemplate(activeRule.bodyTemplate, {
        userName: sampleUser?.name ?? 'Alex Morgan',
        usagePct: (activeThreshold + 1.4).toFixed(1),
        usedGb: sampleUsedGb,
        limitGb: sampleLimitGb,
        tenantName: tenant.name,
      })
    : '';

  return (
    <section
      aria-labelledby="quota-alerting-heading"
      className="space-y-6 pt-2"
    >
      {/* Section Heading & Action Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-t border-slate-200 dark:border-slate-800 pt-6">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <h3
              id="quota-alerting-heading"
              className="text-sm font-semibold text-slate-950 dark:text-white"
            >
              Storage Quota Alerting (80% / 90% / 95%)
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure automatic email warnings to mailbox owners as storage utilization crosses 80%,
            90%, and 95% of their assigned quota.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRunQuotaAlertSweep(tenant.id)}
            disabled={!enabled}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Run Quota Check &amp; Notify
          </button>
          <button
            type="button"
            onClick={handleSavePolicy}
            disabled={!hasUnsavedChanges}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Save Alerting Policy
          </button>
        </div>
      </div>

      {/* Policy Settings & Threshold Editor */}
      <form
        onSubmit={handleSavePolicy}
        className="grid grid-cols-1 xl:grid-cols-12 gap-6"
      >
        {/* Left: Global Delivery Controls + Threshold Selector Cards */}
        <div className="xl:col-span-5 space-y-4">
          <div className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Automatic Quota Notifications
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {enabled
                    ? 'Active — evaluated hourly against Dovecot quota counters'
                    : 'Paused — no automated threshold alerts are dispatched'}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => setEnabled((prev) => !prev)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  enabled ? 'bg-blue-700 dark:bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    enabled ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="qa-sender"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Notification From Address
                </label>
                <input
                  id="qa-sender"
                  type="email"
                  value={senderAddress}
                  onChange={(e) => setSenderAddress(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="qa-admin-cc"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Admin CC Address
                  </label>
                  <input
                    id="qa-admin-cc"
                    type="email"
                    value={adminCcAddress}
                    onChange={(e) => setAdminCcAddress(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="qa-cooldown"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Repeat Cooldown
                  </label>
                  <select
                    id="qa-cooldown"
                    value={cooldownHours}
                    onChange={(e) => setCooldownHours(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  >
                    <option value={12}>Every 12 hours</option>
                    <option value={24}>Every 24 hours</option>
                    <option value={48}>Every 48 hours</option>
                    <option value={72}>Every 72 hours</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Threshold Tiers List (80% / 90% / 95%) */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {rules.map((rule) => {
              const isSelected = activeThreshold === rule.thresholdPct;
              const matchCount = thresholdCounts[rule.thresholdPct];
              const severityTextClass =
                rule.thresholdPct === 95
                  ? 'text-red-700 dark:text-red-400'
                  : rule.thresholdPct === 90
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-blue-700 dark:text-blue-400';

              return (
                <div
                  key={rule.thresholdPct}
                  onClick={() => setActiveThreshold(rule.thresholdPct)}
                  className={`p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/60 dark:bg-blue-950/35'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
                          {rule.thresholdPct}%
                        </span>
                        <span className={`text-xs font-semibold ${severityTextClass}`}>
                          {rule.severity}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                        {matchCount} {matchCount === 1 ? 'mailbox' : 'mailboxes'} currently ≥{' '}
                        {rule.thresholdPct}%
                        {rule.ccTenantAdmins ? ' · CC Admins' : ''}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rule.enabled ? 'On' : 'Off'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.enabled}
                        aria-label={`Toggle ${rule.thresholdPct}% quota alert`}
                        onClick={() =>
                          updateRule(rule.thresholdPct, { enabled: !rule.enabled })
                        }
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          rule.enabled
                            ? 'bg-blue-700 dark:bg-blue-600'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            rule.enabled ? 'translate-x-4.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Threshold Notification Template Editor & Preview */}
        {activeRule && (
          <div className="xl:col-span-7 p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-semibold text-slate-950 dark:text-white">
                    {activeRule.thresholdPct}% Quota Notification — {activeRule.severity}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Variables:{' '}
                    <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {'{{UserName}} {{UsagePct}} {{UsedGb}} {{LimitGb}} {{TenantName}}'}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPreview((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {showPreview ? 'Edit Template' : 'Preview Email'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendTestQuotaAlert(tenant.id, activeRule.thresholdPct)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Test ({activeRule.thresholdPct}%)
                  </button>
                </div>
              </div>

              {showPreview ? (
                <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3 text-xs">
                  <div className="space-y-1 pb-3 border-b border-slate-200 dark:border-slate-800 font-mono text-[11px]">
                    <div className="flex gap-2">
                      <span className="text-slate-500 w-14 shrink-0">From:</span>
                      <span className="text-slate-800 dark:text-slate-200">{senderAddress}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-slate-500 w-14 shrink-0">To:</span>
                      <span className="text-slate-800 dark:text-slate-200">
                        {sampleUser?.email ?? 'user@example.com'}
                      </span>
                    </div>
                    {activeRule.ccTenantAdmins && (
                      <div className="flex gap-2">
                        <span className="text-slate-500 w-14 shrink-0">Cc:</span>
                        <span className="text-slate-800 dark:text-slate-200">{adminCcAddress}</span>
                      </div>
                    )}
                    <div className="flex gap-2 pt-1">
                      <span className="text-slate-500 w-14 shrink-0">Subject:</span>
                      <span className="font-sans font-semibold text-slate-950 dark:text-white">
                        {previewSubject}
                      </span>
                    </div>
                  </div>
                  <div className="whitespace-pre-line text-slate-700 dark:text-slate-300 leading-relaxed">
                    {previewBody}
                  </div>
                  {activeRule.includeCleanupGuide && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                      Included footer: Self-service cleanup instructions (Auto-Archive Rules, Large
                      Attachment Search, and Trash Purge).
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="qa-subject-tpl"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Email Subject Template
                    </label>
                    <input
                      id="qa-subject-tpl"
                      type="text"
                      value={activeRule.subjectTemplate}
                      onChange={(e) =>
                        updateRule(activeRule.thresholdPct, { subjectTemplate: e.target.value })
                      }
                      className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="qa-body-tpl"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Email Message Body
                    </label>
                    <textarea
                      id="qa-body-tpl"
                      rows={5}
                      value={activeRule.bodyTemplate}
                      onChange={(e) =>
                        updateRule(activeRule.thresholdPct, { bodyTemplate: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 leading-relaxed"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
                    <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={activeRule.ccTenantAdmins}
                        onChange={(e) =>
                          updateRule(activeRule.thresholdPct, {
                            ccTenantAdmins: e.target.checked,
                          })
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                      />
                      <span>CC tenant admins ({adminCcAddress || 'admin'})</span>
                    </label>

                    <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={activeRule.includeCleanupGuide}
                        onChange={(e) =>
                          updateRule(activeRule.thresholdPct, {
                            includeCleanupGuide: e.target.checked,
                          })
                        }
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                      />
                      <span>Append mailbox cleanup &amp; auto-archive tips</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {hasUnsavedChanges && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  You have unsaved alerting configuration changes.
                </span>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            )}
          </div>
        )}
      </form>

      {/* Bottom Row: At-Risk Mailboxes + Recent Dispatched Quota Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* At-Risk Mailboxes Currently >= 80% */}
        <div className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Mailboxes Crossing Alert Thresholds
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live evaluation of {tenant.users.length} provisioned mailboxes in {tenant.name}
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {atRiskMailboxes.length} at risk
            </span>
          </div>

          {atRiskMailboxes.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              All mailboxes in {tenant.name} are currently below 80% storage utilization.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <th className="pb-2 font-medium">Mailbox</th>
                    <th className="pb-2 font-medium">Utilization</th>
                    <th className="pb-2 font-medium text-right">Tier</th>
                    <th className="pb-2 font-medium text-right">Alert Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {atRiskMailboxes.map((item) => {
                    const barColor =
                      item.highestThreshold === 95
                        ? 'bg-red-600 dark:bg-red-500'
                        : item.highestThreshold === 90
                          ? 'bg-amber-500 dark:bg-amber-400'
                          : 'bg-blue-600 dark:bg-blue-500';
                    const tierText =
                      item.highestThreshold === 95
                        ? 'text-red-700 dark:text-red-400'
                        : item.highestThreshold === 90
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-blue-700 dark:text-blue-400';

                    return (
                      <tr key={item.user.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {item.user.name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {item.user.email}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 min-w-[140px]">
                          <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[11px] mb-1">
                            <span className="text-slate-700 dark:text-slate-300">
                              {item.user.quotaUsedGb.toFixed(1)} / {item.user.quotaLimitGb} GB
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {item.usagePct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${Math.min(100, item.usagePct)}%` }}
                            />
                          </div>
                        </td>
                        <td className={`py-2.5 text-right font-mono tabular-nums font-semibold ${tierText}`}>
                          ≥ {item.highestThreshold}%
                        </td>
                        <td className="py-2.5 text-right">
                          {item.ruleEnabled ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                              <Mail className="w-3 h-3" />
                              Auto-Notify
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <AlertTriangle className="w-3 h-3" />
                              Paused
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Dispatched Quota Alert Notifications */}
        <div className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Recent Quota Alert Deliveries
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Audit log of automated threshold warnings and admin test dispatches
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {tenant.quotaAlerting.recentAlerts.length} logged
            </span>
          </div>

          {tenant.quotaAlerting.recentAlerts.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No quota alerts have been dispatched yet for {tenant.name}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <th className="pb-2 font-medium">Recipient</th>
                    <th className="pb-2 font-medium text-right">Threshold</th>
                    <th className="pb-2 font-medium text-right">Recorded</th>
                    <th className="pb-2 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {tenant.quotaAlerting.recentAlerts.slice(0, 8).map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-2 pr-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {ev.recipientName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {ev.timestamp}
                          {ev.ccAdmins ? ' · CC Admins' : ''}
                        </div>
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                        {ev.thresholdPct}%
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {ev.usagePct.toFixed(1)}% ({ev.usedGb.toFixed(1)} GB)
                      </td>
                      <td className="py-2 text-right font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {ev.deliveryStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
