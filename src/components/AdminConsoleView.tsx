import { useMemo, useState } from 'react';
import {
  Building2,
  Calendar as CalendarIcon,
  Check,
  Copy,
  Globe,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CalendarEvent,
  CustomDomain,
  ManagedUser,
  MessageTraceEntry,
  ResourceMailbox,
  Tenant,
} from '../types';
import { Avatar } from './Avatar';

interface AdminConsoleViewProps {
  tenants: Tenant[];
  activeTenantId: string;
  calendarEvents: CalendarEvent[];
  onSelectTenant: (tenantId: string) => void;
  onAddDomain: (tenantId: string, domainFqdn: string) => void;
  onVerifyDomainDns: (tenantId: string, domainId: string) => void;
  onProvisionUser: (
    tenantId: string,
    user: Omit<ManagedUser, 'id' | 'lastLogin' | 'quotaUsedGb' | 'aliases'>
  ) => void;
  onUpdateUserStatus: (
    tenantId: string,
    userId: string,
    status: ManagedUser['status']
  ) => void;
  onAddResource: (
    tenantId: string,
    resource: Omit<ResourceMailbox, 'id' | 'calendarSourceId'>
  ) => void;
  onUpdateResource: (tenantId: string, resource: ResourceMailbox) => void;
  onDeleteResource: (tenantId: string, resourceId: string) => void;
  onOpenCalendar: () => void;
  onReleaseQuarantine: (tenantId: string, trace: MessageTraceEntry) => void;
  onPurgeQuarantine: (tenantId: string, traceId: string) => void;
  onTogglePolicy: (tenantId: string, policyId: string) => void;
  onNotify: (message: string) => void;
}

type AdminTab = 'overview' | 'domains' | 'users' | 'resources' | 'trace' | 'security';

