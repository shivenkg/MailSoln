import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Filter,
  Globe,
  KeyRound,
  Layers,
  Lock,
  LogIn,
  Palette,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  CustomDomain,
  DnsAccessLevel,
  DomainFeatureKey,
  DomainWhiteLabelConfig,
  LandingPageCompanyConfig,
  MailboxUserRole,
  ManagedUser,
  SaasBillingCycle,
  SaasLicenseConfig,
  SaasLicensePlan,
  SaasLicenseStatus,
  Tenant,
} from '../types';
import {
  CORE_DOMAIN_FEATURES,
  DOMAIN_FEATURE_CATALOG,
  DOMAIN_FEATURE_CATEGORIES,
  DomainFeatureCategory,
  SAAS_PLAN_PRESETS,
  calculateEstimatedMonthlySpend,
  generateSaasLicenseKey,
  getEffectiveDomainFeatures,
  getEffectiveSaasLicense,
} from '../utils/saasEngine';
import {
  DNS_ACCESS_LEVEL_OPTIONS,
  getDnsAccessLabel,
  getEffectiveUserRbac,
} from '../utils/userRbac';
import {
  BRAND_LOGO_PRESETS,
  DEFAULT_LANDING_COMPANY_CONFIG,
  buildBrandLogoSvg,
  getEffectiveDomainWhiteLabel,
} from '../utils/whiteLabelEngine';
import { AiEngineGatewayState } from '../types';
import { AiEnginesGatewayPanel } from './AiEnginesManagerModal';
import { Avatar } from './Avatar';

interface SaasEngineSectionProps {
  tenant: Tenant;
  accessibleDomains: CustomDomain[];
  currentUserRole: MailboxUserRole;
  currentUserEmail?: string;
  onUpdateSaasLicense: (tenantId: string, license: SaasLicenseConfig) => void;
  onUpdateDomainFeatures: (
    tenantId: string,
    domainId: string,
    enabledFeatures: DomainFeatureKey[]
  ) => void;
  onDefineTenantAdmin: (
    tenantId: string,
    payload: {
      userId: string;
      assignedDomains: string[];
      allowAllTenantDomains: boolean;
      dnsAccessLevel: DnsAccessLevel;
      setAsPrimaryContact: boolean;
    }
  ) => void;
  onRevokeTenantAdmin: (tenantId: string, userId: string) => void;
  onOpenUserRbacConsole: (user: ManagedUser) => void;
  onOpenUserMailboxConsole: (user: ManagedUser) => void;
  isSuperAdminSession?: boolean;
  onSuperAdminSwitchMailbox?: (user: ManagedUser, tenant: Tenant) => void;
  landingCompanyConfig?: LandingPageCompanyConfig;
  onUpdateLandingCompanyConfig?: (config: LandingPageCompanyConfig) => void;
  onUpdateDomainWhiteLabel?: (
    tenantId: string,
    domainName: string,
    whiteLabel: DomainWhiteLabelConfig
  ) => void;
  onNotify: (message: string) => void;
}

const LICENSE_STATUS_OPTIONS: SaasLicenseStatus[] = [
  'Active',
  'Trial',
  'Grace Period',
  'Suspended',
];

const PLAN_OPTIONS: SaasLicensePlan[] = [
  'Growth',
  'Enterprise Business',
  'Enterprise Sovereign',
];

