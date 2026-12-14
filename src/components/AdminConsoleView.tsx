import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Building2,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  MailCheck,
  MinusCircle,
  Paperclip,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Scale,
  Search,
  Send,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import {
  AccentColorId,
  AuthProvider,
  CalendarEvent,
  CustomDomain,
  DlpEnforcementMode,
  DnsAccessLevel,
  DocumentClassificationLevel,
  DomainFeatureKey,
  DomainWhiteLabelConfig,
  JournalingConfig,
  LandingPageCompanyConfig,
  MailboxDlpPolicy,
  MailboxProtocolOption,
  MailboxStorageTier,
  MailboxUserRole,
  ManagedUser,
  MessageTraceEntry,
  QuotaAlertingConfig,
  QuotaThresholdLevel,
  RbacModulePermission,
  ResourceMailbox,
  RetentionAction,
  RetentionPolicy,
  RetentionScope,
  RetentionTargetFolder,
  SaasLicenseConfig,
  Tenant,
  TenantThemeConfig,
  ThemeMode,
  UserGender,
  UserRbacPolicy,
} from '../types';
import { Avatar } from './Avatar';
import {
  USER_GENDER_OPTIONS,
  buildMailboxAvatar,
  inferGenderFromName,
} from '../utils/userAvatar';
import { AuthProvidersSection, NewAuthProviderInput } from './AuthProvidersSection';
import { MailboxAnalyticsSection } from './MailboxAnalyticsSection';
import { SaasEngineSection } from './SaasEngineSection';
import { AdminThemesSection } from './AdminThemesSection';
import { buildMessageTracePipeline, formatRetentionDays } from '../utils/tracePipeline';
import {
  DEFAULT_MAILBOX_DLP_POLICY,
  DLP_ENFORCEMENT_MODES,
  DOCUMENT_CLASSIFICATION_LEVELS,
  MAX_ATTACHMENT_PRESET_MB,
  getClassificationBadgeClasses,
  getEffectiveMailboxDlpPolicy,
} from '../utils/mailboxDlp';
import {
  DNS_ACCESS_LEVEL_OPTIONS,
  RBAC_PERMISSION_CATALOG,
  canActorAccessDomain,
  canActorEditTargetRbac,
  extractDomainFromEmail,
  getAccessibleDomainsForActor,
  getDefaultDnsAccessForRole,
  getDefaultPermissionsForRole,
  getDnsAccessLabel,
  getEffectiveUserRbac,
} from '../utils/userRbac';

interface AdminConsoleViewProps {
  tenants: Tenant[];
  activeTenantId: string;
  currentUserRole?: MailboxUserRole;
  currentUserEmail?: string;
  currentUserTenantId?: string;
  calendarEvents: CalendarEvent[];
  onSelectTenant: (tenantId: string) => void;
  onAddDomain: (tenantId: string, domainFqdn: string) => void;
  onVerifyDomainDns: (tenantId: string, domainId: string) => void;
  onProvisionUser: (
    tenantId: string,
    user: Omit<ManagedUser, 'id' | 'lastLogin' | 'quotaUsedGb'>
  ) => void;
  onUpdateUser: (tenantId: string, user: ManagedUser) => void;
  onUpdateUserStatus: (
    tenantId: string,
    userId: string,
    status: ManagedUser['status']
  ) => void;
  onUpdateUserDlpPolicy: (
    tenantId: string,
    userId: string,
    dlpPolicy: MailboxDlpPolicy
  ) => void;
  onUpdateUserRbac: (
    tenantId: string,
    userId: string,
    role: MailboxUserRole,
    rbacPolicy: UserRbacPolicy,
    nextStatus?: ManagedUser['status']
  ) => void;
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
  onResetUserDefaultPassword: (tenantId: string, userEmail?: string) => void;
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
  onUpdateJournaling: (tenantId: string, config: Partial<JournalingConfig>) => void;
  onSendTestJournal: (tenantId: string) => void;
  onAddRetentionPolicy: (
    tenantId: string,
    policy: Omit<
      RetentionPolicy,
      'id' | 'tenantId' | 'lastRunAt' | 'messagesEvaluated' | 'messagesPurgedCount' | 'createdAt'
    >
  ) => void;
  onUpdateRetentionPolicy: (tenantId: string, policy: RetentionPolicy) => void;
  onToggleRetentionPolicy: (tenantId: string, policyId: string) => void;
  onDeleteRetentionPolicy: (tenantId: string, policyId: string) => void;
  onRunRetentionSweep: (tenantId: string) => void;
  onAddAuthProvider: (tenantId: string, provider: NewAuthProviderInput) => void;
  onUpdateAuthProvider: (tenantId: string, provider: AuthProvider) => void;
  onToggleAuthProvider: (tenantId: string, providerId: string) => void;
  onSetDefaultAuthProvider: (tenantId: string, providerId: string) => void;
  onDeleteAuthProvider: (tenantId: string, providerId: string) => void;
  onTestAuthProvider: (tenantId: string, providerId: string) => void;
  onUpdateQuotaAlerting: (tenantId: string, config: QuotaAlertingConfig) => void;
  onRunQuotaAlertSweep: (tenantId: string) => void;
  onSendTestQuotaAlert: (tenantId: string, thresholdPct: QuotaThresholdLevel) => void;
  themeMode: ThemeMode;
  activeLightTheme: AccentColorId;
  activeDarkTheme: AccentColorId;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onApplyColorTheme: (target: 'light' | 'dark' | 'both', themeId: AccentColorId) => void;
  onSaveTenantThemeConfig: (tenantId: string, config: TenantThemeConfig) => void;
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

type AdminTab =
  | 'overview'
  | 'saas'
  | 'themes'
  | 'analytics'
  | 'domains'
  | 'users'
  | 'resources'
  | 'authProviders'
  | 'trace'
  | 'journaling'
  | 'retention'
  | 'security';

export function AdminConsoleView({
  tenants,
  activeTenantId,
  currentUserRole = 'Super Admin',
  currentUserEmail,
  currentUserTenantId,
  calendarEvents,
  onSelectTenant,
  onAddDomain,
  onVerifyDomainDns,
  onProvisionUser,
  onUpdateUser,
  onUpdateUserStatus,
  onUpdateUserDlpPolicy,
  onUpdateUserRbac,
  onUpdateSaasLicense,
  onUpdateDomainFeatures,
  onDefineTenantAdmin,
  onRevokeTenantAdmin,
  onResetUserDefaultPassword,
  onAddResource,
  onUpdateResource,
  onDeleteResource,
  onOpenCalendar,
  onReleaseQuarantine,
  onPurgeQuarantine,
  onTogglePolicy,
  onUpdateJournaling,
  onSendTestJournal,
  onAddRetentionPolicy,
  onUpdateRetentionPolicy,
  onToggleRetentionPolicy,
  onDeleteRetentionPolicy,
  onRunRetentionSweep,
  onAddAuthProvider,
  onUpdateAuthProvider,
  onToggleAuthProvider,
  onSetDefaultAuthProvider,
  onDeleteAuthProvider,
  onTestAuthProvider,
  onUpdateQuotaAlerting,
  onRunQuotaAlertSweep,
  onSendTestQuotaAlert,
  themeMode,
  activeLightTheme,
  activeDarkTheme,
  onChangeThemeMode,
  onApplyColorTheme,
  onSaveTenantThemeConfig,
  isSuperAdminSession = false,
  onSuperAdminSwitchMailbox,
  landingCompanyConfig,
  onUpdateLandingCompanyConfig,
  onUpdateDomainWhiteLabel,
  onNotify,
}: AdminConsoleViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [verifyingDomainId, setVerifyingDomainId] = useState<string | null>(null);
  const [traceSearch, setTraceSearch] = useState('');
  const [traceStatusFilter, setTraceStatusFilter] = useState<string>('all');
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const [selectedHopIndex, setSelectedHopIndex] = useState<number>(0);
  const [userSearch, setUserSearch] = useState('');
  const [resourceSearch, setResourceSearch] = useState('');
  const [resourceTypeFilter, setResourceTypeFilter] = useState<'all' | 'Room' | 'Equipment'>('all');

  // Modals
  const [showAddDomainModal, setShowAddDomainModal] = useState(false);
  const [newDomainFqdn, setNewDomainFqdn] = useState('');
  const [showProvisionModal, setShowProvisionModal] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserTitle, setNewUserTitle] = useState('');
  const [newUserLocalPart, setNewUserLocalPart] = useState('');
  const [newUserDomain, setNewUserDomain] = useState('');
  const [newUserGender, setNewUserGender] = useState<UserGender>('Female');
  const [newUserGenderTouched, setNewUserGenderTouched] = useState(false);
  const [newUserAliases, setNewUserAliases] = useState('');
  const [newUserRole, setNewUserRole] = useState<ManagedUser['role']>('Member');
  const [newUserDept, setNewUserDept] = useState('Engineering');
  const [newUserLocation, setNewUserLocation] = useState('San Francisco HQ');
  const [newUserManager, setNewUserManager] = useState('');
  const [newUserRecoveryEmail, setNewUserRecoveryEmail] = useState('');
  const [newUserMfa, setNewUserMfa] = useState<ManagedUser['mfaMethod']>('Passkey / FIDO2');
  const [newUserStatus, setNewUserStatus] = useState<'Active' | 'Legal Hold'>('Active');
  const [newUserQuota, setNewUserQuota] = useState(50);
  const [newUserStorageTier, setNewUserStorageTier] = useState<
    NonNullable<ManagedUser['storageTier']>
  >('Standard SSD');
  const [newUserRetentionLabel, setNewUserRetentionLabel] = useState('Tenant Default');
  const [newUserProtocols, setNewUserProtocols] = useState<
    NonNullable<ManagedUser['protocols']>
  >(['Webmail', 'IMAP', 'ActiveSync', 'SMTP Auth']);
  const [newUserMaxAttachmentMb, setNewUserMaxAttachmentMb] = useState<number>(
    DEFAULT_MAILBOX_DLP_POLICY.maxAttachmentSizeMb
  );
  const [newUserDefaultClassification, setNewUserDefaultClassification] =
    useState<DocumentClassificationLevel>(DEFAULT_MAILBOX_DLP_POLICY.defaultClassification);
  const [newUserAllowedClassifications, setNewUserAllowedClassifications] =
    useState<DocumentClassificationLevel[]>([
      ...DEFAULT_MAILBOX_DLP_POLICY.allowedClassifications,
    ]);
  const [newUserRequireClassification, setNewUserRequireClassification] = useState<boolean>(
    DEFAULT_MAILBOX_DLP_POLICY.requireClassificationLabel
  );
  const [newUserExternalShareAction, setNewUserExternalShareAction] =
    useState<DlpEnforcementMode>(DEFAULT_MAILBOX_DLP_POLICY.externalShareAction);
  const [newUserBlockSensitiveKeywords, setNewUserBlockSensitiveKeywords] = useState<boolean>(
    DEFAULT_MAILBOX_DLP_POLICY.blockSensitiveKeywords
  );
  const [newUserSendInvite, setNewUserSendInvite] = useState(true);
  const [newUserForceReset, setNewUserForceReset] = useState(true);

  // Edit Existing Mailbox (Full Features + DLP) Modal State
  const [editingMailboxUser, setEditingMailboxUser] = useState<ManagedUser | null>(null);
  const [editMbName, setEditMbName] = useState('');
  const [editMbGender, setEditMbGender] = useState<UserGender>('Female');
  const [editMbTitle, setEditMbTitle] = useState('');
  const [editMbAliases, setEditMbAliases] = useState('');
  const [editMbDept, setEditMbDept] = useState('');
  const [editMbLocation, setEditMbLocation] = useState('');
  const [editMbManager, setEditMbManager] = useState('');
  const [editMbRecoveryEmail, setEditMbRecoveryEmail] = useState('');
  const [editMbMfa, setEditMbMfa] = useState<ManagedUser['mfaMethod']>('Passkey / FIDO2');
  const [editMbStatus, setEditMbStatus] = useState<ManagedUser['status']>('Active');
  const [editMbQuota, setEditMbQuota] = useState<number>(50);
  const [editMbStorageTier, setEditMbStorageTier] = useState<MailboxStorageTier>('Standard SSD');
  const [editMbRetentionLabel, setEditMbRetentionLabel] = useState('Tenant Default');
  const [editMbProtocols, setEditMbProtocols] = useState<MailboxProtocolOption[]>([
    'Webmail',
    'IMAP',
    'ActiveSync',
    'SMTP Auth',
  ]);
  const [editMaxAttachmentMb, setEditMaxAttachmentMb] = useState<number>(25);
  const [editDefaultClassification, setEditDefaultClassification] =
    useState<DocumentClassificationLevel>('Internal');
  const [editAllowedClassifications, setEditAllowedClassifications] = useState<
    DocumentClassificationLevel[]
  >(['Public', 'Internal', 'Confidential', 'Restricted']);
  const [editRequireClassification, setEditRequireClassification] = useState<boolean>(true);
  const [editExternalShareAction, setEditExternalShareAction] =
    useState<DlpEnforcementMode>('Warn External');
  const [editBlockSensitiveKeywords, setEditBlockSensitiveKeywords] = useState<boolean>(true);