export function AdminConsoleView({
  tenants,
  activeTenantId,
  calendarEvents,
  onSelectTenant,
  onAddDomain,
  onVerifyDomainDns,
  onProvisionUser,
  onUpdateUserStatus,
  onAddResource,
  onUpdateResource,
  onDeleteResource,
  onOpenCalendar,
  onReleaseQuarantine,
  onPurgeQuarantine,
  onTogglePolicy,
  onNotify,
}: AdminConsoleViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [verifyingDomainId, setVerifyingDomainId] = useState<string | null>(null);
  const [traceSearch, setTraceSearch] = useState('');
  const [traceStatusFilter, setTraceStatusFilter] = useState<string>('all');
  const [userSearch, setUserSearch] = useState('');
  const [resourceSearch, setResourceSearch] = useState('');
  const [resourceTypeFilter, setResourceTypeFilter] = useState<'all' | 'Room' | 'Equipment'>('all');

  // Modals
  const [showAddDomainModal, setShowAddDomainModal] = useState(false);
  const [newDomainFqdn, setNewDomainFqdn] = useState('');
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserLocalPart, setNewUserLocalPart] = useState('');
  const [newUserRole, setNewUserRole] = useState<ManagedUser['role']>('Member');
  const [newUserDept, setNewUserDept] = useState('Engineering');
  const [newUserQuota, setNewUserQuota] = useState(50);

  // Resource Add/Edit modal state
  const [showResourceModal, setShowResourceModal] = useState(false);
  const [editingResource, setEditingResource] = useState<ResourceMailbox | null>(null);
  const [resName, setResName] = useState('');
  const [resLocalPart, setResLocalPart] = useState('');
  const [resType, setResType] = useState<'Room' | 'Equipment'>('Room');
  const [resCapacity, setResCapacity] = useState(12);
  const [resLocation, setResLocation] = useState('');
  const [resPolicy, setResPolicy] = useState<'Auto-Accept' | 'Moderated'>('Auto-Accept');
  const [resFeatures, setResFeatures] = useState('4K Display, SIP Conferencing');
  const [resStatus, setResStatus] = useState<'Available' | 'Maintenance'>('Available');

  // Inline quick-edit state for Capacity Limit & Custom Location
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineCapacity, setInlineCapacity] = useState<number>(1);
  const [inlineLocation, setInlineLocation] = useState<string>('');

  const tenant = useMemo(
    () => tenants.find((t) => t.id === activeTenantId) ?? tenants[0],
    [tenants, activeTenantId]
  );

  const primaryDomain = tenant.domains.find((d) => d.isPrimary)?.domain ?? tenant.domains[0]?.domain ?? 'acme-corp.com';

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return tenant.users;
    return tenant.users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q)
    );
  }, [tenant.users, userSearch]);

  const filteredResources = useMemo(() => {
    const q = resourceSearch.trim().toLowerCase();
    return tenant.resources.filter((res) => {
      if (resourceTypeFilter !== 'all' && res.resourceType !== resourceTypeFilter) return false;
      if (!q) return true;
      return (
        res.name.toLowerCase().includes(q) ||
        res.email.toLowerCase().includes(q) ||
        res.location.toLowerCase().includes(q) ||
        res.features.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [tenant.resources, resourceSearch, resourceTypeFilter]);

  const openAddResourceModal = () => {
    setEditingResource(null);
    setResName('');
    setResLocalPart('');
    setResType('Room');
    setResCapacity(10);
    setResLocation('San Francisco HQ · Floor 10');
    setResPolicy('Auto-Accept');
    setResFeatures('4K Display, Whiteboard');
    setResStatus('Available');
    setShowResourceModal(true);
  };

  const openEditResourceModal = (res: ResourceMailbox) => {
    setEditingResource(res);
    setResName(res.name);
    setResLocalPart(res.email.split('@')[0] ?? '');
    setResType(res.resourceType);
    setResCapacity(res.capacity);
    setResLocation(res.location);
    setResPolicy(res.bookingPolicy);
    setResFeatures(res.features.join(', '));
    setResStatus(res.status);
    setShowResourceModal(true);
  };

  const handleResourceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resName.trim() || !resLocation.trim()) return;
    const parsedFeatures = resFeatures
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingResource) {
      onUpdateResource(tenant.id, {
        ...editingResource,
        name: resName.trim(),
        resourceType: resType,
        capacity: Math.max(1, Number(resCapacity) || 1),
        location: resLocation.trim(),
        bookingPolicy: resPolicy,
        features: parsedFeatures,
        status: resStatus,
      });
    } else {
      const cleanLocal =
        resLocalPart
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9._-]/g, '') ||
        `${resType === 'Room' ? 'room' : 'equip'}-${resName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')}`;
      onAddResource(tenant.id, {
        name: resName.trim(),
        email: `${cleanLocal}@${primaryDomain}`,
        resourceType: resType,
        capacity: Math.max(1, Number(resCapacity) || 1),
        location: resLocation.trim(),
        bookingPolicy: resPolicy,
        features: parsedFeatures,
        status: resStatus,
      });
    }
    setShowResourceModal(false);
  };

  const startInlineResourceEdit = (res: ResourceMailbox) => {
    setInlineEditId(res.id);
    setInlineCapacity(res.capacity);
    setInlineLocation(res.location);
  };

  const commitInlineResourceEdit = (res: ResourceMailbox) => {
    const trimmedLocation = inlineLocation.trim();
    if (!trimmedLocation) return;
    onUpdateResource(tenant.id, {
      ...res,
      capacity: Math.max(1, Math.min(500, Number(inlineCapacity) || 1)),
      location: trimmedLocation,
    });
    setInlineEditId(null);
  };

  const filteredTraces = useMemo(() => {
    const q = traceSearch.trim().toLowerCase();
    return tenant.traces.filter((tr) => {
      if (traceStatusFilter !== 'all' && tr.status.toLowerCase() !== traceStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tr.sender.toLowerCase().includes(q) ||
        tr.recipient.toLowerCase().includes(q) ||
        tr.subject.toLowerCase().includes(q) ||
        tr.messageId.toLowerCase().includes(q)
      );
    });
  }, [tenant.traces, traceSearch, traceStatusFilter]);

  const copyText = (id: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    onNotify('Copied DNS record value to clipboard.');
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
  };

  const handleVerifyDomain = (domain: CustomDomain) => {
    setVerifyingDomainId(domain.id);
    setTimeout(() => {
      onVerifyDomainDns(tenant.id, domain.id);
      setVerifyingDomainId(null);
    }, 650);
  };

  const handleAddDomainSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newDomainFqdn.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!cleaned || !cleaned.includes('.')) return;
    onAddDomain(tenant.id, cleaned);
    setNewDomainFqdn('');
    setShowAddDomainModal(false);
  };

  const handleProvisionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserLocalPart.trim()) return;
    const local = newUserLocalPart.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    onProvisionUser(tenant.id, {
      name: newUserName.trim(),
      email: `${local}@${primaryDomain}`,
      role: newUserRole,
      department: newUserDept.trim() || 'Operations',
      mfaMethod: 'Enrolling',
      quotaLimitGb: newUserQuota,
      status: 'Active',
    });
    setNewUserName('');
    setNewUserLocalPart('');
    setShowProvisionModal(false);
  };

  // Mail volume chart max scale
  const maxDailyVolume = Math.max(
    ...tenant.mailVolume.map((p) => p.inbound + p.outbound + p.blocked),
    1
  );

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-slate-950">
      {/* Admin Sub-Header: Tenant Switcher + Section Tabs */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-6 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="tenant-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tenant Context
            </label>
            <select
              id="tenant-select"
              value={tenant.id}
              onChange={(e) => onSelectTenant(e.target.value)}
              className="px-3 py-1.5 text-sm font-semibold rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-950 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-600"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {tenant.plan} · {tenant.region}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddDomainModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              Add Domain
            </button>
            <button
              type="button"
              onClick={() => setShowProvisionModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Provision Mailbox
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-6 overflow-x-auto text-sm" aria-label="Admin sections">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'domains', label: `Domains & DNS (${tenant.domains.length})` },
              { id: 'users', label: `Users & Mailboxes (${tenant.users.length})` },
              { id: 'resources', label: `Resources (${tenant.resources.length})` },
              { id: 'trace', label: `Message Trace (${tenant.traces.length})` },
              { id: 'security', label: 'Security & Audit' },
            ] as Array<{ id: AdminTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Main Scrollable Admin Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-6 py-6 space-y-8">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-950">
                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Provisioned Mailboxes
                  </div>
                  <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
                    {tenant.seatsUsed.toLocaleString()}
                    <span className="text-sm font-normal text-slate-400">
                      {' '}
                      / {tenant.seatsAllocated.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {Math.round((tenant.seatsUsed / tenant.seatsAllocated) * 100)}% seat utilization
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Outbound Inbox Deliverability
                  </div>
                  <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {tenant.deliverabilityRate.toFixed(2)}%
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    DMARC p=reject · MTA-STS enforced
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    S3 MIME &amp; Archive Storage
                  </div>
                  <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
                    {tenant.storageUsedTb.toFixed(1)} TB
                    <span className="text-sm font-normal text-slate-400">
                      {' '}
                      / {tenant.storageQuotaTb.toFixed(0)} TB
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    AES-256 KMS · Deduplicated blobs
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Monthly Recurring Billing
                  </div>
                  <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
                    ${tenant.monthlySpendUsd.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {tenant.plan} · Annual commitment
                  </div>
                </div>
              </div>

              {/* 7-Day Mail Flow Chart + Tenant Governance Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                        7-Day SMTP Transport Volume
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Postfix ingress &amp; egress messages across verified domains
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-blue-700" />
                        Inbound
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 dark:bg-slate-600" />
                        Outbound
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-xs bg-amber-600" />
                        Blocked / Spam
                      </span>
                    </div>
                  </div>

                  {/* Clean Stacked Bar SVG Chart */}
                  <div className="grid grid-cols-7 gap-3 items-end h-52 pt-4">
                    {tenant.mailVolume.map((point) => {
                      const inH = Math.round((point.inbound / maxDailyVolume) * 160);
                      const outH = Math.round((point.outbound / maxDailyVolume) * 160);
                      const blkH = Math.max(4, Math.round((point.blocked / maxDailyVolume) * 160));
                      const total = point.inbound + point.outbound + point.blocked;
                      return (
                        <div key={point.day} className="flex flex-col items-center gap-2">
                          <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {(total / 1000).toFixed(0)}k
                          </div>
                          <div className="w-full max-w-[38px] flex flex-col justify-end rounded-xs overflow-hidden">
                            <div
                              style={{ height: `${blkH}px` }}
                              className="w-full bg-amber-600"
                              title={`Blocked: ${point.blocked.toLocaleString()}`}
                            />
                            <div
                              style={{ height: `${outH}px` }}
                              className="w-full bg-slate-400 dark:bg-slate-600"
                              title={`Outbound: ${point.outbound.toLocaleString()}`}
                            />
                            <div
                              style={{ height: `${inH}px` }}
                              className="w-full bg-blue-700"
                              title={`Inbound: ${point.inbound.toLocaleString()}`}
                            />
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {point.day}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Governance Summary */}
                <div className="p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col justify-between space-y-5">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                      Tenant Posture Summary
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Control plane verification state
                    </p>

                    <dl className="mt-5 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Primary Domain</dt>
                        <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">
                          {primaryDomain}
                        </dd>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Quarantined Items</dt>
                        <dd className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                          {tenant.traces.filter((t) => t.status === 'Quarantined').length} pending
                        </dd>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Active Security Policies</dt>
                        <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {tenant.policies.filter((p) => p.enabled).length} / {tenant.policies.length}
                        </dd>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Tenant Isolation</dt>
                        <dd className="text-emerald-700 dark:text-emerald-400 font-medium">
                          PG RLS + KMS Active
                        </dd>
                      </div>
                      <div className="py-2.5 flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Open Relay Guard</dt>
                        <dd className="text-emerald-700 dark:text-emerald-400 font-medium">
                          Strict Reject (554)
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab('trace')}
                    className="w-full py-2 px-3 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    Inspect Message Trace &amp; Quarantine
                  </button>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: DOMAINS & DNS */}
          {activeTab === 'domains' && (
            <div className="space-y-6">
              {tenant.domains.map((dom) => {
                const isVerifying = verifyingDomainId === dom.id;
                return (
                  <div
                    key={dom.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h2 className="text-base font-semibold font-mono text-slate-950 dark:text-white">
                            {dom.domain}
                          </h2>
                          {dom.isPrimary && (
                            <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                              · Primary
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                          <span
                            className={
                              dom.status === 'verified'
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-amber-700 dark:text-amber-400 font-medium'
                            }
                          >
                            {dom.status === 'verified'
                              ? 'All DNS Records Verified'
                              : 'DNS Propagation Pending'}
                          </span>
                          {' · '}
                          {dom.mailboxesCount.toLocaleString()} mailboxes
                          {' · '}
                          DKIM rotation every {dom.dkimRotationDays} days
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleVerifyDomain(dom)}
                        disabled={isVerifying}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`}
                        />
                        {isVerifying ? 'Querying DNS...' : 'Verify DNS Records'}
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-950">
                          <tr>
                            <th className="py-2.5 pl-5 pr-3 font-medium">Purpose</th>
                            <th className="py-2.5 px-3 font-medium">Type</th>
                            <th className="py-2.5 px-3 font-medium">Host / Selector</th>
                            <th className="py-2.5 px-3 font-medium">Required Record Value</th>
                            <th className="py-2.5 px-3 font-medium">Status</th>
                            <th className="py-2.5 pl-3 pr-5 font-medium text-right">Copy</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {dom.records.map((rec) => (
                            <tr key={rec.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40">
                              <td className="py-3 pl-5 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                {rec.purpose}
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                                {rec.type}
                                {rec.priority ? ` (${rec.priority})` : ''}
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                {rec.host}
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400 max-w-md truncate">
                                {rec.value}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span
                                  className={
                                    rec.status === 'verified'
                                      ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                      : 'text-amber-700 dark:text-amber-400 font-medium'
                                  }
                                >
                                  {rec.status === 'verified' ? 'Verified' : 'Pending'}
                                </span>
                              </td>
                              <td className="py-3 pl-3 pr-5 text-right">
                                <button
                                  type="button"
                                  onClick={() => copyText(rec.id, rec.value)}
                                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                                  aria-label={`Copy ${rec.purpose} value`}
                                >
                                  {copiedId === rec.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: USERS & MAILBOXES */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-72">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter users, emails, departments..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Showing {filteredUsers.length} of {tenant.users.length} directory accounts
                </span>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pl-5 pr-3 font-medium">User &amp; Primary Mailbox</th>
                      <th className="py-2.5 px-3 font-medium">RBAC Role</th>
                      <th className="py-2.5 px-3 font-medium">MFA Method</th>
                      <th className="py-2.5 px-3 font-medium">Quota Usage</th>
                      <th className="py-2.5 px-3 font-medium">State</th>
                      <th className="py-2.5 pl-3 pr-5 font-medium text-right">Governance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredUsers.map((user) => {
                      const pct = Math.min(
                        100,
                        Math.round((user.quotaUsedGb / user.quotaLimitGb) * 100)
                      );
                      return (
                        <tr
                          key={user.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                        >
                          <td className="py-3 pl-5 pr-3">
                            <div className="flex items-center gap-3">
                              <Avatar name={user.name} src={user.avatar} size="sm" />
                              <div>
                                <div className="font-medium text-slate-900 dark:text-slate-100">
                                  {user.name}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  {user.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {user.role}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {user.mfaMethod}
                          </td>
                          <td className="py-3 px-3 min-w-[140px]">
                            <div className="flex items-center justify-between font-mono tabular-nums text-[11px] mb-1">
                              <span>{user.quotaUsedGb.toFixed(1)} GB</span>
                              <span className="text-slate-400">{user.quotaLimitGb} GB</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  pct > 80 ? 'bg-amber-600' : 'bg-blue-700'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={
                                user.status === 'Active'
                                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                  : user.status === 'Legal Hold'
                                    ? 'text-amber-700 dark:text-amber-400 font-medium'
                                    : 'text-red-700 dark:text-red-400 font-medium'
                              }
                            >
                              {user.status}
                            </span>
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap space-x-3">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateUserStatus(
                                  tenant.id,
                                  user.id,
                                  user.status === 'Legal Hold' ? 'Active' : 'Legal Hold'
                                )
                              }
                              className="text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white font-medium cursor-pointer"
                            >
                              {user.status === 'Legal Hold' ? 'Release Hold' : 'Legal Hold'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateUserStatus(
                                  tenant.id,
                                  user.id,
                                  user.status === 'Suspended' ? 'Active' : 'Suspended'
                                )
                              }
                              className="text-red-700 dark:text-red-400 hover:underline font-medium cursor-pointer"
                            >
                              {user.status === 'Suspended' ? 'Reactivate' : 'Suspend'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3B: RESOURCE MAILBOXES (ROOMS & EQUIPMENT) */}
          {activeTab === 'resources' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md">
                    {(['all', 'Room', 'Equipment'] as const).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setResourceTypeFilter(kind)}
                        className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                          resourceTypeFilter === kind
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {kind === 'all' ? 'All Resources' : `${kind}s`}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-64">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={resourceSearch}
                      onChange={(e) => setResourceSearch(e.target.value)}
                      placeholder="Filter rooms, floor, features..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenCalendar}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    <CalendarIcon className="w-3.5 h-3.5" />
                    Open Calendar
                  </button>
                  <button
                    type="button"
                    onClick={openAddResourceModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Add Resource
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pl-5 pr-3 font-medium">Resource Mailbox</th>
                      <th className="py-2.5 px-3 font-medium">Type</th>
                      <th className="py-2.5 px-3 font-medium text-right">Capacity</th>
                      <th className="py-2.5 px-3 font-medium">Location &amp; Equipment</th>
                      <th className="py-2.5 px-3 font-medium">Policy</th>
                      <th className="py-2.5 px-3 font-medium text-right">Bookings</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 pl-3 pr-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredResources.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-500">
                          No resource mailboxes match this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredResources.map((res) => {
                        const bookingCount = calendarEvents.filter(
                          (ev) => ev.resourceId === res.id
                        ).length;
                        const isInlineEditing = inlineEditId === res.id;
                        return (
                          <tr
                            key={res.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                          >
                            <td className="py-3 pl-5 pr-3">
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {res.name}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {res.email}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {res.resourceType}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {isInlineEditing ? (
                                <input
                                  type="number"
                                  min={1}
                                  max={500}
                                  value={inlineCapacity}
                                  onChange={(e) => setInlineCapacity(Number(e.target.value))}
                                  aria-label={`Capacity limit for ${res.name}`}
                                  className="w-20 px-2 py-1 text-right text-xs font-mono rounded border border-blue-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => startInlineResourceEdit(res)}
                                  className="hover:text-blue-700 dark:hover:text-blue-400 hover:underline cursor-pointer"
                                  title="Click to assign capacity limit"
                                >
                                  {res.resourceType === 'Room'
                                    ? `${res.capacity} seats`
                                    : `${res.capacity} unit`}
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-3 max-w-xs">
                              {isInlineEditing ? (
                                <input
                                  type="text"
                                  value={inlineLocation}
                                  onChange={(e) => setInlineLocation(e.target.value)}
                                  placeholder="Building, floor, wing..."
                                  aria-label={`Custom location for ${res.name}`}
                                  className="w-full min-w-[200px] px-2 py-1 text-xs rounded border border-blue-600 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => startInlineResourceEdit(res)}
                                  className="text-left block w-full group cursor-pointer"
                                  title="Click to edit custom location"
                                >
                                  <div className="text-slate-800 dark:text-slate-200 group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate">
                                    {res.location}
                                  </div>
                                  {res.features.length > 0 && (
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                      {res.features.join(' · ')}
                                    </div>
                                  )}
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {res.bookingPolicy}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {bookingCount}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={
                                  res.status === 'Available'
                                    ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                    : 'text-amber-700 dark:text-amber-400 font-medium'
                                }
                              >
                                {res.status}
                              </span>
                            </td>
                            <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap space-x-2.5">
                              {isInlineEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => commitInlineResourceEdit(res)}
                                    className="text-blue-700 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setInlineEditId(null)}
                                    className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openEditResourceModal(res)}
                                    className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white font-medium cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateResource(tenant.id, {
                                        ...res,
                                        status:
                                          res.status === 'Available' ? 'Maintenance' : 'Available',
                                      })
                                    }
                                    className="text-blue-700 dark:text-blue-400 font-medium hover:underline cursor-pointer"
                                  >
                                    {res.status === 'Available' ? 'Maintenance' : 'Restore'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteResource(tenant.id, res.id)}
                                    className="text-red-700 dark:text-red-400 hover:underline font-medium cursor-pointer"
                                    aria-label={`Delete ${res.name}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 inline" />
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: MESSAGE TRACE & QUARANTINE */}
          {activeTab === 'trace' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md">
                  {(['all', 'delivered', 'quarantined', 'rejected'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setTraceStatusFilter(status)}
                      className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer ${
                        traceStatusFilter === status
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <div className="relative w-72">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={traceSearch}
                    onChange={(e) => setTraceSearch(e.target.value)}
                    placeholder="Search sender, recipient, Message-ID..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pl-5 pr-3 font-medium">Time</th>
                      <th className="py-2.5 px-3 font-medium">Envelope &amp; Subject</th>
                      <th className="py-2.5 px-3 font-medium">Auth (SPF/DKIM/DMARC)</th>
                      <th className="py-2.5 px-3 font-medium">TLS / Latency</th>
                      <th className="py-2.5 px-3 font-medium">Disposition</th>
                      <th className="py-2.5 pl-3 pr-5 font-medium text-right">Quarantine Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredTraces.map((tr) => (
                      <tr key={tr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                        <td className="py-3 pl-5 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {tr.timestamp}
                        </td>
                        <td className="py-3 px-3 max-w-md">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {tr.subject}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {tr.sender} → {tr.recipient}
                          </div>
                          {tr.reason && (
                            <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                              {tr.reason}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] whitespace-nowrap">
                          <span className={tr.spf === 'pass' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
                            {tr.spf}
                          </span>
                          {' / '}
                          <span className={tr.dkim === 'pass' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
                            {tr.dkim}
                          </span>
                          {' / '}
                          <span className={tr.dmarc === 'pass' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
                            {tr.dmarc}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {tr.tls} · {tr.latencyMs} ms
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-medium">
                          <span
                            className={
                              tr.status === 'Delivered'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : tr.status === 'Quarantined'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-red-700 dark:text-red-400'
                            }
                          >
                            {tr.status}
                          </span>
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          {tr.status === 'Quarantined' ? (
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => onReleaseQuarantine(tenant.id, tr)}
                                className="text-blue-700 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                              >
                                Release to Inbox
                              </button>
                              <button
                                type="button"
                                onClick={() => onPurgeQuarantine(tenant.id, tr.id)}
                                className="text-red-700 dark:text-red-400 font-medium hover:underline cursor-pointer"
                              >
                                Purge
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: SECURITY POLICIES & IMMUTABLE AUDIT LOG */}
          {activeTab === 'security' && (
            <div className="space-y-8">
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Shield className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                    Tenant Security, Transport &amp; DLP Policies
                  </h2>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950">
                  {tenant.policies.map((pol) => (
                    <div
                      key={pol.id}
                      className="p-4 flex items-start justify-between gap-6"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-medium text-slate-950 dark:text-white">
                            {pol.title}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            · {pol.category} · {pol.scope}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl">
                          {pol.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={pol.enabled}
                        onClick={() => onTogglePolicy(tenant.id, pol.id)}
                        className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          pol.enabled
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {pol.enabled ? 'Enforced' : 'Disabled'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Lock className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                  <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                    Immutable Administrative Audit Log
                  </h2>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-5 pr-3 font-medium">Timestamp (UTC)</th>
                        <th className="py-2.5 px-3 font-medium">Actor</th>
                        <th className="py-2.5 px-3 font-medium">Event Action</th>
                        <th className="py-2.5 px-3 font-medium">Target Resource</th>
                        <th className="py-2.5 px-3 font-medium">Source IP</th>
                        <th className="py-2.5 pl-3 pr-5 font-medium text-right">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono">
                      {tenant.auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                          <td className="py-2.5 pl-5 pr-3 tabular-nums text-slate-500 whitespace-nowrap">
                            {log.timestamp}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {log.actor}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {log.action}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            {log.target}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums text-slate-500 whitespace-nowrap">
                            {log.ipAddress}
                          </td>
                          <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap text-emerald-700 dark:text-emerald-400 font-sans font-medium">
                            {log.outcome}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add Custom Domain Modal */}
      {showAddDomainModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Custom Domain"
        >
          <form
            onSubmit={handleAddDomainSubmit}
            className="w-full max-w-md rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Register Custom Email Domain
              </h2>
              <button
                type="button"
                onClick={() => setShowAddDomainModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Meridian automatically generates 2048-bit RSA DKIM keys in KMS alongside MX, SPF,
                DMARC, and MTA-STS records for DNS verification.
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Domain Name (FQDN)
                </label>
                <input
                  type="text"
                  required
                  value={newDomainFqdn}
                  onChange={(e) => setNewDomainFqdn(e.target.value)}
                  placeholder="apac.acme-corp.com"
                  className="w-full px-3 py-2 text-sm font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setShowAddDomainModal(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 rounded hover:bg-slate-200/70 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Generate DNS Records
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Provision Mailbox Modal */}
      {showProvisionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Provision New Mailbox"
        >
          <form
            onSubmit={handleProvisionSubmit}
            className="w-full max-w-md rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Provision Enterprise Mailbox
              </h2>
              <button
                type="button"
                onClick={() => setShowProvisionModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Devon Patel"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <div className="flex items-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                  <input
                    type="text"
                    required
                    value={newUserLocalPart}
                    onChange={(e) => setNewUserLocalPart(e.target.value)}
                    placeholder="devon.patel"
                    className="flex-1 px-3 py-2 text-xs font-mono bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                  <span className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-900 text-slate-500 border-l border-slate-200 dark:border-slate-700">
                    @{primaryDomain}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    RBAC Role
                  </label>
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as ManagedUser['role'])}
                    className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Member">Member</option>
                    <option value="Tenant Admin">Tenant Admin</option>
                    <option value="Security Auditor">Security Auditor</option>
                    <option value="Super Admin">Super Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Quota Limit (GB)
                  </label>
                  <select
                    value={newUserQuota}
                    onChange={(e) => setNewUserQuota(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value={25}>25 GB</option>
                    <option value={50}>50 GB</option>
                    <option value={100}>100 GB</option>
                    <option value={250}>250 GB</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Department / OU
                </label>
                <input
                  type="text"
                  value={newUserDept}
                  onChange={(e) => setNewUserDept(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setShowProvisionModal(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 rounded hover:bg-slate-200/70 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer"
              >
                Provision Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Resource Mailbox Modal */}
      {showResourceModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingResource ? 'Edit Resource Mailbox' : 'Add Resource Mailbox'}
        >
          <form
            onSubmit={handleResourceSubmit}
            className="w-full max-w-md rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {editingResource ? 'Edit Resource Mailbox' : 'Provision Resource Mailbox'}
              </h2>
              <button
                type="button"
                onClick={() => setShowResourceModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Resource Name
                </label>
                <input
                  type="text"
                  required
                  value={resName}
                  onChange={(e) => setResName(e.target.value)}
                  placeholder="Summit Conference Room — Floor 8"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              {!editingResource && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Resource SMTP Address
                  </label>
                  <div className="flex items-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                    <input
                      type="text"
                      value={resLocalPart}
                      onChange={(e) => setResLocalPart(e.target.value)}
                      placeholder="room-summit-f8"
                      className="flex-1 px-3 py-2 text-xs font-mono bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                    <span className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-900 text-slate-500 border-l border-slate-200 dark:border-slate-700">
                      @{primaryDomain}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Resource Type
                  </label>
                  <select
                    value={resType}
                    onChange={(e) => setResType(e.target.value as 'Room' | 'Equipment')}
                    className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Room">Meeting Room</option>
                    <option value="Equipment">Shared Equipment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Capacity ({resType === 'Room' ? 'Seats' : 'Units'})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={resCapacity}
                    onChange={(e) => setResCapacity(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Location / Building &amp; Floor
                </label>
                <input
                  type="text"
                  required
                  value={resLocation}
                  onChange={(e) => setResLocation(e.target.value)}
                  placeholder="San Francisco HQ · Floor 8 East"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Booking Policy
                  </label>
                  <select
                    value={resPolicy}
                    onChange={(e) => setResPolicy(e.target.value as 'Auto-Accept' | 'Moderated')}
                    className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Auto-Accept">Auto-Accept (CalDAV)</option>
                    <option value="Moderated">Moderated Approval</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Operational Status
                  </label>
                  <select
                    value={resStatus}
                    onChange={(e) => setResStatus(e.target.value as 'Available' | 'Maintenance')}
                    className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Available">Available</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Equipment &amp; Amenities (comma-separated)
                </label>
                <input
                  type="text"
                  value={resFeatures}
                  onChange={(e) => setResFeatures(e.target.value)}
                  placeholder="4K Display, SIP Audio, Whiteboard"
                  className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setShowResourceModal(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 rounded hover:bg-slate-200/70 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer"
              >
                {editingResource ? 'Save Changes' : 'Create Resource'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