export function SaasEngineSection({
  tenant,
  accessibleDomains,
  currentUserRole,
  currentUserEmail,
  onUpdateSaasLicense,
  onUpdateDomainFeatures,
  onDefineTenantAdmin,
  onRevokeTenantAdmin,
  onOpenUserRbacConsole,
  onOpenUserMailboxConsole,
  isSuperAdminSession = false,
  onSuperAdminSwitchMailbox,
  landingCompanyConfig = DEFAULT_LANDING_COMPANY_CONFIG,
  onUpdateLandingCompanyConfig,
  onUpdateDomainWhiteLabel,
  onNotify,
}: SaasEngineSectionProps) {
  const isSuperAdmin = currentUserRole === 'Super Admin' || isSuperAdminSession;
  const canConfigureFeaturesAndAdmins =
    currentUserRole === 'Super Admin' || currentUserRole === 'Tenant Admin';

  const effectiveLicense = useMemo(() => getEffectiveSaasLicense(tenant), [tenant]);

  // License editor state
  const [plan, setPlan] = useState<SaasLicensePlan>(effectiveLicense.plan);
  const [status, setStatus] = useState<SaasLicenseStatus>(effectiveLicense.status);
  const [billingCycle, setBillingCycle] = useState<SaasBillingCycle>(
    effectiveLicense.billingCycle
  );
  const [licenseKey, setLicenseKey] = useState(effectiveLicense.licenseKey);
  const [seatsLicensed, setSeatsLicensed] = useState<number>(effectiveLicense.seatsLicensed);
  const [maxDomains, setMaxDomains] = useState<number>(effectiveLicense.maxDomains);
  const [storagePoolTb, setStoragePoolTb] = useState<number>(effectiveLicense.storagePoolTb);
  const [pricePerSeatUsd, setPricePerSeatUsd] = useState<number>(effectiveLicense.pricePerSeatUsd);
  const [renewalDate, setRenewalDate] = useState<string>(effectiveLicense.renewalDate);
  const [enforceSeatCap, setEnforceSeatCap] = useState<boolean>(effectiveLicense.enforceSeatCap);
  const [showProductLandingPage, setShowProductLandingPage] = useState<boolean>(
    effectiveLicense.showProductLandingPage ?? true
  );
  const [copiedKey, setCopiedKey] = useState(false);

  // Domain-wise feature editor state
  const [selectedDomainId, setSelectedDomainId] = useState<string>(
    accessibleDomains[0]?.id ?? tenant.domains[0]?.id ?? ''
  );
  const [draftDomainFeatures, setDraftDomainFeatures] = useState<DomainFeatureKey[]>([]);
  const [activeFeatureCategory, setActiveFeatureCategory] = useState<
    'All' | DomainFeatureCategory
  >('All');
  const [featureSearchQuery, setFeatureSearchQuery] = useState<string>('');

  // Define Tenant Admin form state
  const [selectedAdminUserId, setSelectedAdminUserId] = useState<string>('');
  const [adminScopeAllDomains, setAdminScopeAllDomains] = useState<boolean>(true);
  const [adminSelectedDomains, setAdminSelectedDomains] = useState<string[]>([]);
  const [adminDnsLevel, setAdminDnsLevel] = useState<DnsAccessLevel>('manage');
  const [setAsPrimaryContact, setSetAsPrimaryContact] = useState<boolean>(true);
  const [aiGatewayState, setAiGatewayState] = useState<AiEngineGatewayState | null>(null);

  useEffect(() => {
    setPlan(effectiveLicense.plan);
    setStatus(effectiveLicense.status);
    setBillingCycle(effectiveLicense.billingCycle);
    setLicenseKey(effectiveLicense.licenseKey);
    setSeatsLicensed(effectiveLicense.seatsLicensed);
    setMaxDomains(effectiveLicense.maxDomains);
    setStoragePoolTb(effectiveLicense.storagePoolTb);
    setPricePerSeatUsd(effectiveLicense.pricePerSeatUsd);
    setRenewalDate(effectiveLicense.renewalDate);
    setEnforceSeatCap(effectiveLicense.enforceSeatCap);
    setShowProductLandingPage(effectiveLicense.showProductLandingPage ?? true);
  }, [tenant.id, effectiveLicense]);

  useEffect(() => {
    if (
      accessibleDomains.length > 0 &&
      !accessibleDomains.some((d) => d.id === selectedDomainId)
    ) {
      setSelectedDomainId(accessibleDomains[0].id);
    }
  }, [accessibleDomains, selectedDomainId]);

  const activeDomain = useMemo(
    () => accessibleDomains.find((d) => d.id === selectedDomainId) ?? accessibleDomains[0] ?? null,
    [accessibleDomains, selectedDomainId]
  );

  useEffect(() => {
    if (!activeDomain) {
      setDraftDomainFeatures([]);
      return;
    }
    setDraftDomainFeatures(getEffectiveDomainFeatures(activeDomain, effectiveLicense.plan));
  }, [activeDomain, effectiveLicense.plan]);

  // Landing Page Footer Company Profile & Logo state (SaaS Admin)
  const [companyForm, setCompanyForm] = useState<LandingPageCompanyConfig>(landingCompanyConfig);

  useEffect(() => {
    setCompanyForm(landingCompanyConfig);
  }, [landingCompanyConfig]);

  // Domain-Based Customer White-Labeling state
  const [whiteLabelDomainId, setWhiteLabelDomainId] = useState<string>(
    accessibleDomains[0]?.id ?? tenant.domains[0]?.id ?? ''
  );
  const selectedWhiteLabelDomain = useMemo(
    () =>
      accessibleDomains.find((d) => d.id === whiteLabelDomainId) ??
      accessibleDomains[0] ??
      tenant.domains[0] ??
      null,
    [accessibleDomains, tenant.domains, whiteLabelDomainId]
  );

  const [domainWhiteLabelDraft, setDomainWhiteLabelDraft] = useState<DomainWhiteLabelConfig>(() =>
    selectedWhiteLabelDomain
      ? getEffectiveDomainWhiteLabel(selectedWhiteLabelDomain, tenant.name)
      : {
          enabled: true,
          brandName: `${tenant.name} Mail`,
          companyName: tenant.name,
          logoUrl: BRAND_LOGO_PRESETS[1].logoUrl,
          tagline: 'Enterprise Mail Workspace',
          supportEmail: '',
          customerSuggestionNote: '',
        }
  );

  useEffect(() => {
    if (!selectedWhiteLabelDomain) return;
    setDomainWhiteLabelDraft(
      getEffectiveDomainWhiteLabel(selectedWhiteLabelDomain, tenant.name)
    );
  }, [selectedWhiteLabelDomain, tenant.name]);

  const handleCompanyLogoFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCompanyForm((prev) => ({ ...prev, logoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDomainWhiteLabelLogoFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDomainWhiteLabelDraft((prev) => ({
          ...prev,
          logoUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCompanyFooterConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      onNotify('Only SaaS Super Admins can modify the Product Landing Page company footer & logo.');
      return;
    }
    const nextConfig: LandingPageCompanyConfig = {
      ...companyForm,
      companyName: companyForm.companyName.trim() || DEFAULT_LANDING_COMPANY_CONFIG.companyName,
      productName: companyForm.productName.trim() || DEFAULT_LANDING_COMPANY_CONFIG.productName,
      logoUrl: companyForm.logoUrl.trim() || DEFAULT_LANDING_COMPANY_CONFIG.logoUrl,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUserEmail,
    };
    onUpdateLandingCompanyConfig?.(nextConfig);
  };

  const handleSaveDomainWhiteLabel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWhiteLabelDomain) return;
    const trimmedBrand =
      domainWhiteLabelDraft.brandName.trim() || `${selectedWhiteLabelDomain.domain} Mail`;
    const trimmedCompany = domainWhiteLabelDraft.companyName.trim() || tenant.name;
    const logoUrl =
      domainWhiteLabelDraft.logoUrl.trim() ||
      buildBrandLogoSvg({
        initials: trimmedBrand.slice(0, 2).toUpperCase(),
        bgStart: '#1d4ed8',
        bgEnd: '#0f172a',
        shape: 'hex',
      });

    const nextWl: DomainWhiteLabelConfig = {
      ...domainWhiteLabelDraft,
      brandName: trimmedBrand,
      companyName: trimmedCompany,
      logoUrl,
      updatedAt: new Date().toISOString(),
      updatedBy: currentUserEmail,
    };
    onUpdateDomainWhiteLabel?.(tenant.id, selectedWhiteLabelDomain.domain, nextWl);
  };

  useEffect(() => {
    const candidate =
      tenant.users.find((u) => u.role === 'Tenant Admin') ??
      tenant.users.find((u) => u.role !== 'Super Admin') ??
      tenant.users[0];
    if (candidate) {
      setSelectedAdminUserId(candidate.id);
      const rbac = getEffectiveUserRbac(candidate, tenant.domains);
      const domList =
        rbac.allowedDomains.length > 0
          ? rbac.allowedDomains
          : accessibleDomains.map((d) => d.domain.toLowerCase());
      setAdminSelectedDomains(domList);
      setAdminScopeAllDomains(
        Boolean(
          rbac.allowAllTenantDomains ||
            (accessibleDomains.length > 0 && domList.length >= accessibleDomains.length)
        )
      );
      setAdminDnsLevel(rbac.dnsAccessLevel === 'none' ? 'manage' : rbac.dnsAccessLevel);
    }
  }, [tenant.id, accessibleDomains, tenant.domains, tenant.users]);

  const draftLicensePreview: SaasLicenseConfig = {
    licenseKey,
    plan,
    status,
    billingCycle,
    seatsLicensed,
    maxDomains,
    storagePoolTb,
    pricePerSeatUsd,
    renewalDate,
    enforceSeatCap,
    showProductLandingPage,
    primaryTenantAdminEmail: effectiveLicense.primaryTenantAdminEmail,
    updatedAt: new Date().toISOString(),
    updatedBy: currentUserEmail,
  };

  const estimatedMonthlySpend = calculateEstimatedMonthlySpend(draftLicensePreview);
  const seatUtilizationPct = Math.min(
    100,
    Math.round((tenant.seatsUsed / Math.max(1, seatsLicensed)) * 100)
  );
  const domainQuotaPct = Math.min(
    100,
    Math.round((tenant.domains.length / Math.max(1, maxDomains)) * 100)
  );

  const designatedTenantAdmins = useMemo(
    () => tenant.users.filter((u) => u.role === 'Tenant Admin' || u.role === 'Super Admin'),
    [tenant.users]
  );

  const assignableUsers = useMemo(
    () => tenant.users.filter((u) => isSuperAdmin || u.role !== 'Super Admin'),
    [tenant.users, isSuperAdmin]
  );

  const handlePlanChange = (nextPlan: SaasLicensePlan) => {
    setPlan(nextPlan);
    const preset = SAAS_PLAN_PRESETS[nextPlan];
    setPricePerSeatUsd(preset.pricePerSeatUsd);
    setMaxDomains((prev) => Math.max(tenant.domains.length, Math.max(prev, preset.defaultMaxDomains)));
    setStoragePoolTb((prev) => Math.max(Math.ceil(tenant.storageUsedTb), preset.defaultStoragePoolTb, prev));
  };

  const handleCopyLicenseKey = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(licenseKey);
    }
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 1800);
    onNotify('Copied SaaS license key to clipboard.');
  };

  const handleSaveLicense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      onNotify('Only Super Admins can modify tenant SaaS licensing entitlements.');
      return;
    }
    const clampedSeats = Math.max(1, Math.min(100000, Math.round(seatsLicensed || 100)));
    const clampedMaxDomains = Math.max(
      tenant.domains.length,
      Math.min(500, Math.round(maxDomains || 5))
    );
    const clampedStorage = Math.max(1, Math.min(10000, Number(storagePoolTb) || 10));
    onUpdateSaasLicense(tenant.id, {
      ...draftLicensePreview,
      seatsLicensed: clampedSeats,
      maxDomains: clampedMaxDomains,
      storagePoolTb: clampedStorage,
    });
  };

  const toggleDomainFeature = (featureKey: DomainFeatureKey) => {
    if (!canConfigureFeaturesAndAdmins) return;
    setDraftDomainFeatures((prev) =>
      prev.includes(featureKey)
        ? prev.filter((k) => k !== featureKey)
        : [...prev, featureKey]
    );
  };

  const toggleCategoryFeatures = (category: DomainFeatureCategory, enableAllInCat: boolean) => {
    if (!canConfigureFeaturesAndAdmins) return;
    const catKeys = DOMAIN_FEATURE_CATALOG.filter((f) => f.category === category).map(
      (f) => f.key
    );
    setDraftDomainFeatures((prev) => {
      if (enableAllInCat) {
        const merged = new Set([...prev, ...catKeys]);
        return Array.from(merged);
      }
      const removeSet = new Set(catKeys);
      return prev.filter((k) => !removeSet.has(k));
    });
  };

  const filteredCatalogFeatures = useMemo(() => {
    const q = featureSearchQuery.trim().toLowerCase();
    return DOMAIN_FEATURE_CATALOG.filter((f) => {
      if (activeFeatureCategory !== 'All' && f.category !== activeFeatureCategory) {
        return false;
      }
      if (!q) return true;
      return (
        f.label.toLowerCase().includes(q) ||
        f.moduleTag.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q)
      );
    });
  }, [activeFeatureCategory, featureSearchQuery]);

  const handleSaveDomainFeatures = () => {
    if (!activeDomain || !canConfigureFeaturesAndAdmins) return;
    onUpdateDomainFeatures(tenant.id, activeDomain.id, draftDomainFeatures);
  };

  const handleApplyFeaturesToAllDomains = () => {
    if (!canConfigureFeaturesAndAdmins) return;
    for (const dom of accessibleDomains) {
      onUpdateDomainFeatures(tenant.id, dom.id, draftDomainFeatures);
    }
    onNotify(
      `Applied ${draftDomainFeatures.length} solution feature entitlements across all ${accessibleDomains.length} accessible domain(s).`
    );
  };

  const handleSelectAdminCandidate = (userId: string) => {
    setSelectedAdminUserId(userId);
    const user = tenant.users.find((u) => u.id === userId);
    if (!user) return;
    const rbac = getEffectiveUserRbac(user, tenant.domains);
    const assignableSet = new Set(accessibleDomains.map((d) => d.domain.toLowerCase()));
    const filtered = rbac.allowedDomains.filter((d) => assignableSet.has(d.toLowerCase()));
    setAdminSelectedDomains(
      filtered.length > 0 ? filtered : accessibleDomains.map((d) => d.domain.toLowerCase())
    );
    setAdminScopeAllDomains(
      Boolean(
        rbac.allowAllTenantDomains ||
          (accessibleDomains.length > 0 && filtered.length >= accessibleDomains.length)
      )
    );
    setAdminDnsLevel(rbac.dnsAccessLevel === 'none' ? 'manage' : rbac.dnsAccessLevel);
  };

  const toggleAdminDomain = (fqdn: string) => {
    const clean = fqdn.toLowerCase();
    setAdminScopeAllDomains(false);
    setAdminSelectedDomains((prev) =>
      prev.includes(clean) ? prev.filter((d) => d !== clean) : [...prev, clean]
    );
  };

  const handleAssignTenantAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfigureFeaturesAndAdmins || !selectedAdminUserId) return;
    const domainsToAssign = adminScopeAllDomains
      ? accessibleDomains.map((d) => d.domain.toLowerCase())
      : adminSelectedDomains;
    if (domainsToAssign.length === 0) {
      onNotify('Select at least one domain to scope the Tenant Admin.');
      return;
    }
    onDefineTenantAdmin(tenant.id, {
      userId: selectedAdminUserId,
      assignedDomains: domainsToAssign,
      allowAllTenantDomains: adminScopeAllDomains && isSuperAdmin,
      dnsAccessLevel: adminDnsLevel,
      setAsPrimaryContact,
    });
  };

  const statusBadgeClasses: Record<SaasLicenseStatus, string> = {
    Active:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
    Trial:
      'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
    'Grace Period':
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    Suspended:
      'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300',
  };

  return (
    <div className="space-y-6">
      {/* Top SaaS Entitlement KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-950">
        <div className="p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>License Status &amp; Tier</span>
            <span
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${statusBadgeClasses[status]}`}
            >
              {status}
            </span>
          </div>
          <div className="text-base font-semibold text-slate-950 dark:text-white mt-1.5 truncate">
            {plan}
          </div>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span className="truncate">{licenseKey}</span>
            <button
              type="button"
              onClick={handleCopyLicenseKey}
              className="p-0.5 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer shrink-0"
              title="Copy License Key"
              aria-label="Copy License Key"
            >
              {copiedKey ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Licensed Seats</span>
            <span className="font-mono tabular-nums">{seatUtilizationPct}% used</span>
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-slate-950 dark:text-white mt-1.5">
            {tenant.seatsUsed.toLocaleString()}{' '}
            <span className="text-xs font-normal text-slate-500">
              / {seatsLicensed.toLocaleString()}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                seatUtilizationPct > 90 ? 'bg-amber-600' : 'bg-blue-700'
              }`}
              style={{ width: `${seatUtilizationPct}%` }}
            />
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Domain Entitlement</span>
            <span className="font-mono tabular-nums">{domainQuotaPct}%</span>
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-slate-950 dark:text-white mt-1.5">
            {tenant.domains.length}{' '}
            <span className="text-xs font-normal text-slate-500">/ {maxDomains} zones</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Storage Pool: {tenant.storageUsedTb.toFixed(1)} / {storagePoolTb} TB
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Est. Monthly Run-Rate</span>
            <span className="font-mono">{billingCycle}</span>
          </div>
          <div className="text-lg font-semibold font-mono tabular-nums text-slate-950 dark:text-white mt-1.5">
            ${estimatedMonthlySpend.toLocaleString()}
            <span className="text-xs font-normal text-slate-500">/mo</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            ${pricePerSeatUsd}/seat · Renews {renewalDate}
          </div>
        </div>
      </div>

      {/* SECTION 1: SAAS LICENSING ENGINE */}
      <form
        onSubmit={handleSaveLicense}
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                SaaS Licensing &amp; Subscription Engine
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure tenant tier, seat caps, domain quota, storage pool, and license enforcement.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {isSuperAdmin ? 'Super Admin Authority' : 'Read-only (Super Admin required)'}
          </span>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Plan Preset Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {PLAN_OPTIONS.map((p) => {
              const preset = SAAS_PLAN_PRESETS[p];
              const isSelected = plan === p;
              return (
                <button
                  key={p}
                  type="button"
                  disabled={!isSuperAdmin}
                  onClick={() => handlePlanChange(p)}
                  className={`text-left p-3.5 rounded-lg border transition-all ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/40 ring-1 ring-blue-600/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                  } ${isSuperAdmin ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-950 dark:text-white">{p}</span>
                    <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                      ${preset.pricePerSeatUsd}/seat
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                    {preset.summary}
                  </p>
                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-2">
                    Up to {preset.defaultMaxDomains} domains · {preset.defaultFeatures.length}{' '}
                    included modules
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                License Status
              </label>
              <select
                disabled={!isSuperAdmin}
                value={status}
                onChange={(e) => setStatus(e.target.value as SaasLicenseStatus)}
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {LICENSE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Billing Cycle
              </label>
              <select
                disabled={!isSuperAdmin}
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as SaasBillingCycle)}
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                <option value="Annual">Annual (10% discount)</option>
                <option value="Monthly">Monthly</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Licensed Mailbox Seats
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                disabled={!isSuperAdmin}
                value={seatsLicensed}
                onChange={(e) => setSeatsLicensed(Number(e.target.value))}
                className="w-full px-2.5 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Max Authorized Domains
              </label>
              <input
                type="number"
                min={tenant.domains.length}
                max={500}
                disabled={!isSuperAdmin}
                value={maxDomains}
                onChange={(e) => setMaxDomains(Number(e.target.value))}
                className="w-full px-2.5 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Storage Pool Quota (TB)
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                step={0.5}
                disabled={!isSuperAdmin}
                value={storagePoolTb}
                onChange={(e) => setStoragePoolTb(Number(e.target.value))}
                className="w-full px-2.5 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Rate / Seat (USD)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                step={0.5}
                disabled={!isSuperAdmin}
                value={pricePerSeatUsd}
                onChange={(e) => setPricePerSeatUsd(Number(e.target.value))}
                className="w-full px-2.5 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Renewal Date
              </label>
              <input
                type="date"
                disabled={!isSuperAdmin}
                value={renewalDate}
                onChange={(e) => setRenewalDate(e.target.value)}
                className="w-full px-2.5 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                License Key
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={licenseKey}
                  className="flex-1 min-w-0 px-2.5 py-2 font-mono text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300"
                />
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setLicenseKey(generateSaasLicenseKey(tenant.slug, plan))}
                    className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                    title="Rotate / Generate New License Key"
                    aria-label="Generate new license key"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin}
                  checked={enforceSeatCap}
                  onChange={(e) => setEnforceSeatCap(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700"
                />
                <span>Enforce licensed seat cap during mailbox provisioning</span>
              </label>

              <label
                className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer"
                title="When enabled, users see the interactive sales & marketing Product Landing Page with SaaS pricing calculator and embedded login. Switch off for existing customer tenants to bypass the marketing deck and open the direct mailbox login."
              >
                <input
                  type="checkbox"
                  disabled={!isSuperAdmin}
                  checked={showProductLandingPage}
                  onChange={(e) => {
                    const nextVal = e.target.checked;
                    setShowProductLandingPage(nextVal);
                    if (isSuperAdmin) {
                      onUpdateSaasLicense(tenant.id, {
                        ...draftLicensePreview,
                        showProductLandingPage: nextVal,
                      });
                    }
                  }}
                  className="rounded border-slate-300 dark:border-slate-700 text-blue-700"
                />
                <span>
                  Show Product Landing &amp; Sales Deck before Login{' '}
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    (switch off for existing customers)
                  </span>
                </span>
              </label>
            </div>

            {isSuperAdmin && (
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Save License Configuration
              </button>
            )}
          </div>
        </div>
      </form>

      {/* SECTION 2: DOMAIN-WISE FEATURE SELECTION (ALL 26 SOLUTION FEATURES & OPTIONS) */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Domain-Wise Solution Feature &amp; Option Entitlements ({DOMAIN_FEATURE_CATALOG.length} Modules)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enable or restrict every platform feature, AI capability, workspace module, security control, and protocol independently per domain in{' '}
                {tenant.name}.
              </p>
            </div>
          </div>

          {activeDomain && canConfigureFeaturesAndAdmins && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  setDraftDomainFeatures([...SAAS_PLAN_PRESETS[plan].defaultFeatures])
                }
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Apply {plan} Defaults ({SAAS_PLAN_PRESETS[plan].defaultFeatures.length})
              </button>
              <button
                type="button"
                onClick={() =>
                  setDraftDomainFeatures(DOMAIN_FEATURE_CATALOG.map((f) => f.key))
                }
                className="px-2.5 py-1 rounded border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-200 font-medium cursor-pointer"
              >
                Enable All ({DOMAIN_FEATURE_CATALOG.length})
              </button>
              <button
                type="button"
                onClick={() => setDraftDomainFeatures([...CORE_DOMAIN_FEATURES])}
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Core Suite Only ({CORE_DOMAIN_FEATURES.length})
              </button>
              <button
                type="button"
                onClick={() => setDraftDomainFeatures([])}
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 cursor-pointer"
              >
                Clear All
              </button>
            </div>
          )}
        </div>

        {accessibleDomains.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No accessible domains in your current RBAC scope.
          </div>
        ) : (
          <div className="p-5 space-y-5">
            {/* Domain Picker Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {accessibleDomains.map((dom) => {
                const isSelected = activeDomain?.id === dom.id;
                const enabledCount = getEffectiveDomainFeatures(
                  dom,
                  effectiveLicense.plan
                ).length;
                return (
                  <button
                    key={dom.id}
                    type="button"
                    onClick={() => setSelectedDomainId(dom.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/80 text-blue-900 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span className="font-mono">{dom.domain}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                      {enabledCount}/{DOMAIN_FEATURE_CATALOG.length}
                    </span>
                    {dom.assignedTenantAdminEmail && (
                      <span
                        title={`Domain Tenant Admin: ${dom.assignedTenantAdminEmail}`}
                        className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/70 text-[10px] text-indigo-700 dark:text-indigo-300"
                      >
                        <Crown className="w-2.5 h-2.5" />
                        {dom.assignedTenantAdminEmail.split('@')[0]}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {activeDomain && (
              <>
                {/* Category Filter Tabs + Search Filter Bar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveFeatureCategory('All')}
                      className={`px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                        activeFeatureCategory === 'All'
                          ? 'border-blue-600 bg-blue-700 text-white dark:border-blue-500'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      All Solution Features ({draftDomainFeatures.length}/{DOMAIN_FEATURE_CATALOG.length})
                    </button>
                    {DOMAIN_FEATURE_CATEGORIES.map((cat) => {
                      const catItems = DOMAIN_FEATURE_CATALOG.filter((f) => f.category === cat);
                      const catEnabledCount = catItems.filter((f) =>
                        draftDomainFeatures.includes(f.key)
                      ).length;
                      const isActiveCat = activeFeatureCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setActiveFeatureCategory(cat)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                            isActiveCat
                              ? 'border-blue-600 bg-blue-700 text-white dark:border-blue-500'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span>{cat}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                              isActiveCat
                                ? 'bg-blue-800 text-blue-100'
                                : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {catEnabledCount}/{catItems.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative min-w-[230px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={featureSearchQuery}
                      onChange={(e) => setFeatureSearchQuery(e.target.value)}
                      placeholder="Filter 26 features & options..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                    />
                  </div>
                </div>

                {/* Category Subheader Bulk Action Bar when a specific category is selected */}
                {activeFeatureCategory !== 'All' && canConfigureFeaturesAndAdmins && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                      <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      Category: <strong>{activeFeatureCategory}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleCategoryFeatures(activeFeatureCategory, true)}
                        className="px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Enable All in {activeFeatureCategory}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCategoryFeatures(activeFeatureCategory, false)}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium cursor-pointer"
                      >
                        Disable Category
                      </button>
                    </div>
                  </div>
                )}

                {/* Feature Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {filteredCatalogFeatures.map((feature) => {
                    const enabled = draftDomainFeatures.includes(feature.key);
                    return (
                      <label
                        key={feature.key}
                        className={`flex items-start gap-2.5 p-3 rounded-lg border transition-colors ${
                          enabled
                            ? 'border-blue-600/60 bg-blue-50/40 dark:border-blue-500/60 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50'
                        } ${
                          canConfigureFeaturesAndAdmins
                            ? 'cursor-pointer hover:border-blue-400'
                            : 'cursor-not-allowed opacity-80'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!canConfigureFeaturesAndAdmins}
                          checked={enabled}
                          onChange={() => toggleDomainFeature(feature.key)}
                          className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-blue-700 focus:ring-blue-600"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                              {feature.label}
                            </span>
                            <span className="shrink-0 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                              {feature.moduleTag}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            <span>{feature.category}</span>
                            <span>·</span>
                            <span>{feature.recommendedPlan}</span>
                            {feature.isCore && (
                              <>
                                <span>·</span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                  Core
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                            {feature.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    Domain: <strong className="text-slate-800 dark:text-slate-200">{activeDomain.domain}</strong> ·{' '}
                    {draftDomainFeatures.length} of {DOMAIN_FEATURE_CATALOG.length} solution features &amp; options enabled
                  </span>
                  {canConfigureFeaturesAndAdmins && (
                    <div className="flex flex-wrap items-center gap-2">
                      {accessibleDomains.length > 1 && (
                        <button
                          type="button"
                          onClick={handleApplyFeaturesToAllDomains}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 text-xs font-semibold cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          Sync Entitlements to All {accessibleDomains.length} Domains
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveDomainFeatures}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Save Features for {activeDomain.domain}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Cross-Domain Summary Table */}
            {accessibleDomains.length > 0 && (
              <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2 px-3 font-medium">Domain Zone</th>
                      <th className="py-2 px-3 font-medium">Assigned Tenant Admin</th>
                      <th className="py-2 px-3 font-medium">Entitlement Coverage</th>
                      <th className="py-2 px-3 font-medium">Enabled Solution Modules &amp; Options</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {accessibleDomains.map((dom) => {
                      const feats = getEffectiveDomainFeatures(dom, effectiveLicense.plan);
                      return (
                        <tr key={dom.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40">
                          <td className="py-2 px-3 font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {dom.domain}
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {dom.assignedTenantAdminEmail ??
                              effectiveLicense.primaryTenantAdminEmail ??
                              'Unassigned'}
                          </td>
                          <td className="py-2 px-3 font-mono whitespace-nowrap">
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold">
                              {feats.length} / {DOMAIN_FEATURE_CATALOG.length} enabled
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                            {feats.length === DOMAIN_FEATURE_CATALOG.length
                              ? `All ${DOMAIN_FEATURE_CATALOG.length} Solution Features & Options Enabled`
                              : feats
                                  .map(
                                    (k) =>
                                      DOMAIN_FEATURE_CATALOG.find((f) => f.key === k)?.moduleTag ??
                                      k
                                  )
                                  .join(' · ')}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 3: DEFINE TENANT ADMIN */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Define Tenant Admin &amp; Domain Delegation
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Designate the primary Tenant Admin and delegate domain-isolated Tenant Administrators.
              </p>
            </div>
          </div>
          {effectiveLicense.primaryTenantAdminEmail && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 text-[11px] font-mono text-amber-900 dark:text-amber-200">
              <Building2 className="w-3 h-3 shrink-0" />
              Primary Owner: {effectiveLicense.primaryTenantAdminEmail}
            </span>
          )}
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          {/* Left: Current Designated Tenant Admins */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                Active Tenant Administrators ({designatedTenantAdmins.length})
              </h3>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-md border border-slate-200 dark:border-slate-800">
              {designatedTenantAdmins.map((admin) => {
                const rbac = getEffectiveUserRbac(admin, tenant.domains);
                const isPrimary =
                  effectiveLicense.primaryTenantAdminEmail?.toLowerCase() ===
                  admin.email.toLowerCase();
                return (
                  <div
                    key={admin.id}
                    className="p-3 flex items-start justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-900/40"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Avatar name={admin.name} src={admin.avatar} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {admin.name}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[10px] font-semibold text-blue-800 dark:text-blue-300">
                            {admin.role}
                          </span>
                          {isPrimary && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                              Primary Contact
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {admin.email}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-1.5">
                          {rbac.allowAllTenantDomains ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/40 text-[10px] font-mono text-blue-800 dark:text-blue-300">
                              <Globe className="w-2.5 h-2.5" />
                              All Domains
                            </span>
                          ) : (
                            rbac.allowedDomains.map((d) => (
                              <span
                                key={d}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 text-[10px] font-mono text-emerald-800 dark:text-emerald-300"
                              >
                                <Lock className="w-2.5 h-2.5" />
                                {d}
                              </span>
                            ))
                          )}
                          <span className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-600 dark:text-slate-400">
                            {getDnsAccessLabel(rbac.dnsAccessLevel)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isSuperAdmin && onSuperAdminSwitchMailbox && (
                        <button
                          type="button"
                          onClick={() => onSuperAdminSwitchMailbox(admin, tenant)}
                          title={`Super Admin 1-Click Switchover: Login directly to ${admin.name}'s mailbox (${admin.email})`}
                          aria-label={`One-click login to ${admin.name} mailbox`}
                          className="p-1.5 rounded text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/60 cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenUserMailboxConsole(admin)}
                        title="Open Mailbox Settings & DLP Console"
                        aria-label={`Edit mailbox for ${admin.name}`}
                        className="p-1.5 rounded text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenUserRbacConsole(admin)}
                        title="Open Governance RBAC & Domain Scope Console"
                        aria-label={`Edit RBAC for ${admin.name}`}
                        className="p-1.5 rounded text-indigo-700 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </button>
                      {canConfigureFeaturesAndAdmins && admin.role === 'Tenant Admin' && (
                        <button
                          type="button"
                          onClick={() => onRevokeTenantAdmin(tenant.id, admin.id)}
                          title="Demote Tenant Admin back to standard Member"
                          aria-label={`Revoke Tenant Admin role from ${admin.name}`}
                          className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Assign / Define Tenant Admin Form */}
          <form
            onSubmit={handleAssignTenantAdmin}
            className="lg:col-span-6 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3.5"
          >
            <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              Assign / Define Tenant Admin
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Select Directory Mailbox
              </label>
              <select
                disabled={!canConfigureFeaturesAndAdmins}
                value={selectedAdminUserId}
                onChange={(e) => handleSelectAdminCandidate(e.target.value)}
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {assignableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email}) — {u.role}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                DNS Zone Access Authority
              </label>
              <select
                disabled={!canConfigureFeaturesAndAdmins}
                value={adminDnsLevel}
                onChange={(e) => setAdminDnsLevel(e.target.value as DnsAccessLevel)}
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
              >
                {DNS_ACCESS_LEVEL_OPTIONS.filter((opt) => opt.value !== 'none').map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Authorized Domain Scope
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canConfigureFeaturesAndAdmins}
                    checked={adminScopeAllDomains}
                    onChange={(e) => {
                      setAdminScopeAllDomains(e.target.checked);
                      if (e.target.checked) {
                        setAdminSelectedDomains(
                          accessibleDomains.map((d) => d.domain.toLowerCase())
                        );
                      }
                    }}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  All tenant domains
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {accessibleDomains.map((dom) => {
                  const clean = dom.domain.toLowerCase();
                  const checked = adminScopeAllDomains || adminSelectedDomains.includes(clean);
                  return (
                    <label
                      key={dom.id}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded border cursor-pointer ${
                        checked
                          ? 'border-blue-500/70 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!canConfigureFeaturesAndAdmins}
                        checked={checked}
                        onChange={() => toggleAdminDomain(clean)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      <span className="font-mono text-[11px] truncate">{dom.domain}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canConfigureFeaturesAndAdmins}
                checked={setAsPrimaryContact}
                onChange={(e) => setSetAsPrimaryContact(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-700"
              />
              <span>Set as Primary Tenant Admin contact for SaaS license &amp; domains</span>
            </label>

            {canConfigureFeaturesAndAdmins && (
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                Define &amp; Save Tenant Admin
              </button>
            )}
          </form>
        </div>
      </div>

      {/* SECTION 4: DOMAIN-BASED MAILBOX WHITE-LABELING STUDIO (CUSTOMER LOGO & BRAND NAME PER DOMAIN) */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Domain-Based Mailbox White-Labeling (Customer Logo &amp; Brand Name)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              White-label the mailbox workspace and login screen based on each customer’s mailbox domain (@domain) with their suggested logo and brand name.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Select Domain:</span>
            <select
              value={selectedWhiteLabelDomain?.id ?? ''}
              onChange={(e) => setWhiteLabelDomainId(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100"
            >
              {accessibleDomains.map((dom) => (
                <option key={dom.id} value={dom.id}>
                  @{dom.domain} ({dom.mailboxesCount} mailboxes)
                </option>
              ))}
            </select>
          </div>
        </div>

        <form onSubmit={handleSaveDomainWhiteLabel} className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          {/* Left 7 cols: Customer White-Label Form */}
          <div className="lg:col-span-7 space-y-4">
            <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 cursor-pointer">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  Enable Domain White-Labeling for @{selectedWhiteLabelDomain?.domain}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  When enabled, all users with @{selectedWhiteLabelDomain?.domain} email addresses see this customer logo and brand name in the mailbox header and login screen.
                </div>
              </div>
              <input
                type="checkbox"
                checked={domainWhiteLabelDraft.enabled}
                onChange={(e) =>
                  setDomainWhiteLabelDraft((prev) => ({ ...prev, enabled: e.target.checked }))
                }
                className="rounded border-slate-300 dark:border-slate-700"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Customer-Suggested Mailbox Brand Name
                </label>
                <input
                  type="text"
                  required
                  value={domainWhiteLabelDraft.brandName}
                  onChange={(e) =>
                    setDomainWhiteLabelDraft((prev) => ({ ...prev, brandName: e.target.value }))
                  }
                  placeholder="e.g. Acme Global Mail"
                  className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Customer Legal / Organization Name
                </label>
                <input
                  type="text"
                  required
                  value={domainWhiteLabelDraft.companyName}
                  onChange={(e) =>
                    setDomainWhiteLabelDraft((prev) => ({ ...prev, companyName: e.target.value }))
                  }
                  placeholder="e.g. Acme Global Corporation"
                  className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Workspace Subtitle / Tagline
                </label>
                <input
                  type="text"
                  value={domainWhiteLabelDraft.tagline}
                  onChange={(e) =>
                    setDomainWhiteLabelDraft((prev) => ({ ...prev, tagline: e.target.value }))
                  }
                  placeholder="e.g. Enterprise Sovereign Messaging"
                  className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Customer IT Helpdesk / Support Email
                </label>
                <input
                  type="email"
                  value={domainWhiteLabelDraft.supportEmail ?? ''}
                  onChange={(e) =>
                    setDomainWhiteLabelDraft((prev) => ({
                      ...prev,
                      supportEmail: e.target.value,
                    }))
                  }
                  placeholder={`it-support@${selectedWhiteLabelDomain?.domain ?? 'domain.com'}`}
                  className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Customer Logo (Upload Image File, Paste Logo URL, or Select Crest Preset)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={domainWhiteLabelDraft.logoUrl}
                  onChange={(e) =>
                    setDomainWhiteLabelDraft((prev) => ({ ...prev, logoUrl: e.target.value }))
                  }
                  placeholder="https://... or data:image/svg+xml..."
                  className="flex-1 min-w-0 px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Logo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleDomainWhiteLabelLogoFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {BRAND_LOGO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setDomainWhiteLabelDraft((prev) => ({ ...prev, logoUrl: preset.logoUrl }))
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:border-blue-500 cursor-pointer"
                  >
                    <img src={preset.logoUrl} alt="" className="w-4 h-4 rounded-xs" />
                    <span>{preset.label.split(' (')[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Customer Suggestion / White-Label Governance Note
              </label>
              <input
                type="text"
                value={domainWhiteLabelDraft.customerSuggestionNote ?? ''}
                onChange={(e) =>
                  setDomainWhiteLabelDraft((prev) => ({
                    ...prev,
                    customerSuggestionNote: e.target.value,
                  }))
                }
                placeholder="Record customer branding request or approval ticket..."
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save White-Label Branding for @{selectedWhiteLabelDomain?.domain}
            </button>
          </div>

          {/* Right 5 cols: Live Preview of White-Labeled Mailbox Header & Login Card */}
          <div className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                Live Mailbox Header Preview for @{selectedWhiteLabelDomain?.domain}
              </div>

              {/* Simulated White-Labeled Mailbox Top Bar */}
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {domainWhiteLabelDraft.logoUrl ? (
                    <img
                      src={domainWhiteLabelDraft.logoUrl}
                      alt={domainWhiteLabelDraft.brandName}
                      className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center font-bold">
                      {domainWhiteLabelDraft.brandName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-950 dark:text-white truncate">
                      {domainWhiteLabelDraft.brandName || 'Customer Mail'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {domainWhiteLabelDraft.companyName} · @{selectedWhiteLabelDomain?.domain}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                  {domainWhiteLabelDraft.enabled ? 'White-Labeled' : 'Default Brand'}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-950/60 space-y-1.5 text-[11px]">
                <div className="font-semibold text-slate-900 dark:text-white">
                  All Domain White-Label Profiles in {tenant.name}
                </div>
                {accessibleDomains.map((dom) => {
                  const wl = getEffectiveDomainWhiteLabel(dom, tenant.name);
                  return (
                    <div
                      key={dom.id}
                      className="flex items-center justify-between gap-2 py-1 border-t border-slate-100 dark:border-slate-800/80"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={wl.logoUrl}
                          alt={wl.brandName}
                          className="w-5 h-5 rounded object-cover shrink-0"
                        />
                        <span className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                          @{dom.domain}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          → {wl.brandName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setWhiteLabelDomainId(dom.id)}
                        className="text-blue-700 dark:text-blue-400 font-medium hover:underline shrink-0 cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Customers can also suggest or update their domain white-label logo &amp; brand name directly from the Login card or Workspace Header.
            </div>
          </div>
        </form>
      </div>

      {/* SECTION 5: LANDING PAGE FOOTER & COMPANY PROFILE EDITOR (SAAS ADMIN ONLY) */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                Product Landing Page Footer &amp; Company Details (SaaS Admin Editable with Logo)
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize the company logo, company name, headquarters address, contact details, and compliance footer shown on the Product Landing Page.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveCompanyFooterConfig} className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                SaaS Company Legal Name
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.companyName}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, companyName: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Product Brand Name
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.productName}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, productName: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Product Tagline
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.tagline}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, tagline: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* SaaS Company Logo Upload & URL */}
          <div className="space-y-2">
            <label className="block font-medium text-slate-700 dark:text-slate-300">
              Company Logo (Displayed in Landing Page Header &amp; Footer)
            </label>
            <div className="flex items-center gap-3">
              {companyForm.logoUrl && (
                <img
                  src={companyForm.logoUrl}
                  alt={companyForm.companyName}
                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              )}
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.logoUrl}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, logoUrl: e.target.value }))
                }
                placeholder="https://... or data:image/svg+xml..."
                className="flex-1 min-w-0 px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
              {isSuperAdmin && (
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Company Logo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCompanyLogoFileUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {BRAND_LOGO_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!isSuperAdmin}
                  onClick={() =>
                    setCompanyForm((prev) => ({ ...prev, logoUrl: preset.logoUrl }))
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:border-blue-500 cursor-pointer"
                >
                  <img src={preset.logoUrl} alt="" className="w-4 h-4 rounded-xs" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Company Executive Overview (Footer Description)
            </label>
            <textarea
              rows={2}
              disabled={!isSuperAdmin}
              value={companyForm.description}
              onChange={(e) =>
                setCompanyForm((prev) => ({ ...prev, description: e.target.value }))
              }
              className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Corporate Headquarters Address
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.headquartersAddress}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, headquartersAddress: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Global Sovereign Regions / Offices
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.regionalOffices}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, regionalOffices: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Enterprise Sales Email
              </label>
              <input
                type="email"
                disabled={!isSuperAdmin}
                value={companyForm.salesEmail}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, salesEmail: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                24/7 Support Email
              </label>
              <input
                type="email"
                disabled={!isSuperAdmin}
                value={companyForm.supportEmail}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, supportEmail: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Company Phone
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.phone}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, phone: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Corporate Website URL
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.websiteUrl}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, websiteUrl: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Compliance &amp; Registration Attestations
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.registrationText}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, registrationText: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Footer Copyright Text
              </label>
              <input
                type="text"
                disabled={!isSuperAdmin}
                value={companyForm.copyrightText}
                onChange={(e) =>
                  setCompanyForm((prev) => ({ ...prev, copyrightText: e.target.value }))
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {isSuperAdmin && (
            <div className="flex items-center justify-between gap-3 pt-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Changes immediately update the Product Landing Page header &amp; footer.
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Save Landing Page Company Footer &amp; Logo
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Section 6: Multi-Model AI Engine API Gateway (Gemini, Claude, ChatGPT, Llama LLM, Custom OpenAI) */}
      <AiEnginesGatewayPanel
        gatewayState={aiGatewayState}
        onGatewayStateChange={setAiGatewayState}
        onNotify={onNotify}
      />
    </div>
  );
}