  // Edit User-Wise RBAC & Domain/DNS Isolation Modal State
  const [editingRbacUser, setEditingRbacUser] = useState<ManagedUser | null>(null);
  const [rbacEditRole, setRbacEditRole] = useState<MailboxUserRole>('Member');
  const [rbacEditStatus, setRbacEditStatus] = useState<ManagedUser['status']>('Active');
  const [rbacEditAllowedDomains, setRbacEditAllowedDomains] = useState<string[]>([]);
  const [rbacEditDnsLevel, setRbacEditDnsLevel] = useState<DnsAccessLevel>('none');
  const [rbacEditPermissions, setRbacEditPermissions] = useState<RbacModulePermission[]>([]);
  const [rbacEditAllowAll, setRbacEditAllowAll] = useState<boolean>(false);

  const canManageDlpNorms =
    currentUserRole === 'Super Admin' || currentUserRole === 'Tenant Admin';

  // Retention Policy Add/Edit Modal State
  const [showRetentionModal, setShowRetentionModal] = useState(false);
  const [editingRetention, setEditingRetention] = useState<RetentionPolicy | null>(null);
  const [retName, setRetName] = useState('');
  const [retDesc, setRetDesc] = useState('');
  const [retFolder, setRetFolder] = useState<RetentionTargetFolder>('All Mailboxes');
  const [retDays, setRetDays] = useState<number>(365);
  const [retAction, setRetAction] = useState<RetentionAction>('Permanent Purge');
  const [retScope, setRetScope] = useState<RetentionScope>('All Mailboxes');
  const [retScopeTarget, setRetScopeTarget] = useState('');
  const [retRespectHold, setRetRespectHold] = useState(true);
  const [retEnabled, setRetEnabled] = useState(true);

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

  const isSuperAdmin = currentUserRole === 'Super Admin';
  const isTenantAdmin = currentUserRole === 'Tenant Admin';
  const isAdminRole = isSuperAdmin || isTenantAdmin;
  const effectiveTenantId =
    !isSuperAdmin && currentUserTenantId ? currentUserTenantId : activeTenantId;

  const tenant = useMemo(
    () => tenants.find((t) => t.id === effectiveTenantId) ?? tenants[0],
    [tenants, effectiveTenantId]
  );

  const actingManagedUser = useMemo(() => {
    const emailLower = (currentUserEmail ?? '').trim().toLowerCase();
    const matched = emailLower
      ? tenant.users.find((u) => u.email.toLowerCase() === emailLower)
      : undefined;
    if (matched) {
      return { ...matched, role: currentUserRole };
    }
    return {
      email: currentUserEmail ?? '',
      role: currentUserRole,
      rbacPolicy: undefined,
    };
  }, [tenant.users, currentUserEmail, currentUserRole]);

  const actorRbac = useMemo(
    () => getEffectiveUserRbac(actingManagedUser, tenant.domains),
    [actingManagedUser, tenant.domains]
  );

  const accessibleDomains = useMemo(
    () => getAccessibleDomainsForActor(actingManagedUser, tenant.domains),
    [actingManagedUser, tenant.domains]
  );

  const restrictedDomainsCount = Math.max(0, tenant.domains.length - accessibleDomains.length);
  const canViewDomainsDns =
    isAdminRole || (actorRbac.dnsAccessLevel !== 'none' && accessibleDomains.length > 0);
  const canVerifyDomains =
    isAdminRole ||
    actorRbac.dnsAccessLevel === 'verify' ||
    actorRbac.dnsAccessLevel === 'manage';
  const canAddDomain =
    isAdminRole ||
    (actorRbac.dnsAccessLevel === 'manage' &&
      actorRbac.permissions.includes('manage_domains_dns'));
  const canProvisionMailbox =
    isAdminRole ||
    (accessibleDomains.length > 0 &&
      actorRbac.permissions.includes('provision_mailboxes'));
  const canManageRbac =
    isAdminRole || actorRbac.permissions.includes('manage_rbac');

  useEffect(() => {
    if (!isSuperAdmin && activeTab === 'saas') {
      setActiveTab('overview');
    }
  }, [isSuperAdmin, activeTab]);

  // Email Journaling Form State (synced to active tenant)
  const [jEnabled, setJEnabled] = useState(tenant.journaling.enabled);
  const [jDestEmail, setJDestEmail] = useState(tenant.journaling.destinationEmail);
  const [jScope, setJScope] = useState<JournalingConfig['scope']>(tenant.journaling.scope);
  const [jEnvelopeFormat, setJEnvelopeFormat] = useState<JournalingConfig['envelopeFormat']>(
    tenant.journaling.envelopeFormat
  );
  const [jRetentionYears, setJRetentionYears] = useState(tenant.journaling.wormRetentionYears);
  const [jIncludeAttachments, setJIncludeAttachments] = useState(
    tenant.journaling.includeAttachments
  );

  useEffect(() => {
    setJEnabled(tenant.journaling.enabled);
    setJDestEmail(tenant.journaling.destinationEmail);
    setJScope(tenant.journaling.scope);
    setJEnvelopeFormat(tenant.journaling.envelopeFormat);
    setJRetentionYears(tenant.journaling.wormRetentionYears);
    setJIncludeAttachments(tenant.journaling.includeAttachments);
  }, [tenant.id, tenant.journaling]);

  const handleSaveJournaling = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedDest = jDestEmail.trim().toLowerCase();
    if (jEnabled && (!cleanedDest || !cleanedDest.includes('@'))) {
      onNotify('Enter a valid destination mailbox address to enable compliance journaling.');
      return;
    }
    onUpdateJournaling(tenant.id, {
      enabled: jEnabled,
      destinationEmail: cleanedDest,
      scope: jScope,
      envelopeFormat: jEnvelopeFormat,
      wormRetentionYears: Number(jRetentionYears) || 7,
      includeAttachments: jIncludeAttachments,
    });
  };

  const primaryDomain =
    accessibleDomains.find((d) => d.isPrimary)?.domain ??
    accessibleDomains[0]?.domain ??
    tenant.domains.find((d) => d.isPrimary)?.domain ??
    tenant.domains[0]?.domain ??
    'acme-corp.com';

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

  const activeTrace = useMemo(
    () =>
      filteredTraces.find((tr) => tr.id === selectedTraceId) ??
      filteredTraces[0] ??
      null,
    [filteredTraces, selectedTraceId]
  );

  const activeTracePipeline = useMemo(
    () => (activeTrace ? buildMessageTracePipeline(activeTrace, tenant) : null),
    [activeTrace, tenant]
  );

  useEffect(() => {
    if (!activeTracePipeline) return;
    const issueIdx = activeTracePipeline.hops.findIndex(
      (h) => h.status === 'blocked' || h.status === 'warning'
    );
    setSelectedHopIndex(
      issueIdx >= 0 ? issueIdx : Math.max(0, activeTracePipeline.hops.length - 1)
    );
  }, [activeTrace?.id]);

  const openAddRetentionModal = () => {
    setEditingRetention(null);
    setRetName('');
    setRetDesc('');
    setRetFolder('All Mailboxes');
    setRetDays(365);
    setRetAction('Permanent Purge');
    setRetScope('All Mailboxes');
    setRetScopeTarget(`All ${tenant.seatsUsed.toLocaleString()} Users`);
    setRetRespectHold(true);
    setRetEnabled(true);
    setShowRetentionModal(true);
  };

  const openEditRetentionModal = (pol: RetentionPolicy) => {
    setEditingRetention(pol);
    setRetName(pol.name);
    setRetDesc(pol.description);
    setRetFolder(pol.targetFolder);
    setRetDays(pol.retentionDays);
    setRetAction(pol.action);
    setRetScope(pol.scope);
    setRetScopeTarget(pol.scopeTarget);
    setRetRespectHold(pol.respectLegalHold);
    setRetEnabled(pol.enabled);
    setShowRetentionModal(true);
  };

  const handleRetentionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = retName.trim();
    const daysNum = Math.max(1, Math.min(3650, Number(retDays) || 30));
    if (!cleanedName) return;

    const resolvedTarget =
      retScopeTarget.trim() ||
      (retScope === 'All Mailboxes'
        ? `All ${tenant.seatsUsed.toLocaleString()} Users`
        : retScope);

    if (editingRetention) {
      onUpdateRetentionPolicy(tenant.id, {
        ...editingRetention,
        name: cleanedName,
        description: retDesc.trim() || `Automatically apply ${retAction} after ${daysNum} days.`,
        targetFolder: retFolder,
        retentionDays: daysNum,
        action: retAction,
        scope: retScope,
        scopeTarget: resolvedTarget,
        respectLegalHold: retRespectHold,
        enabled: retEnabled,
      });
    } else {
      onAddRetentionPolicy(tenant.id, {
        name: cleanedName,
        description: retDesc.trim() || `Automatically apply ${retAction} after ${daysNum} days.`,
        targetFolder: retFolder,
        retentionDays: daysNum,
        action: retAction,
        scope: retScope,
        scopeTarget: resolvedTarget,
        respectLegalHold: retRespectHold,
        enabled: retEnabled,
      });
    }
    setShowRetentionModal(false);
  };

  const copyText = (id: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedId(id);
    onNotify('Copied DNS record value to clipboard.');
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
  };

  const handleVerifyDomain = (domain: CustomDomain) => {
    if (!canVerifyDomains || !canActorAccessDomain(actingManagedUser, domain.domain, tenant.domains)) {
      onNotify(
        `Access denied: your RBAC domain scope does not permit verifying DNS records for ${domain.domain}.`
      );
      return;
    }
    setVerifyingDomainId(domain.id);
    setTimeout(() => {
      onVerifyDomainDns(tenant.id, domain.id);
      setVerifyingDomainId(null);
    }, 650);
  };

  const handleAddDomainSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddDomain) {
      onNotify('Access denied: your RBAC policy does not permit adding new tenant domains.');
      return;
    }
    const cleaned = newDomainFqdn.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!cleaned || !cleaned.includes('.')) return;
    onAddDomain(tenant.id, cleaned);
    setNewDomainFqdn('');
    setShowAddDomainModal(false);
  };

  const toggleNewUserProtocol = (
    proto: NonNullable<ManagedUser['protocols']>[number]
  ) => {
    setNewUserProtocols((prev) =>
      prev.includes(proto) ? prev.filter((p) => p !== proto) : [...prev, proto]
    );
  };

  const toggleNewUserClassification = (level: DocumentClassificationLevel) => {
    setNewUserAllowedClassifications((prev) => {
      if (prev.includes(level)) {
        if (prev.length === 1 || level === newUserDefaultClassification) return prev;
        return prev.filter((item) => item !== level);
      }
      return [...prev, level];
    });
  };

  const handleSelectNewDefaultClassification = (level: DocumentClassificationLevel) => {
    setNewUserDefaultClassification(level);
    setNewUserAllowedClassifications((prev) =>
      prev.includes(level) ? prev : [...prev, level]
    );
  };

  const openEditMailboxModal = (user: ManagedUser) => {
    if (!canManageDlpNorms) {
      onNotify('Only Tenant Admin or Super Admin can edit existing mailbox features.');
      return;
    }
    if (!isSuperAdmin && user.role === 'Super Admin') {
      onNotify('Tenant Admins cannot edit Super Admin mailbox configurations.');
      return;
    }
    const effective = getEffectiveMailboxDlpPolicy(user);
    setEditingMailboxUser(user);
    setEditMbName(user.name);
    setEditMbGender(inferGenderFromName(user.name, user.gender));
    setEditMbTitle(user.title ?? '');
    setEditMbAliases(user.aliases.join(', '));
    setEditMbDept(user.department);
    setEditMbLocation(user.location ?? '');
    setEditMbManager(user.managerEmail ?? '');
    setEditMbRecoveryEmail(user.recoveryEmail ?? '');
    setEditMbMfa(user.mfaMethod);
    setEditMbStatus(user.status);
    setEditMbQuota(user.quotaLimitGb);
    setEditMbStorageTier(user.storageTier ?? 'Standard SSD');
    setEditMbRetentionLabel(user.retentionLabel ?? 'Tenant Default');
    setEditMbProtocols(
      user.protocols && user.protocols.length > 0
        ? [...user.protocols]
        : ['Webmail', 'IMAP', 'ActiveSync', 'SMTP Auth']
    );
    setEditMaxAttachmentMb(effective.maxAttachmentSizeMb);
    setEditDefaultClassification(effective.defaultClassification);
    setEditAllowedClassifications([...effective.allowedClassifications]);
    setEditRequireClassification(effective.requireClassificationLabel);
    setEditExternalShareAction(effective.externalShareAction);
    setEditBlockSensitiveKeywords(effective.blockSensitiveKeywords);
  };

  const toggleEditMbProtocol = (proto: MailboxProtocolOption) => {
    setEditMbProtocols((prev) => {
      if (prev.includes(proto)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== proto);
      }
      return [...prev, proto];
    });
  };

  const toggleEditClassification = (level: DocumentClassificationLevel) => {
    setEditAllowedClassifications((prev) => {
      if (prev.includes(level)) {
        if (prev.length === 1 || level === editDefaultClassification) return prev;
        return prev.filter((item) => item !== level);
      }
      return [...prev, level];
    });
  };

  const handleSelectEditDefaultClassification = (level: DocumentClassificationLevel) => {
    setEditDefaultClassification(level);
    setEditAllowedClassifications((prev) =>
      prev.includes(level) ? prev : [...prev, level]
    );
  };

  const handleSaveEditedMailbox = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMailboxUser || !canManageDlpNorms) return;
    const clampedMaxMb = Math.min(100, Math.max(1, Math.round(editMaxAttachmentMb || 25)));
    const ensuredAllowed = editAllowedClassifications.includes(editDefaultClassification)
      ? editAllowedClassifications
      : [editDefaultClassification, ...editAllowedClassifications];
    const userDomain = extractDomainFromEmail(editingMailboxUser.email) || primaryDomain;
    const parsedAliases = editMbAliases
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean)
      .map((a) => (a.includes('@') ? a : `${a.replace(/[^a-z0-9._-]/g, '')}@${userDomain}`));

    const updatedDlp: MailboxDlpPolicy = {
      maxAttachmentSizeMb: clampedMaxMb,
      defaultClassification: editDefaultClassification,
      allowedClassifications: ensuredAllowed,
      requireClassificationLabel: editRequireClassification,
      externalShareAction: editExternalShareAction,
      blockSensitiveKeywords: editBlockSensitiveKeywords,
      configuredByRole: isSuperAdmin ? 'Super Admin' : 'Tenant Admin',
      updatedAt: new Date().toISOString(),
    };

    const nextName = editMbName.trim() || editingMailboxUser.name;
    onUpdateUser(tenant.id, {
      ...editingMailboxUser,
      name: nextName,
      gender: editMbGender,
      avatar: buildMailboxAvatar(nextName, editMbGender),
      title: editMbTitle.trim() || undefined,
      aliases: parsedAliases,
      department: editMbDept.trim() || editingMailboxUser.department,
      location: editMbLocation.trim() || undefined,
      managerEmail: editMbManager.trim() || undefined,
      recoveryEmail: editMbRecoveryEmail.trim() || undefined,
      mfaMethod: editMbMfa,
      status: editMbStatus,
      quotaLimitGb: Math.max(5, Math.min(2000, Number(editMbQuota) || editingMailboxUser.quotaLimitGb)),
      storageTier: editMbStorageTier,
      retentionLabel: editMbRetentionLabel,
      protocols: editMbProtocols.length > 0 ? editMbProtocols : ['Webmail'],
      dlpPolicy: updatedDlp,
    });
    onUpdateUserDlpPolicy(tenant.id, editingMailboxUser.id, updatedDlp);
    setEditingMailboxUser(null);
  };

  const openEditRbacModal = (user: ManagedUser) => {
    if (!canActorEditTargetRbac(currentUserRole, user, actorRbac)) {
      onNotify(
        user.role === 'Super Admin'
          ? 'Only a Super Admin can modify another Super Admin account.'
          : 'You do not have permission to edit user-wise RBAC.'
      );
      return;
    }
    const effective = getEffectiveUserRbac(user, tenant.domains);
    setEditingRbacUser(user);
    setRbacEditRole(user.role);
    setRbacEditStatus(user.status);
    setRbacEditAllowedDomains([...effective.allowedDomains]);
    setRbacEditDnsLevel(effective.dnsAccessLevel);
    setRbacEditPermissions([...effective.permissions]);
    setRbacEditAllowAll(Boolean(user.role === 'Super Admin' && effective.allowAllTenantDomains));
  };

  const handleRbacRoleSelect = (nextRole: MailboxUserRole) => {
    setRbacEditRole(nextRole);
    setRbacEditPermissions(getDefaultPermissionsForRole(nextRole));
    setRbacEditDnsLevel(getDefaultDnsAccessForRole(nextRole));
    if (nextRole === 'Super Admin' && isSuperAdmin) {
      setRbacEditAllowAll(true);
      setRbacEditAllowedDomains(accessibleDomains.map((d) => d.domain.toLowerCase()));
    } else {
      setRbacEditAllowAll(false);
    }
  };

  const toggleRbacDomain = (fqdn: string) => {
    const clean = fqdn.toLowerCase();
    setRbacEditAllowAll(false);
    setRbacEditAllowedDomains((prev) =>
      prev.includes(clean) ? prev.filter((d) => d !== clean) : [...prev, clean]
    );
  };

  const toggleRbacPermission = (perm: RbacModulePermission) => {
    setRbacEditPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveUserRbac = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRbacUser) return;
    if (!isSuperAdmin && rbacEditRole === 'Super Admin') {
      onNotify('Tenant Admins cannot assign the Super Admin role.');
      return;
    }

    const assignableSet = new Set(accessibleDomains.map((d) => d.domain.toLowerCase()));
    const sanitizedDomains = rbacEditAllowedDomains
      .map((d) => d.toLowerCase())
      .filter((d) => assignableSet.has(d));

    const allowAll = isSuperAdmin && rbacEditRole === 'Super Admin' && rbacEditAllowAll;
    const effectiveDnsLevel: DnsAccessLevel =
      !allowAll && sanitizedDomains.length === 0 ? 'none' : rbacEditDnsLevel;

    onUpdateUserRbac(
      tenant.id,
      editingRbacUser.id,
      rbacEditRole,
      {
        allowedDomains: allowAll
          ? tenant.domains.map((d) => d.domain.toLowerCase())
          : sanitizedDomains,
        allowAllTenantDomains: allowAll,
        dnsAccessLevel: effectiveDnsLevel,
        permissions: rbacEditPermissions,
        strictDomainIsolation: !allowAll,
        updatedBy: currentUserEmail,
        updatedByRole: isSuperAdmin ? 'Super Admin' : 'Tenant Admin',
        updatedAt: new Date().toISOString(),
      },
      rbacEditStatus
    );
    setEditingRbacUser(null);
  };

  const handleProvisionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canProvisionMailbox) {
      onNotify('Your RBAC policy does not permit provisioning new mailboxes in this domain scope.');
      return;
    }
    if (!newUserName.trim() || !newUserLocalPart.trim()) return;
    const local = newUserLocalPart.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const selectedDomain = (newUserDomain || primaryDomain).toLowerCase();
    if (!canActorAccessDomain(actingManagedUser, selectedDomain, tenant.domains)) {
      onNotify(`Access denied: you cannot provision mailboxes under domain ${selectedDomain}.`);
      return;
    }
    const effectiveRole: MailboxUserRole =
      !isSuperAdmin && newUserRole === 'Super Admin' ? 'Tenant Admin' : newUserRole;

    const parsedAliases = newUserAliases
      .split(',')
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean)
      .map((a) => (a.includes('@') ? a : `${a.replace(/[^a-z0-9._-]/g, '')}@${selectedDomain}`));

    const clampedMaxMb = Math.min(100, Math.max(1, Math.round(newUserMaxAttachmentMb || 25)));
    const ensuredAllowed = newUserAllowedClassifications.includes(newUserDefaultClassification)
      ? newUserAllowedClassifications
      : [newUserDefaultClassification, ...newUserAllowedClassifications];

    const dlpPolicy: MailboxDlpPolicy = canManageDlpNorms
      ? {
          maxAttachmentSizeMb: clampedMaxMb,
          defaultClassification: newUserDefaultClassification,
          allowedClassifications: ensuredAllowed,
          requireClassificationLabel: newUserRequireClassification,
          externalShareAction: newUserExternalShareAction,
          blockSensitiveKeywords: newUserBlockSensitiveKeywords,
          configuredByRole: isSuperAdmin ? 'Super Admin' : 'Tenant Admin',
          updatedAt: new Date().toISOString(),
        }
      : { ...DEFAULT_MAILBOX_DLP_POLICY };

    const initialRbacPolicy: UserRbacPolicy = {
      allowedDomains:
        effectiveRole === 'Super Admin' && isSuperAdmin
          ? tenant.domains.map((d) => d.domain.toLowerCase())
          : [selectedDomain],
      allowAllTenantDomains: effectiveRole === 'Super Admin' && isSuperAdmin,
      dnsAccessLevel: getDefaultDnsAccessForRole(effectiveRole),
      permissions: getDefaultPermissionsForRole(effectiveRole),
      strictDomainIsolation: !(effectiveRole === 'Super Admin' && isSuperAdmin),
      updatedBy: currentUserEmail,
      updatedByRole: isSuperAdmin ? 'Super Admin' : 'Tenant Admin',
      updatedAt: new Date().toISOString(),
    };

    const trimmedName = newUserName.trim();
    const resolvedGender = newUserGenderTouched
      ? newUserGender
      : inferGenderFromName(trimmedName, newUserGender);

    onProvisionUser(tenant.id, {
      name: trimmedName,
      gender: resolvedGender,
      avatar: buildMailboxAvatar(trimmedName, resolvedGender),
      title: newUserTitle.trim() || undefined,
      email: `${local}@${selectedDomain}`,
      aliases: parsedAliases,
      role: effectiveRole,
      department: newUserDept.trim() || 'Operations',
      location: newUserLocation.trim() || undefined,
      managerEmail: newUserManager.trim() || undefined,
      recoveryEmail: newUserRecoveryEmail.trim() || undefined,
      mfaMethod: newUserMfa,
      quotaLimitGb: newUserQuota,
      status: newUserStatus,
      storageTier: newUserStorageTier,
      retentionLabel: newUserRetentionLabel,
      protocols: newUserProtocols.length > 0 ? newUserProtocols : ['Webmail'],
      dlpPolicy,
      rbacPolicy: initialRbacPolicy,
      welcomeInviteSent: newUserSendInvite,
      forcePasswordReset: newUserForceReset,
    });
    setNewUserName('');
    setNewUserGender('Female');
    setNewUserGenderTouched(false);
    setNewUserTitle('');
    setNewUserLocalPart('');
    setNewUserDomain('');
    setNewUserAliases('');
    setNewUserManager('');
    setNewUserRecoveryEmail('');
    setNewUserMfa('Passkey / FIDO2');
    setNewUserStatus('Active');
    setNewUserStorageTier('Standard SSD');
    setNewUserRetentionLabel('Tenant Default');
    setNewUserProtocols(['Webmail', 'IMAP', 'ActiveSync', 'SMTP Auth']);
    setNewUserMaxAttachmentMb(DEFAULT_MAILBOX_DLP_POLICY.maxAttachmentSizeMb);
    setNewUserDefaultClassification(DEFAULT_MAILBOX_DLP_POLICY.defaultClassification);
    setNewUserAllowedClassifications([...DEFAULT_MAILBOX_DLP_POLICY.allowedClassifications]);
    setNewUserRequireClassification(DEFAULT_MAILBOX_DLP_POLICY.requireClassificationLabel);
    setNewUserExternalShareAction(DEFAULT_MAILBOX_DLP_POLICY.externalShareAction);
    setNewUserBlockSensitiveKeywords(DEFAULT_MAILBOX_DLP_POLICY.blockSensitiveKeywords);
    setNewUserSendInvite(true);
    setNewUserForceReset(true);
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
            {isSuperAdmin ? (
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
            ) : (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-md border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                title="Cross-tenant switching is restricted to Super Admin. Your session is strictly isolated to your assigned tenant."
              >
                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                {tenant.name}
              </span>
            )}
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {tenant.plan} · {tenant.region}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {canAddDomain && (
              <button
                type="button"
                onClick={() => setShowAddDomainModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                Add Domain
              </button>
            )}
            {canProvisionMailbox && (
              <button
                type="button"
                onClick={() => setShowProvisionModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Provision Mailbox
              </button>
            )}
          </div>
        </div>

        <nav className="flex items-center gap-6 overflow-x-auto text-sm" aria-label="Admin sections">
          {(
            [
              { id: 'overview', label: 'Overview' },
              ...(isSuperAdmin ? [{ id: 'saas' as AdminTab, label: 'SaaS Engine' }] : []),
              { id: 'themes', label: 'Color Themes' },
              { id: 'analytics', label: 'Mailbox Analytics' },
              { id: 'domains', label: `Domains & DNS (${accessibleDomains.length})` },
              { id: 'users', label: `Users & Mailboxes (${tenant.users.length})` },
              { id: 'resources', label: `Resources (${tenant.resources.length})` },
              {
                id: 'authProviders',
                label: `Authentication Providers (${tenant.authProviders.length})`,
              },
              { id: 'trace', label: `Message Trace (${tenant.traces.length})` },
              { id: 'journaling', label: 'Journaling' },
              { id: 'retention', label: `Retention (${tenant.retentionPolicies.length})` },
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
          {/* TAB: SAAS ENGINE (SUPER ADMIN ONLY — HIDDEN FOR TENANT ADMIN) */}
          {isSuperAdmin && activeTab === 'saas' && (
            <SaasEngineSection
              tenant={tenant}
              accessibleDomains={accessibleDomains}
              currentUserRole={currentUserRole}
              currentUserEmail={currentUserEmail}
              onUpdateSaasLicense={onUpdateSaasLicense}
              onUpdateDomainFeatures={onUpdateDomainFeatures}
              onDefineTenantAdmin={onDefineTenantAdmin}
              onRevokeTenantAdmin={onRevokeTenantAdmin}
              onOpenUserRbacConsole={openEditRbacModal}
              onOpenUserMailboxConsole={openEditMailboxModal}
              isSuperAdminSession={isSuperAdminSession}
              onSuperAdminSwitchMailbox={onSuperAdminSwitchMailbox}
              landingCompanyConfig={landingCompanyConfig}
              onUpdateLandingCompanyConfig={onUpdateLandingCompanyConfig}
              onUpdateDomainWhiteLabel={onUpdateDomainWhiteLabel}
              onNotify={onNotify}
            />
          )}

          {/* TAB: COLOR THEMES (LIGHT & DARK MODE APPEARANCE) */}
          {activeTab === 'themes' && (
            <AdminThemesSection
              tenant={tenant}
              currentUserRole={currentUserRole}
              themeMode={themeMode}
              activeLightTheme={activeLightTheme}
              activeDarkTheme={activeDarkTheme}
              onChangeThemeMode={onChangeThemeMode}
              onApplyColorTheme={onApplyColorTheme}
              onSaveTenantThemeConfig={onSaveTenantThemeConfig}
              onNotify={onNotify}
            />
          )}

          {/* TAB: MAILBOX ANALYTICS */}
          {activeTab === 'analytics' && (
            <MailboxAnalyticsSection
              tenant={tenant}
              onUpdateQuotaAlerting={onUpdateQuotaAlerting}
              onRunQuotaAlertSweep={onRunQuotaAlertSweep}
              onSendTestQuotaAlert={onSendTestQuotaAlert}
              onNotify={onNotify}
            />
          )}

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

          {/* TAB 2: DOMAINS & DNS (Strictly Enforced User-Wise Domain Isolation) */}
          {activeTab === 'domains' && (
            <div className="space-y-6">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Shield className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      Domain &amp; DNS Access Isolation Active · Role: {currentUserRole} ({getDnsAccessLabel(actorRbac.dnsAccessLevel)})
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                      {isSuperAdmin && actorRbac.allowAllTenantDomains
                        ? `Super Admin unrestricted view across all ${tenant.domains.length} domain(s) in ${tenant.name}. Use Users & Mailboxes → Edit RBAC to lock any user or delegated admin to specific domain(s).`
                        : accessibleDomains.length > 0
                          ? `Authorized domain scope: ${accessibleDomains.map((d) => d.domain).join(', ')}.${
                              restrictedDomainsCount > 0
                                ? ` ${restrictedDomainsCount} other domain${restrictedDomainsCount === 1 ? '' : 's'} in this tenant ${restrictedDomainsCount === 1 ? 'is' : 'are'} strictly isolated and inaccessible.`
                                : ''
                            }`
                          : 'Your account has no authorized domains/DNS zones assigned. Contact your Tenant Admin or Super Admin.'}
                    </p>
                  </div>
                </div>
                {canManageRbac && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    Manage User Domain RBAC
                  </button>
                )}
              </div>

              {!canViewDomainsDns ? (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/30 p-8 text-center space-y-2">
                  <Lock className="w-7 h-7 text-amber-700 dark:text-amber-400 mx-auto" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Domain &amp; DNS Zone Access Restricted
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                    Your user-wise RBAC policy does not grant access to any domain or DNS zone in{' '}
                    <span className="font-semibold">{tenant.name}</span>. Users cannot view, verify, or modify domains outside their explicitly assigned scope.
                  </p>
                </div>
              ) : (
                accessibleDomains.map((dom) => {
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
                          disabled={isVerifying || !canVerifyDomains}
                          title={
                            canVerifyDomains
                              ? 'Query live MX, SPF, DKIM, and DMARC records for this authorized domain'
                              : 'Read-only DNS access: your RBAC policy does not allow running DNS verification'
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                })
              )}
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
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Showing {filteredUsers.length} of {tenant.users.length} directory accounts
                  </span>
                  <button
                    type="button"
                    onClick={() => onResetUserDefaultPassword(tenant.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Reset All to Default Password
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pl-5 pr-3 font-medium">User &amp; Primary Mailbox</th>
                      <th className="py-2.5 px-3 font-medium">RBAC Role &amp; Domain/DNS Scope</th>
                      <th className="py-2.5 px-3 font-medium">MFA Method</th>
                      <th className="py-2.5 px-3 font-medium">Attachment &amp; DLP Policy</th>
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
                      const dlp = getEffectiveMailboxDlpPolicy(user);
                      const rbac = getEffectiveUserRbac(user, tenant.domains);
                      const canEditThisRbac = canActorEditTargetRbac(currentUserRole, user, actorRbac);
                      const canEditThisMailbox =
                        canManageDlpNorms && (isSuperAdmin || user.role !== 'Super Admin');
                      return (
                        <tr
                          key={user.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                        >
                          <td className="py-3 pl-5 pr-3">
                            <div className="flex items-center gap-3">
                              {/* Hovering over the user Avatar shows the user's title text and all mailbox options */}
                              <div className="group/useravatar relative shrink-0">
                                <div className="rounded-full p-0.5 ring-2 ring-transparent group-hover/useravatar:ring-blue-500/70 transition-all cursor-pointer">
                                  <Avatar
                                    name={user.name}
                                    src={user.avatar}
                                    gender={user.gender}
                                    titleText={user.title || `${user.role} · ${user.department}`}
                                    size="sm"
                                  />
                                </div>

                                {/* Hover Popover Menu showing Title Text & All Options for this Mailbox */}
                                <div className="invisible opacity-0 translate-y-1 group-hover/useravatar:visible group-hover/useravatar:opacity-100 group-hover/useravatar:translate-y-0 transition-all duration-150 absolute left-0 top-full pt-1.5 z-50 w-72 pointer-events-none group-hover/useravatar:pointer-events-auto">
                                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-2.5 text-left">
                                    <div className="flex items-start gap-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                                      <Avatar
                                        name={user.name}
                                        src={user.avatar}
                                        gender={user.gender}
                                        titleText={user.title || `${user.role} · ${user.department}`}
                                        size="md"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="text-xs font-semibold text-slate-950 dark:text-white truncate">
                                          {user.name}
                                        </div>
                                        <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400 truncate">
                                          {user.title || `${user.role} · ${user.department}`}
                                        </div>
                                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                          {user.email}
                                        </div>
                                      </div>
                                    </div>

                                    {canEditThisMailbox && (
                                      <div className="py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                          Gender &amp; Avatar
                                        </span>
                                        <select
                                          aria-label={`Change gender for ${user.name}`}
                                          value={inferGenderFromName(user.name, user.gender)}
                                          onChange={(e) => {
                                            const nextGender = e.target.value as UserGender;
                                            onUpdateUser(tenant.id, {
                                              ...user,
                                              gender: nextGender,
                                              avatar: buildMailboxAvatar(user.name, nextGender),
                                            });
                                          }}
                                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                                        >
                                          {USER_GENDER_OPTIONS.map((g) => (
                                            <option key={g} value={g}>
                                              {g}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    )}

                                    <div className="pt-1.5 space-y-1">
                                      <div className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                        All Mailbox Options
                                      </div>
                                      {(isSuperAdmin || isSuperAdminSession) &&
                                        onSuperAdminSwitchMailbox && (
                                          <button
                                            type="button"
                                            onClick={() => onSuperAdminSwitchMailbox(user, tenant)}
                                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/70 transition-colors cursor-pointer"
                                          >
                                            <LogIn className="w-3.5 h-3.5 shrink-0" />
                                            <span>1-Click Login to Mailbox</span>
                                          </button>
                                        )}
                                      {canEditThisMailbox && (
                                        <button
                                          type="button"
                                          onClick={() => openEditMailboxModal(user)}
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                        >
                                          <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                                          <span>Edit Mailbox Features &amp; DLP</span>
                                        </button>
                                      )}
                                      {canEditThisRbac && (
                                        <button
                                          type="button"
                                          onClick={() => openEditRbacModal(user)}
                                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                        >
                                          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                                          <span>Governance RBAC &amp; Domain Scope</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => onResetUserDefaultPassword(tenant.id, user.email)}
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                      >
                                        <KeyRound className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                                        <span>Reset to Default Password</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateUserStatus(
                                            tenant.id,
                                            user.id,
                                            user.status === 'Legal Hold' ? 'Active' : 'Legal Hold'
                                          )
                                        }
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                      >
                                        <Scale className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                        <span>
                                          {user.status === 'Legal Hold'
                                            ? 'Release Legal Hold'
                                            : 'Place on Legal Hold'}
                                        </span>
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
                                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                                          user.status === 'Suspended'
                                            ? 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                            : 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                        }`}
                                      >
                                        {user.status === 'Suspended' ? (
                                          <UserCheck className="w-3.5 h-3.5 shrink-0" />
                                        ) : (
                                          <Ban className="w-3.5 h-3.5 shrink-0" />
                                        )}
                                        <span>
                                          {user.status === 'Suspended'
                                            ? 'Reactivate Mailbox'
                                            : 'Suspend Mailbox'}
                                        </span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div>
                                <div className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900 dark:text-slate-100">
                                  <span>{user.name}</span>
                                  {user.title && (
                                    <span className="font-normal text-slate-500 dark:text-slate-400">
                                      · {user.title}
                                    </span>
                                  )}
                                  {canEditThisMailbox ? (
                                    <select
                                      aria-label={`Change gender for ${user.name}`}
                                      title="Select mailbox gender (automatically updates mailbox avatar)"
                                      value={inferGenderFromName(user.name, user.gender)}
                                      onChange={(e) => {
                                        const nextGender = e.target.value as UserGender;
                                        onUpdateUser(tenant.id, {
                                          ...user,
                                          gender: nextGender,
                                          avatar: buildMailboxAvatar(user.name, nextGender),
                                        });
                                      }}
                                      className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[10px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                                    >
                                      {USER_GENDER_OPTIONS.map((g) => (
                                        <option key={g} value={g}>
                                          {g}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                      {inferGenderFromName(user.name, user.gender)}
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  {user.email}
                                  {user.aliases.length > 0 && ` (+${user.aliases.length} alias${user.aliases.length === 1 ? '' : 'es'})`}
                                </div>
                                <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                                  {user.department}
                                  {user.location ? ` · ${user.location}` : ''}
                                  {user.storageTier ? ` · ${user.storageTier}` : ''}
                                  {user.protocols && user.protocols.length > 0
                                    ? ` · ${user.protocols.join('/')}`
                                    : ''}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                            <div className="flex items-center gap-1.5 whitespace-nowrap">
                              <span className="font-medium text-slate-900 dark:text-slate-100">
                                {user.role}
                              </span>
                              <span className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                                {getDnsAccessLabel(rbac.dnsAccessLevel)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {rbac.allowAllTenantDomains ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-800/70 bg-blue-50/80 dark:bg-blue-950/50 text-[10px] font-mono text-blue-800 dark:text-blue-300">
                                  <Globe className="w-2.5 h-2.5 shrink-0" />
                                  All Tenant Domains
                                </span>
                              ) : rbac.allowedDomains.length > 0 ? (
                                rbac.allowedDomains.map((dom) => (
                                  <span
                                    key={dom}
                                    title={`Strictly isolated to ${dom} (cannot access other domains)`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 text-[10px] font-mono text-emerald-800 dark:text-emerald-300"
                                  >
                                    <Lock className="w-2.5 h-2.5 shrink-0" />
                                    {dom}
                                  </span>
                                ))
                              ) : (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/40 text-[10px] font-mono text-amber-800 dark:text-amber-300">
                                  No Domain / DNS Access
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                              {rbac.permissions.length} permission{rbac.permissions.length === 1 ? '' : 's'}
                              {user.retentionLabel ? ` · ${user.retentionLabel}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {user.mfaMethod}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                                <Paperclip className="w-3 h-3 text-slate-400" />
                                {dlp.maxAttachmentSizeMb} MB
                              </span>
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-semibold ${getClassificationBadgeClasses(
                                  dlp.defaultClassification
                                )}`}
                              >
                                {dlp.defaultClassification}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {dlp.externalShareAction}
                              {dlp.blockSensitiveKeywords ? ' · DLP Scan' : ''}
                            </div>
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
                          <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1">
                              {(isSuperAdmin || isSuperAdminSession) && onSuperAdminSwitchMailbox && (
                                <button
                                  type="button"
                                  onClick={() => onSuperAdminSwitchMailbox(user, tenant)}
                                  className="group/govbtn inline-flex items-center gap-1 p-1.5 rounded-md text-amber-700 hover:bg-amber-50 hover:text-amber-900 dark:text-amber-400 dark:hover:bg-amber-950/60 dark:hover:text-amber-300 transition-all cursor-pointer"
                                  title={`1-Click Super Admin Switchover: Log in directly to ${user.name} (${user.email}) mailbox`}
                                  aria-label={`One-click login to ${user.name} mailbox`}
                                >
                                  <LogIn className="w-4 h-4 shrink-0" />
                                  <span className="hidden group-hover/govbtn:inline text-[11px] font-semibold">
                                    1-Click Login
                                  </span>
                                </button>
                              )}
                              {canEditThisMailbox && (
                                <button
                                  type="button"
                                  onClick={() => openEditMailboxModal(user)}
                                  className="group/govbtn inline-flex items-center gap-1 p-1.5 rounded-md text-blue-700 hover:bg-blue-50 hover:text-blue-900 dark:text-blue-400 dark:hover:bg-blue-950/60 dark:hover:text-blue-300 transition-all cursor-pointer"
                                  title="Open Edit Mailbox Console (identity, quota, protocols, attachment cap & DLP norms)"
                                  aria-label={`Open Edit Mailbox console for ${user.name}`}
                                >
                                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                                  <span className="hidden group-hover/govbtn:inline text-[11px] font-semibold">
                                    Edit Mailbox
                                  </span>
                                </button>
                              )}
                              {canEditThisRbac && (
                                <button
                                  type="button"
                                  onClick={() => openEditRbacModal(user)}
                                  className="group/govbtn inline-flex items-center gap-1 p-1.5 rounded-md text-indigo-700 hover:bg-indigo-50 hover:text-indigo-900 dark:text-indigo-400 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300 transition-all cursor-pointer"
                                  title="Open Governance RBAC, Mailbox State & Domain/DNS Isolation Console"
                                  aria-label={`Open Governance RBAC console for ${user.name}`}
                                >
                                  <ShieldCheck className="w-4 h-4 shrink-0" />
                                  <span className="hidden group-hover/govbtn:inline text-[11px] font-semibold">
                                    RBAC &amp; Scope
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onResetUserDefaultPassword(tenant.id, user.email)}
                                className="group/govbtn inline-flex items-center gap-1 p-1.5 rounded-md text-sky-700 hover:bg-sky-50 hover:text-sky-900 dark:text-sky-400 dark:hover:bg-sky-950/60 dark:hover:text-sky-300 transition-all cursor-pointer"
                                title="Reset password to workspace default"
                                aria-label={`Reset password for ${user.name}`}
                              >
                                <KeyRound className="w-4 h-4 shrink-0" />
                                <span className="hidden group-hover/govbtn:inline text-[11px] font-semibold">
                                  Reset Password
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateUserStatus(
                                    tenant.id,
                                    user.id,
                                    user.status === 'Legal Hold' ? 'Active' : 'Legal Hold'
                                  )
                                }
                                className={`group/govbtn inline-flex items-center gap-1 p-1.5 rounded-md transition-all cursor-pointer ${
                                  user.status === 'Legal Hold'
                                    ? 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-400 dark:hover:bg-amber-900/60'
                                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                                }`}
                                title={
                                  user.status === 'Legal Hold'
                                    ? 'Release Legal Hold (set Active)'
                                    : 'Place Mailbox on Legal Hold'
                                }
                                aria-label={
                                  user.status === 'Legal Hold'
                                    ? `Release Legal Hold for ${user.name}`
                                    : `Place ${user.name} on Legal Hold`
                                }
                              >
                                <Scale className="w-4 h-4 shrink-0" />
                                <span className="hidden group-hover/govbtn:inline text-[11px] font-semibold">
                                  {user.status === 'Legal Hold' ? 'Release Hold' : 'Legal Hold'}
                                </span>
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
                                className={`group/govbtn inline-flex items-center gap-1 p-1.5 rounded-md transition-all cursor-pointer ${
                                  user.status === 'Suspended'
                                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400 dark:hover:bg-emerald-900/60'
                                    : 'text-red-600 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-950/50 dark:hover:text-red-300'
                                }`}
                                title={
                                  user.status === 'Suspended'
                                    ? 'Reactivate Suspended Mailbox'
                                    : 'Suspend Mailbox'
                                }
                                aria-label={
                                  user.status === 'Suspended'
                                    ? `Reactivate ${user.name}`
                                    : `Suspend ${user.name}`
                                }
                              >
                                {user.status === 'Suspended' ? (
                                  <UserCheck className="w-4 h-4 shrink-0" />
                                ) : (
                                  <Ban className="w-4 h-4 shrink-0" />
                                )}
                                <span className="hidden group-hover/govbtn:inline text-[11px] font-semibold">
                                  {user.status === 'Suspended' ? 'Reactivate' : 'Suspend'}
                                </span>
                              </button>
                            </div>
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

          {/* TAB 4: VISUAL MESSAGE TRACE EXPLORER & QUARANTINE */}
          {activeTab === 'trace' && (
            <div className="space-y-6">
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

              {/* Visual Message Trace Pipeline Explorer */}
              {activeTrace && activeTracePipeline && (
                <section
                  aria-label="Visual Message Trace Explorer"
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden"
                >
                  {/* Explorer Header */}
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Visual Trace Explorer
                        </span>
                        <span>·</span>
                        <span>{activeTrace.direction}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{activeTrace.timestamp} UTC</span>
                        <span>·</span>
                        <span
                          key={`trace-status-${activeTrace.id}-${activeTrace.status}`}
                          className={
                            activeTrace.status === 'Delivered'
                              ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/40 font-semibold text-emerald-700 dark:text-emerald-400 animate-receipt-arrive-delivered receipt-badge-sheen'
                              : activeTrace.status === 'Quarantined'
                                ? 'font-semibold text-amber-700 dark:text-amber-400'
                                : 'font-semibold text-red-700 dark:text-red-400'
                          }
                        >
                          {activeTrace.status === 'Delivered' && (
                            <Check className="w-3 h-3 shrink-0 animate-receipt-icon-confirm" />
                          )}
                          <span>{activeTrace.status}</span>
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-950 dark:text-white truncate">
                        {activeTrace.subject}
                      </h3>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span>
                          {activeTrace.sender} → {activeTrace.recipient}
                        </span>
                        <span>·</span>
                        <span>{activeTrace.messageId}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 shrink-0">
                      <div className="text-right text-xs">
                        <div className="text-slate-500 dark:text-slate-400">
                          Total Latency · Rspamd Score
                        </div>
                        <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                          {activeTrace.latencyMs} ms ·{' '}
                          <span
                            className={
                              activeTracePipeline.spamScore >= activeTracePipeline.spamThreshold
                                ? 'text-red-700 dark:text-red-400'
                                : activeTracePipeline.spamScore >= 4.0
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }
                          >
                            {activeTracePipeline.spamScore.toFixed(1)} /{' '}
                            {activeTracePipeline.spamThreshold.toFixed(1)}
                          </span>
                        </div>
                      </div>

                      {activeTrace.status === 'Quarantined' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onReleaseQuarantine(tenant.id, activeTrace)}
                            className="px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            Release to Inbox
                          </button>
                          <button
                            type="button"
                            onClick={() => onPurgeQuarantine(tenant.id, activeTrace.id)}
                            className="px-3 py-1.5 rounded border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            Purge
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Interactive Flow Diagram (5 Connected Pipeline Stages) */}
                  <div className="p-5 space-y-5">
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 items-stretch">
                      {activeTracePipeline.hops.map((hop, idx) => {
                        const isSelected = idx === selectedHopIndex;
                        const StatusIcon =
                          hop.status === 'passed'
                            ? CheckCircle2
                            : hop.status === 'warning'
                              ? AlertTriangle
                              : hop.status === 'blocked'
                                ? XCircle
                                : MinusCircle;
                        const iconClass =
                          hop.status === 'passed'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : hop.status === 'warning'
                              ? 'text-amber-600 dark:text-amber-400'
                              : hop.status === 'blocked'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-slate-400 dark:text-slate-600';

                        return (
                          <div key={hop.id} className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedHopIndex(idx)}
                              className={`flex-1 h-full text-left p-3.5 rounded-md border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-blue-600 bg-blue-50/50 dark:border-blue-500 dark:bg-blue-950/30'
                                  : hop.status === 'skipped'
                                    ? 'border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/20 opacity-65 hover:opacity-100'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900/60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  <StatusIcon className={`w-3.5 h-3.5 shrink-0 ${iconClass}`} />
                                  Step {idx + 1}
                                </span>
                                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  +{hop.offsetMs}ms
                                </span>
                              </div>
                              <div className="text-xs font-semibold text-slate-950 dark:text-white truncate">
                                {hop.stage}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {hop.component}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-2 line-clamp-2 leading-snug">
                                {hop.summary}
                              </div>
                            </button>

                            {idx < activeTracePipeline.hops.length - 1 && (
                              <ArrowRight
                                className={`hidden lg:block w-3.5 h-3.5 shrink-0 ${
                                  hop.status === 'blocked' || hop.status === 'skipped'
                                    ? 'text-slate-300 dark:text-slate-700'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Proportional Stage Latency Timeline Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Pipeline Latency Distribution (click any stage above to inspect)</span>
                        <span className="font-mono tabular-nums">
                          {activeTrace.latencyMs} ms total · {activeTracePipeline.smtpCode}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded bg-slate-100 dark:bg-slate-900 overflow-hidden flex gap-px">
                        {activeTracePipeline.hops.map((hop, idx) => {
                          if (hop.durationMs <= 0) return null;
                          const pct = Math.max(
                            4,
                            Math.round((hop.durationMs / Math.max(activeTrace.latencyMs, 1)) * 100)
                          );
                          const segColor =
                            hop.status === 'blocked'
                              ? 'bg-red-500 dark:bg-red-500'
                              : hop.status === 'warning'
                                ? 'bg-amber-500 dark:bg-amber-500'
                                : idx === selectedHopIndex
                                  ? 'bg-blue-700 dark:bg-blue-500'
                                  : 'bg-emerald-600/80 dark:bg-emerald-500/75';
                          return (
                            <button
                              key={hop.id}
                              type="button"
                              onClick={() => setSelectedHopIndex(idx)}
                              style={{ width: `${pct}%` }}
                              title={`${hop.stage}: ${hop.durationMs} ms`}
                              aria-label={`${hop.stage} duration ${hop.durationMs} milliseconds`}
                              className={`h-full transition-opacity hover:opacity-85 cursor-pointer ${segColor}`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Selected Stage Telemetry Details */}
                    {activeTracePipeline.hops[selectedHopIndex] && (
                      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            Stage {selectedHopIndex + 1} Telemetry:{' '}
                            {activeTracePipeline.hops[selectedHopIndex].stage}
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              {' '}
                              · {activeTracePipeline.hops[selectedHopIndex].component}
                            </span>
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            Duration: {activeTracePipeline.hops[selectedHopIndex].durationMs} ms ·
                            Offset: +{activeTracePipeline.hops[selectedHopIndex].offsetMs} ms
                          </span>
                        </div>

                        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                          {activeTracePipeline.hops[selectedHopIndex].details.map((item) => (
                            <div
                              key={item.label}
                              className="p-2.5 rounded border border-slate-100 dark:border-slate-800/90 bg-slate-50/50 dark:bg-slate-900/40"
                            >
                              <dt className="text-[11px] text-slate-500 dark:text-slate-400">
                                {item.label}
                              </dt>
                              <dd className="font-mono text-slate-900 dark:text-slate-100 mt-0.5 break-all">
                                {item.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Message Trace Events Table */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 pl-5 pr-3 font-medium">Time</th>
                      <th className="py-2.5 px-3 font-medium">Envelope &amp; Subject</th>
                      <th className="py-2.5 px-3 font-medium">Auth (SPF/DKIM/DMARC)</th>
                      <th className="py-2.5 px-3 font-medium">TLS / Latency</th>
                      <th className="py-2.5 px-3 font-medium">Disposition</th>
                      <th className="py-2.5 pl-3 pr-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredTraces.map((tr) => {
                      const isRowSelected = activeTrace?.id === tr.id;
                      return (
                        <tr
                          key={tr.id}
                          onClick={() => setSelectedTraceId(tr.id)}
                          className={`cursor-pointer transition-colors ${
                            isRowSelected
                              ? 'bg-blue-50/60 dark:bg-blue-950/30'
                              : 'hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
                          }`}
                        >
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
                            <span
                              className={
                                tr.spf === 'pass'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }
                            >
                              {tr.spf}
                            </span>
                            {' / '}
                            <span
                              className={
                                tr.dkim === 'pass'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }
                            >
                              {tr.dkim}
                            </span>
                            {' / '}
                            <span
                              className={
                                tr.dmarc === 'pass'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }
                            >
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
                          <td
                            className="py-3 pl-3 pr-5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => setSelectedTraceId(tr.id)}
                                className={`font-medium hover:underline cursor-pointer ${
                                  isRowSelected
                                    ? 'text-blue-700 dark:text-blue-400 font-semibold'
                                    : 'text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                {isRowSelected ? 'Inspecting' : 'Inspect Flow'}
                              </button>
                              {tr.status === 'Quarantined' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onReleaseQuarantine(tenant.id, tr)}
                                    className="text-blue-700 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                                  >
                                    Release
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onPurgeQuarantine(tenant.id, tr.id)}
                                    className="text-red-700 dark:text-red-400 font-medium hover:underline cursor-pointer"
                                  >
                                    Purge
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredTraces.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 px-5 text-center text-xs text-slate-500 dark:text-slate-400"
                        >
                          No message traces match the current search or status filter.
                        </td>
                      </tr>
                    )}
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
                      {tenant.auditLogs.map((log, idx) => (
                        <tr key={`${log.id}-${idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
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

          {/* TAB 7: EMAIL JOURNALING */}
          {activeTab === 'journaling' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                    Compliance Email Journaling (MTA BCC Archiving)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Automatically fork immutable BCC envelope copies of inbound and outbound SMTP
                    traffic to a designated WORM compliance mailbox for SEC 17a-4, FINRA, and eDiscovery
                    auditing.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSendTestJournal(tenant.id)}
                  disabled={!tenant.journaling.enabled || !tenant.journaling.destinationEmail}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Test Journal Envelope
                </button>
              </div>

              {/* 3-Column Journaling Summary Strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 dark:border-slate-800 rounded-lg divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-950">
                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Journaling Pipeline
                  </div>
                  <div
                    className={`mt-2 text-lg font-semibold ${
                      tenant.journaling.enabled
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {tenant.journaling.enabled ? 'Enforced' : 'Disabled'}
                  </div>
                  <div className="mt-1 text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                    {tenant.journaling.destinationEmail || 'No destination mailbox configured'}
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Journaled Envelopes (Tenant Total)
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                    {tenant.journaling.totalJournaledCount.toLocaleString()}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Scope:{' '}
                    {tenant.journaling.scope === 'all'
                      ? 'All Inbound & Outbound'
                      : tenant.journaling.scope === 'inbound'
                        ? 'Inbound Only'
                        : tenant.journaling.scope === 'outbound'
                          ? 'Outbound Only'
                          : 'External Traffic Only'}
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    WORM Immutability &amp; Format
                  </div>
                  <div className="mt-2 text-lg font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
                    {tenant.journaling.wormRetentionYears} Years Object Lock
                  </div>
                  <div className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    {tenant.journaling.envelopeFormat}
                  </div>
                </div>
              </div>

              {/* Journaling Configuration Form */}
              <form
                onSubmit={handleSaveJournaling}
                className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950 overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-900/50">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <MailCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    Journaling Rule Configuration
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={jEnabled}
                      onChange={(e) => setJEnabled(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    Enable Automatic Compliance BCC
                  </label>
                </div>

                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
                  <div className="md:col-span-2">
                    <label
                      htmlFor="journal-dest-email"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Destination Compliance Mailbox (BCC Target)
                    </label>
                    <input
                      id="journal-dest-email"
                      type="email"
                      value={jDestEmail}
                      onChange={(e) => setJDestEmail(e.target.value)}
                      placeholder={`journal-vault@${primaryDomain}`}
                      className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Postfix <span className="font-mono">always_bcc</span> / Milter envelope fork
                      delivers an unmodified copy including original <span className="font-mono">RCPT TO</span>{' '}
                      recipients and BCC headers to this archive address.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="journal-scope"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Traffic Capture Scope
                    </label>
                    <select
                      id="journal-scope"
                      value={jScope}
                      onChange={(e) =>
                        setJScope(e.target.value as JournalingConfig['scope'])
                      }
                      className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="all">All Inbound, Outbound &amp; Internal</option>
                      <option value="external_only">External Inbound &amp; Outbound Only</option>
                      <option value="inbound">Inbound Traffic Only</option>
                      <option value="outbound">Outbound Traffic Only</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="journal-format"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      Envelope Wrapping Format
                    </label>
                    <select
                      id="journal-format"
                      value={jEnvelopeFormat}
                      onChange={(e) =>
                        setJEnvelopeFormat(
                          e.target.value as JournalingConfig['envelopeFormat']
                        )
                      }
                      className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value="RFC 5322 + X-Envelope-BCC">RFC 5322 + X-Envelope-BCC</option>
                      <option value="S/MIME Encrypted Envelope">S/MIME Encrypted Envelope</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="journal-retention"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      WORM Retention Lock Duration
                    </label>
                    <select
                      id="journal-retention"
                      value={jRetentionYears}
                      onChange={(e) => setJRetentionYears(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      <option value={1}>1 Year (Operational Audit)</option>
                      <option value={3}>3 Years (SOC 2 Standard)</option>
                      <option value={5}>5 Years (GDPR / ISO 27001)</option>
                      <option value={7}>7 Years (SEC 17a-4 / FINRA)</option>
                      <option value={10}>10 Years (Healthcare / Sovereign)</option>
                    </select>
                  </div>

                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jIncludeAttachments}
                        onChange={(e) => setJIncludeAttachments(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      Archive full raw MIME attachments &amp; SHA-256 digests
                    </label>
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    All policy changes are written to the immutable Tenant Audit Trail.
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save Journaling Policy
                  </button>
                </div>
              </form>

              {/* Live Compliance Journal Stream Table */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-950">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Recent Compliance Journal Copies
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Live envelope receipts captured from outbound messages, replies, and quarantine
                      releases.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Showing {tenant.journaling.recentCopies.length} latest
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 font-medium">
                        <th className="py-2.5 px-4">UTC Timestamp</th>
                        <th className="py-2.5 px-4">Direction</th>
                        <th className="py-2.5 px-4">Original Traffic &amp; Subject</th>
                        <th className="py-2.5 px-4">BCC Destination</th>
                        <th className="py-2.5 px-4">SHA-256 Digest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {tenant.journaling.recentCopies.map((copy) => (
                        <tr
                          key={copy.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                        >
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {copy.timestamp}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {copy.direction}
                          </td>
                          <td className="py-3 px-4 max-w-md">
                            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              {copy.subject}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {copy.sender} → {copy.recipient}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-blue-700 dark:text-blue-400 whitespace-nowrap">
                            {copy.journaledTo}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {copy.sha256}
                          </td>
                        </tr>
                      ))}
                      {tenant.journaling.recentCopies.length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400"
                          >
                            No journal copies recorded for this tenant yet. Enable journaling above
                            and send a message or trigger a test envelope.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: MAILBOX RETENTION & AUTO-DELETION POLICIES */}
          {activeTab === 'retention' && (() => {
            const activeCount = tenant.retentionPolicies.filter((p) => p.enabled).length;
            const legalHoldCount = tenant.users.filter((u) => u.status === 'Legal Hold').length;
            const totalPurged = tenant.retentionPolicies.reduce(
              (acc, p) => acc + p.messagesPurgedCount,
              0
            );
            const activePolicies = tenant.retentionPolicies.filter((p) => p.enabled);
            const shortestPolicy =
              activePolicies.length > 0
                ? activePolicies.reduce((min, p) =>
                    p.retentionDays < min.retentionDays ? p : min
                  )
                : null;

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                      Mailbox Retention &amp; Auto-Deletion Policies
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Define age-based lifecycle rules to automatically purge, soft-delete, or
                      cold-archive messages per tenant while protecting mailboxes under active Legal
                      Hold.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRunRetentionSweep(tenant.id)}
                      disabled={activeCount === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Run Retention Sweep
                    </button>
                    <button
                      type="button"
                      onClick={openAddRetentionModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New Retention Policy
                    </button>
                  </div>
                </div>

                {/* 3-Column Retention Summary Strip */}
                <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-200 dark:border-slate-800 rounded-lg divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-950">
                  <div className="p-5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Enforced Lifecycle Rules
                    </div>
                    <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {activeCount} / {tenant.retentionPolicies.length}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Daily Dovecot expunge worker at 04:00 UTC
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Shortest Active Expiration Window
                    </div>
                    <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {shortestPolicy ? `${shortestPolicy.retentionDays} days` : 'None'}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {shortestPolicy
                        ? `${shortestPolicy.targetFolder} · ${shortestPolicy.action}`
                        : 'Enable a policy to enforce age-based cleanup'}
                    </div>
                  </div>

                  <div className="p-5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Cumulative Messages Processed
                    </div>
                    <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {totalPurged.toLocaleString()}
                    </div>
                    <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                      {legalHoldCount} Legal Hold{' '}
                      {legalHoldCount === 1 ? 'custodian' : 'custodians'} exempted
                    </div>
                  </div>
                </div>

                {/* Retention Policies Table */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-5 pr-3 font-medium">Policy Rule</th>
                        <th className="py-2.5 px-3 font-medium">Target &amp; Scope</th>
                        <th className="py-2.5 px-3 font-medium">Age Threshold</th>
                        <th className="py-2.5 px-3 font-medium">Action &amp; Hold Guard</th>
                        <th className="py-2.5 px-3 font-medium">Last Sweep / Purged</th>
                        <th className="py-2.5 px-3 font-medium">State</th>
                        <th className="py-2.5 pl-3 pr-5 font-medium text-right">Manage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {tenant.retentionPolicies.map((pol) => (
                        <tr
                          key={pol.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                        >
                          <td className="py-3.5 pl-5 pr-3 max-w-xs">
                            <div className="font-semibold text-slate-950 dark:text-white">
                              {pol.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                              {pol.description}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {pol.targetFolder}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {pol.scopeTarget}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {formatRetentionDays(pol.retentionDays)}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div
                              className={
                                pol.action === 'Permanent Purge'
                                  ? 'font-medium text-red-700 dark:text-red-400'
                                  : pol.action === 'Soft Delete (Trash)'
                                    ? 'font-medium text-amber-700 dark:text-amber-400'
                                    : 'font-medium text-blue-700 dark:text-blue-400'
                              }
                            >
                              {pol.action}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {pol.respectLegalHold
                                ? 'Legal Hold protected'
                                : 'Overrides Legal Hold'}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            <div className="text-slate-700 dark:text-slate-300">
                              {pol.lastRunAt}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {pol.messagesPurgedCount.toLocaleString()} acted ·{' '}
                              {pol.messagesEvaluated.toLocaleString()} scanned
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={pol.enabled}
                              onClick={() => onToggleRetentionPolicy(tenant.id, pol.id)}
                              className={`px-2.5 py-1 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                                pol.enabled
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {pol.enabled ? 'Enforced' : 'Paused'}
                            </button>
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap space-x-2.5">
                            <button
                              type="button"
                              onClick={() => openEditRetentionModal(pol)}
                              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white font-medium cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRetentionPolicy(tenant.id, pol.id)}
                              className="text-red-700 dark:text-red-400 hover:underline font-medium cursor-pointer"
                              aria-label={`Delete ${pol.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {tenant.retentionPolicies.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            className="py-8 px-5 text-center text-xs text-slate-500 dark:text-slate-400"
                          >
                            No retention policies configured for {tenant.name}. Create a rule to
                            automate age-based mailbox deletion or archival.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* TAB: AUTHENTICATION PROVIDERS (OAUTH2 / OIDC SSO) */}
          {activeTab === 'authProviders' && (
            <AuthProvidersSection
              tenant={tenant}
              onAddAuthProvider={onAddAuthProvider}
              onUpdateAuthProvider={onUpdateAuthProvider}
              onToggleAuthProvider={onToggleAuthProvider}
              onSetDefaultAuthProvider={onSetDefaultAuthProvider}
              onDeleteAuthProvider={onDeleteAuthProvider}
              onTestAuthProvider={onTestAuthProvider}
              onNotify={onNotify}
            />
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
                AlphaNova automatically generates 2048-bit RSA DKIM keys in KMS alongside MX, SPF,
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Provision New Mailbox"
        >
          <form
            onSubmit={handleProvisionSubmit}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Provision Enterprise Mailbox
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Configure identity, domain aliases, storage quota, client protocols, and security onboarding
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowProvisionModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
              {/* Section 1: Identity, Gender & Primary Address */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Identity, Gender &amp; Addressing
                  </div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    <Avatar
                      name={newUserName.trim() || 'Devon Patel'}
                      gender={
                        newUserGenderTouched
                          ? newUserGender
                          : inferGenderFromName(newUserName.trim() || 'Devon Patel')
                      }
                      size="sm"
                    />
                    <div className="text-[11px] leading-tight">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        Live Avatar Preview
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {newUserName.trim() || 'Devon Patel'} ·{' '}
                        {newUserGenderTouched
                          ? newUserGender
                          : inferGenderFromName(newUserName.trim() || 'Devon Patel')}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newUserName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewUserName(val);
                        if (!newUserGenderTouched && val.trim()) {
                          setNewUserGender(inferGenderFromName(val));
                        }
                      }}
                      placeholder="Devon Patel"
                      className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Gender
                    </label>
                    <select
                      aria-label="Select user gender"
                      value={
                        newUserGenderTouched
                          ? newUserGender
                          : inferGenderFromName(newUserName.trim() || 'Devon Patel', newUserGender)
                      }
                      onChange={(e) => {
                        setNewUserGender(e.target.value as UserGender);
                        setNewUserGenderTouched(true);
                      }}
                      className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {USER_GENDER_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Job Title
                    </label>
                    <input
                      type="text"
                      value={newUserTitle}
                      onChange={(e) => setNewUserTitle(e.target.value)}
                      placeholder="Staff Security Engineer"
                      className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Primary Email Address
                    </label>
                    <div className="flex items-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                      <input
                        type="text"
                        required
                        value={newUserLocalPart}
                        onChange={(e) => setNewUserLocalPart(e.target.value)}
                        placeholder="devon.patel"
                        className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                      />
                      <select
                        aria-label="Select domain"
                        value={newUserDomain || primaryDomain}
                        onChange={(e) => setNewUserDomain(e.target.value)}
                        className="px-2.5 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-l border-slate-200 dark:border-slate-700 focus:outline-none"
                      >
                        {accessibleDomains.map((dom) => (
                          <option key={dom.id} value={dom.domain}>
                            @{dom.domain}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Email Aliases (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={newUserAliases}
                      onChange={(e) => setNewUserAliases(e.target.value)}
                      placeholder="d.patel, security-oncall"
                      className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Organizational Directory */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Directory &amp; Reporting
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Office / Location
                    </label>
                    <input
                      type="text"
                      value={newUserLocation}
                      onChange={(e) => setNewUserLocation(e.target.value)}
                      placeholder="San Francisco HQ"
                      className="w-full px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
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
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Manager Email (optional)
                    </label>
                    <input
                      type="email"
                      value={newUserManager}
                      onChange={(e) => setNewUserManager(e.target.value)}
                      placeholder={`claire.vance@${primaryDomain}`}
                      className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      External Recovery Email (optional)
                    </label>
                    <input
                      type="email"
                      value={newUserRecoveryEmail}
                      onChange={(e) => setNewUserRecoveryEmail(e.target.value)}
                      placeholder="devon.patel.personal@example.com"
                      className="w-full px-3 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Storage, Governance & Security */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Mailbox Storage, MFA &amp; Compliance
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Quota Limit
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
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Storage Tier
                    </label>
                    <select
                      value={newUserStorageTier}
                      onChange={(e) =>
                        setNewUserStorageTier(
                          e.target.value as NonNullable<ManagedUser['storageTier']>
                        )
                      }
                      className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Standard SSD">Standard SSD</option>
                      <option value="Sovereign Encrypted">Sovereign Encrypted</option>
                      <option value="Archive Cold">Archive Cold</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      MFA Policy
                    </label>
                    <select
                      value={newUserMfa}
                      onChange={(e) =>
                        setNewUserMfa(e.target.value as ManagedUser['mfaMethod'])
                      }
                      className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Passkey / FIDO2">Passkey / FIDO2</option>
                      <option value="TOTP App">TOTP App</option>
                      <option value="Enrolling">Enrolling on First Login</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Initial Status
                    </label>
                    <select
                      value={newUserStatus}
                      onChange={(e) =>
                        setNewUserStatus(e.target.value as 'Active' | 'Legal Hold')
                      }
                      className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Active">Active</option>
                      <option value="Legal Hold">Active (Legal Hold)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Retention Policy Assignment
                  </label>
                  <select
                    value={newUserRetentionLabel}
                    onChange={(e) => setNewUserRetentionLabel(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Tenant Default">Tenant Default Retention</option>
                    {tenant.retentionPolicies.map((pol) => (
                      <option key={pol.id} value={pol.name}>
                        {pol.name} ({pol.retentionDays}d)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Allowed Mail Protocols */}
                <div>
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Enabled Client Protocols
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
                    {(
                      ['Webmail', 'IMAP', 'ActiveSync', 'SMTP Auth', 'POP3'] as const
                    ).map((proto) => (
                      <label key={proto} className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newUserProtocols.includes(proto)}
                          onChange={() => toggleNewUserProtocol(proto)}
                          className="rounded border-slate-300 dark:border-slate-700"
                        />
                        <span>{proto}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Onboarding Options */}
                <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-700 dark:text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUserSendInvite}
                      onChange={(e) => setNewUserSendInvite(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    Send welcome onboarding invite &amp; setup guide
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUserForceReset}
                      onChange={(e) => setNewUserForceReset(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    Require password &amp; MFA enrollment on first sign-in
                  </label>
                </div>

                {/* Section 4: Attachment Size Limit & Document Classification (Basic DLP Norms) */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <Shield className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      Attachment Size Cap &amp; Document Classification (Basic DLP Norms)
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {canManageDlpNorms
                        ? `Authority: ${currentUserRole}`
                        : 'Read-only (Tenant Admin / Super Admin required)'}
                    </span>
                  </div>

                  {!canManageDlpNorms && (
                    <div className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded px-3 py-2">
                      Your active role ({currentUserRole}) cannot customize DLP limits. Tenant defaults (25 MB · Internal · Warn External) will be applied.
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Max Attachment Size (MB)
                      </label>
                      <select
                        aria-label="Max attachment size in MB"
                        disabled={!canManageDlpNorms}
                        value={newUserMaxAttachmentMb}
                        onChange={(e) => setNewUserMaxAttachmentMb(Number(e.target.value))}
                        className="w-full px-2.5 py-2 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                      >
                        {MAX_ATTACHMENT_PRESET_MB.map((mb) => (
                          <option key={mb} value={mb}>
                            {mb} MB
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Default Document Classification
                      </label>
                      <select
                        disabled={!canManageDlpNorms}
                        value={newUserDefaultClassification}
                        onChange={(e) =>
                          handleSelectNewDefaultClassification(
                            e.target.value as DocumentClassificationLevel
                          )
                        }
                        className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                      >
                        {DOCUMENT_CLASSIFICATION_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {level}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        External Sharing DLP Action
                      </label>
                      <select
                        disabled={!canManageDlpNorms}
                        value={newUserExternalShareAction}
                        onChange={(e) =>
                          setNewUserExternalShareAction(e.target.value as DlpEnforcementMode)
                        }
                        className="w-full px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
                      >
                        {DLP_ENFORCEMENT_MODES.map((mode) => (
                          <option key={mode} value={mode}>
                            {mode}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Permitted Document Classifications for Outbound Mail
                    </span>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
                      {DOCUMENT_CLASSIFICATION_LEVELS.map((level) => {
                        const isDefault = level === newUserDefaultClassification;
                        return (
                          <label
                            key={level}
                            className="inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              disabled={!canManageDlpNorms || isDefault}
                              checked={newUserAllowedClassifications.includes(level)}
                              onChange={() => toggleNewUserClassification(level)}
                              className="rounded border-slate-300 dark:border-slate-700"
                            />
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[11px] font-medium ${getClassificationBadgeClasses(
                                level
                              )}`}
                            >
                              {level}
                              {isDefault ? ' (Default)' : ''}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 pt-0.5 text-xs text-slate-700 dark:text-slate-300">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canManageDlpNorms}
                        checked={newUserRequireClassification}
                        onChange={(e) => setNewUserRequireClassification(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      Require classification label on every outbound email
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canManageDlpNorms}
                        checked={newUserBlockSensitiveKeywords}
                        onChange={(e) => setNewUserBlockSensitiveKeywords(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      Scan subject, body &amp; attachment names for basic DLP secrets (SSN/card/API keys)
                    </label>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Newly provisioned accounts are automatically initialized on the server with the workspace default password (salted per-user scrypt hash).
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Seat {tenant.seatsUsed + 1} of {tenant.seatsAllocated} · Region {tenant.region}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowProvisionModal(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer whitespace-nowrap"
                >
                  Provision Account
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Edit Existing Mailbox Features & DLP Modal */}
      {editingMailboxUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Existing Mailbox Features"
        >
          <form
            onSubmit={handleSaveEditedMailbox}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Edit Existing Mailbox Features
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  {editingMailboxUser.email} · Role: {editingMailboxUser.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMailboxUser(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close Edit Mailbox modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Identity, Gender & Aliases */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">
                    Identity, Gender, Aliases &amp; Directory
                  </div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                    <Avatar
                      name={editMbName.trim() || editingMailboxUser.name}
                      gender={editMbGender}
                      size="sm"
                    />
                    <div className="text-[11px] leading-tight">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        Mailbox Avatar
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {editMbName.trim() || editingMailboxUser.name} · {editMbGender}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      value={editMbName}
                      onChange={(e) => setEditMbName(e.target.value)}
                      className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Gender
                    </label>
                    <select
                      aria-label="Edit user gender"
                      value={editMbGender}
                      onChange={(e) => setEditMbGender(e.target.value as UserGender)}
                      className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {USER_GENDER_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Job Title
                    </label>
                    <input
                      type="text"
                      value={editMbTitle}
                      onChange={(e) => setEditMbTitle(e.target.value)}
                      placeholder="Principal Engineer"
                      className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Department / OU
                    </label>
                    <input
                      type="text"
                      value={editMbDept}
                      onChange={(e) => setEditMbDept(e.target.value)}
                      className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Email Aliases (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={editMbAliases}
                      onChange={(e) => setEditMbAliases(e.target.value)}
                      placeholder="alias1, alias2@domain.com"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Office Location
                    </label>
                    <input
                      type="text"
                      value={editMbLocation}
                      onChange={(e) => setEditMbLocation(e.target.value)}
                      placeholder="San Francisco HQ"
                      className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Manager Email
                    </label>
                    <input
                      type="email"
                      value={editMbManager}
                      onChange={(e) => setEditMbManager(e.target.value)}
                      placeholder={`manager@${primaryDomain}`}
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Recovery Email
                    </label>
                    <input
                      type="email"
                      value={editMbRecoveryEmail}
                      onChange={(e) => setEditMbRecoveryEmail(e.target.value)}
                      placeholder="recovery@example.com"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Storage, Quota, MFA & Client Protocols */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  Storage, Protocols &amp; Security State
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Mailbox Quota (GB)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={2000}
                      value={editMbQuota}
                      onChange={(e) => setEditMbQuota(Number(e.target.value))}
                      className="w-full px-3 py-2 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Storage Tier
                    </label>
                    <select
                      value={editMbStorageTier}
                      onChange={(e) => setEditMbStorageTier(e.target.value as MailboxStorageTier)}
                      className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Standard SSD">Standard SSD</option>
                      <option value="Sovereign Encrypted">Sovereign Encrypted</option>
                      <option value="Archive Cold">Archive Cold</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Retention Label
                    </label>
                    <select
                      value={editMbRetentionLabel}
                      onChange={(e) => setEditMbRetentionLabel(e.target.value)}
                      className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Tenant Default">Tenant Default</option>
                      <option value="7-Year SEC/FINRA WORM">7-Year SEC/FINRA WORM</option>
                      <option value="3-Year Corporate">3-Year Corporate</option>
                      <option value="90-Day Ephemeral">90-Day Ephemeral</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      MFA Enforcement
                    </label>
                    <select
                      value={editMbMfa}
                      onChange={(e) => setEditMbMfa(e.target.value as ManagedUser['mfaMethod'])}
                      className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Passkey / FIDO2">Passkey / FIDO2</option>
                      <option value="TOTP App">TOTP App</option>
                      <option value="Enrolling">Enrolling</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Account State
                    </label>
                    <select
                      value={editMbStatus}
                      onChange={(e) => setEditMbStatus(e.target.value as ManagedUser['status'])}
                      className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      <option value="Active">Active</option>
                      <option value="Legal Hold">Legal Hold</option>
                      <option value="Suspended">Suspended</option>
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Enabled Mail Client Protocols
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-slate-300">
                    {(['Webmail', 'IMAP', 'ActiveSync', 'SMTP Auth', 'POP3'] as MailboxProtocolOption[]).map(
                      (proto) => (
                        <label key={proto} className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editMbProtocols.includes(proto)}
                            onChange={() => toggleEditMbProtocol(proto)}
                            className="rounded border-slate-300 dark:border-slate-700"
                          />
                          <span>{proto}</span>
                        </label>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Attachment Cap & Basic DLP Norms */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  Attachment Limit &amp; Document Classification (Basic DLP Norms)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Max Attachment Size (MB)
                    </label>
                    <select
                      aria-label="Edit max attachment size in MB"
                      value={editMaxAttachmentMb}
                      onChange={(e) => setEditMaxAttachmentMb(Number(e.target.value))}
                      className="w-full px-2.5 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {MAX_ATTACHMENT_PRESET_MB.map((mb) => (
                        <option key={mb} value={mb}>
                          {mb} MB
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Default Classification
                    </label>
                    <select
                      value={editDefaultClassification}
                      onChange={(e) =>
                        handleSelectEditDefaultClassification(
                          e.target.value as DocumentClassificationLevel
                        )
                      }
                      className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {DOCUMENT_CLASSIFICATION_LEVELS.map((level) => (
                        <option key={level} value={level}>
                          {level}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      External Sharing Policy
                    </label>
                    <select
                      value={editExternalShareAction}
                      onChange={(e) =>
                        setEditExternalShareAction(e.target.value as DlpEnforcementMode)
                      }
                      className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    >
                      {DLP_ENFORCEMENT_MODES.map((mode) => (
                        <option key={mode} value={mode}>
                          {mode}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Permitted Document Classification Levels
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    {DOCUMENT_CLASSIFICATION_LEVELS.map((level) => {
                      const isDefault = level === editDefaultClassification;
                      return (
                        <label
                          key={level}
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            disabled={isDefault}
                            checked={editAllowedClassifications.includes(level)}
                            onChange={() => toggleEditClassification(level)}
                            className="rounded border-slate-300 dark:border-slate-700"
                          />
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[11px] font-medium ${getClassificationBadgeClasses(
                              level
                            )}`}
                          >
                            {level}
                            {isDefault ? ' (Default)' : ''}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-1 text-slate-700 dark:text-slate-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editRequireClassification}
                      onChange={(e) => setEditRequireClassification(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    Require a document classification label before sending outbound mail
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editBlockSensitiveKeywords}
                      onChange={(e) => setEditBlockSensitiveKeywords(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    Scan outbound subject, body &amp; attachment filenames for basic DLP patterns (SSN, card numbers, private keys, API tokens)
                  </label>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                Changes apply immediately · Authority: {currentUserRole}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMailboxUser(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer whitespace-nowrap"
                >
                  Save Mailbox Changes
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Edit User-Wise RBAC & Strict Domain / DNS Isolation Modal */}
      {editingRbacUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Edit User-Wise RBAC & Domain Access"
        >
          <form
            onSubmit={handleSaveUserRbac}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Edit User-Wise RBAC &amp; Domain / DNS Access Isolation
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  {editingRbacUser.name} · {editingRbacUser.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRbacUser(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close RBAC modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {/* Role, Mailbox State & DNS Access Level */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Assigned RBAC Role
                  </label>
                  <select
                    value={rbacEditRole}
                    onChange={(e) => handleRbacRoleSelect(e.target.value as MailboxUserRole)}
                    className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Member">Member (Standard Mailbox User)</option>
                    <option value="Security Auditor">Security Auditor (Trace &amp; Quarantine)</option>
                    <option value="Tenant Admin">Tenant Admin (Domain-Scoped Admin)</option>
                    {isSuperAdmin && (
                      <option value="Super Admin">Super Admin (Global Platform)</option>
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="rbac-mailbox-state"
                    className="block font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Mailbox State
                  </label>
                  <select
                    id="rbac-mailbox-state"
                    aria-label="Mailbox state"
                    value={rbacEditStatus}
                    onChange={(e) =>
                      setRbacEditStatus(e.target.value as ManagedUser['status'])
                    }
                    className={`w-full px-2.5 py-2 rounded border font-medium bg-white dark:bg-slate-950 ${
                      rbacEditStatus === 'Active'
                        ? 'border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                        : rbacEditStatus === 'Legal Hold'
                          ? 'border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                          : 'border-red-300 dark:border-red-800 text-red-800 dark:text-red-300'
                    }`}
                  >
                    <option value="Active">Active (Normal Access)</option>
                    <option value="Legal Hold">Legal Hold (Immutable Archive)</option>
                    <option value="Suspended">Suspended (Access Blocked)</option>
                  </select>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    {rbacEditStatus === 'Active'
                      ? 'Full login and mail transport permitted.'
                      : rbacEditStatus === 'Legal Hold'
                        ? 'Retention purges blocked; immutable legal preservation.'
                        : 'Immediate sign-in and IMAP/SMTP transport block.'}
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    DNS Zone Access Level
                  </label>
                  <select
                    value={rbacEditDnsLevel}
                    onChange={(e) => setRbacEditDnsLevel(e.target.value as DnsAccessLevel)}
                    className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {DNS_ACCESS_LEVEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Strict Domain / DNS Isolation Selection */}
              <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                      Authorized Domain(s) / DNS Zones (Strict Isolation)
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      This user can ONLY view, verify, or manage the checked domain(s) below and shall NOT be able to access any other domain.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const ownDom = extractDomainFromEmail(editingRbacUser.email);
                        const match = accessibleDomains.find(
                          (d) => d.domain.toLowerCase() === ownDom
                        );
                        setRbacEditAllowAll(false);
                        setRbacEditAllowedDomains(match ? [match.domain.toLowerCase()] : []);
                      }}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Own Domain Only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRbacEditAllowAll(isSuperAdmin && rbacEditRole === 'Super Admin');
                        setRbacEditAllowedDomains(
                          accessibleDomains.map((d) => d.domain.toLowerCase())
                        );
                      }}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      All Assignable
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRbacEditAllowAll(false);
                        setRbacEditAllowedDomains([]);
                        setRbacEditDnsLevel('none');
                      }}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      None
                    </button>
                  </div>
                </div>

                {isSuperAdmin && rbacEditRole === 'Super Admin' && (
                  <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rbacEditAllowAll}
                      onChange={(e) => {
                        setRbacEditAllowAll(e.target.checked);
                        if (e.target.checked) {
                          setRbacEditAllowedDomains(
                            accessibleDomains.map((d) => d.domain.toLowerCase())
                          );
                        }
                      }}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    <span>Allow unrestricted access across all current &amp; future tenant domains (Super Admin only)</span>
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {accessibleDomains.map((dom) => {
                    const domLower = dom.domain.toLowerCase();
                    const checked = rbacEditAllowAll || rbacEditAllowedDomains.includes(domLower);
                    return (
                      <label
                        key={dom.id}
                        className={`flex items-start gap-2.5 p-2.5 rounded border transition-colors cursor-pointer ${
                          checked
                            ? 'border-blue-600/70 bg-blue-50/70 dark:border-blue-500/70 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRbacDomain(domLower)}
                          className="mt-0.5 rounded border-slate-300 dark:border-slate-700"
                        />
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {dom.domain}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {dom.isPrimary ? 'Primary Domain' : 'Secondary Zone'} ·{' '}
                            {dom.status === 'verified' ? 'DNS Verified' : 'DNS Pending'} ·{' '}
                            {dom.records.length} records
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Granular Module Permissions */}
              <div className="space-y-2.5">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  Granular Administrative RBAC Permissions
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RBAC_PERMISSION_CATALOG.map((perm) => {
                    const checked = rbacEditPermissions.includes(perm.id);
                    return (
                      <label
                        key={perm.id}
                        className={`flex items-start gap-2 p-2.5 rounded border cursor-pointer transition-colors ${
                          checked
                            ? 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60'
                            : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-950'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRbacPermission(perm.id)}
                          className="mt-0.5 rounded border-slate-300 dark:border-slate-700"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {perm.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            {perm.description}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {rbacEditAllowAll
                  ? 'All tenant domains'
                  : `${rbacEditAllowedDomains.length} domain(s) allowed · strict isolation`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRbacUser(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer whitespace-nowrap"
                >
                  Save RBAC &amp; Domain Scope
                </button>
              </div>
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

      {/* Create / Edit Retention Policy Modal */}
      {showRetentionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingRetention ? 'Edit Retention Policy' : 'Create Retention Policy'}
        >
          <form
            onSubmit={handleRetentionSubmit}
            className="w-full max-w-lg rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {editingRetention
                  ? 'Edit Mailbox Retention Policy'
                  : 'Create Mailbox Retention Policy'}
              </h2>
              <button
                type="button"
                onClick={() => setShowRetentionModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Policy Name
                </label>
                <input
                  type="text"
                  required
                  value={retName}
                  onChange={(e) => setRetName(e.target.value)}
                  placeholder="e.g. Sent Items 2-Year Auto-Purge"
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Compliance Rationale / Description
                </label>
                <input
                  type="text"
                  value={retDesc}
                  onChange={(e) => setRetDesc(e.target.value)}
                  placeholder="Automatically expunge messages once retention threshold expires."
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Mailbox Folder
                  </label>
                  <select
                    value={retFolder}
                    onChange={(e) => setRetFolder(e.target.value as RetentionTargetFolder)}
                    className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="All Mailboxes">All Mailboxes (Entire Store)</option>
                    <option value="Inbox">Inbox</option>
                    <option value="Sent">Sent</option>
                    <option value="Archive">Archive</option>
                    <option value="Spam">Spam</option>
                    <option value="Trash">Trash</option>
                    <option value="Custom Folders">Custom Folders</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Lifecycle Action
                  </label>
                  <select
                    value={retAction}
                    onChange={(e) => setRetAction(e.target.value as RetentionAction)}
                    className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="Permanent Purge">Permanent Purge (Hard Delete)</option>
                    <option value="Soft Delete (Trash)">Soft Delete (Move to Trash)</option>
                    <option value="Archive to Cold S3">Archive to Cold S3 Storage</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-medium text-slate-700 dark:text-slate-300">
                    Message Age Threshold (Days)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[
                      { label: '30d', days: 30 },
                      { label: '90d', days: 90 },
                      { label: '1 yr', days: 365 },
                      { label: '3 yrs', days: 1095 },
                      { label: '7 yrs', days: 2555 },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        onClick={() => setRetDays(preset.days)}
                        className={`px-1.5 py-0.5 rounded font-mono text-[11px] border cursor-pointer ${
                          retDays === preset.days
                            ? 'border-blue-600 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  required
                  value={retDays}
                  onChange={(e) => setRetDays(Number(e.target.value))}
                  className="w-full px-3 py-2 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Mailbox Scope
                  </label>
                  <select
                    value={retScope}
                    onChange={(e) => setRetScope(e.target.value as RetentionScope)}
                    className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="All Mailboxes">All Tenant Mailboxes</option>
                    <option value="Department / OU">Department / OU</option>
                    <option value="Specific Mailboxes">Specific Mailboxes</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Group / Addresses
                  </label>
                  <input
                    type="text"
                    value={retScopeTarget}
                    onChange={(e) => setRetScopeTarget(e.target.value)}
                    placeholder={`All ${tenant.seatsUsed.toLocaleString()} Users`}
                    className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="pt-1 flex flex-col gap-2">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={retRespectHold}
                    onChange={(e) => setRetRespectHold(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Exempt mailboxes under active Legal Hold (recommended)
                </label>
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={retEnabled}
                    onChange={(e) => setRetEnabled(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Enforce policy immediately on next retention sweep
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setShowRetentionModal(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer"
              >
                {editingRetention ? 'Save Policy' : 'Create Policy'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
