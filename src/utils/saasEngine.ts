import {
  CustomDomain,
  DomainFeatureKey,
  SaasLicenseConfig,
  SaasLicensePlan,
  Tenant,
} from '../types';

export type DomainFeatureCategory =
  | 'Core Mail & AI'
  | 'Collaboration & Workspace'
  | 'Security & DLP'
  | 'Compliance & Archiving'
  | 'Governance & Administration'
  | 'Infrastructure & Protocols';

export const DOMAIN_FEATURE_CATEGORIES: DomainFeatureCategory[] = [
  'Core Mail & AI',
  'Collaboration & Workspace',
  'Security & DLP',
  'Compliance & Archiving',
  'Governance & Administration',
  'Infrastructure & Protocols',
];

export interface DomainFeatureDefinition {
  key: DomainFeatureKey;
  label: string;
  category: DomainFeatureCategory;
  moduleTag: string;
  description: string;
  recommendedPlan: SaasLicensePlan;
  isCore?: boolean;
}

export const DOMAIN_FEATURE_CATALOG: DomainFeatureDefinition[] = [
  // 1. Core Mail & AI
  {
    key: 'webmail_core_compose',
    label: 'Core Webmail, Rich HTML Compose & Templates',
    category: 'Core Mail & AI',
    moduleTag: 'Webmail',
    description:
      'Multi-pane reading view, rich HTML/plain compose, reusable email templates, pinning, flags, high importance, and thread muting.',
    recommendedPlan: 'Growth',
    isCore: true,
  },
  {
    key: 'ai_thread_summarize',
    label: 'Gemini AI Thread Summarization',
    category: 'Core Mail & AI',
    moduleTag: 'AI Summarize',
    description:
      'Server-side Gemini API analysis of thread message paragraphs to generate a 2-sentence executive summary snippet at the top of threads.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'ai_quick_category',
    label: 'Gemini AI Quick Category & Folder Triage',
    category: 'Core Mail & AI',
    moduleTag: 'AI Triage',
    description:
      'Automated AI inspection of sender domain and subject lines to recommend or create top-level mailbox folders.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'smart_folders_auto_classify',
    label: 'Smart Folders & Color-Coded Rule Engine',
    category: 'Core Mail & AI',
    moduleTag: 'Smart Folders',
    description:
      'Dynamic query-driven Smart Folders, automated mail rules, and distinct color-coded classification indicators in the message list.',
    recommendedPlan: 'Growth',
    isCore: true,
  },
  {
    key: 'scheduled_send_undo',
    label: 'Scheduled Send, Undo Send & Message Recall',
    category: 'Core Mail & AI',
    moduleTag: 'Delivery Control',
    description:
      'Queue outbound messages for future delivery, configurable 5–20s Undo Send window, and internal message recall with audit trail.',
    recommendedPlan: 'Growth',
    isCore: true,
  },
  {
    key: 'read_receipts_mdn',
    label: 'Read Receipts & Delivery Tracking (RFC 3798 MDN)',
    category: 'Core Mail & AI',
    moduleTag: 'Read Receipts',
    description:
      'Per-recipient read receipt tracking via RFC 3798 MDN, IMAP SEEN sync, and recipient response policies (Ask / Always / Never).',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'html_signatures_autoreply',
    label: 'HTML Email Signatures & Out-of-Office Auto-Reply',
    category: 'Core Mail & AI',
    moduleTag: 'Signatures & OOO',
    description:
      'Sanitized multi-profile HTML signatures and scheduled internal/external Out-of-Office automatic replies with calendar blocking.',
    recommendedPlan: 'Growth',
    isCore: true,
  },
  {
    key: 'offline_pwa_cache',
    label: 'Offline Service Worker Thread Cache & PWA',
    category: 'Core Mail & AI',
    moduleTag: 'Offline PWA',
    description:
      'Service worker caching of mailbox threads for offline reading, live header sync status indicator, and standalone PWA installation.',
    recommendedPlan: 'Growth',
    isCore: true,
  },

  // 2. Collaboration & Workspace
  {
    key: 'calendar_scheduling',
    label: 'Enterprise Calendar, Invites & ICS Sync',
    category: 'Collaboration & Workspace',
    moduleTag: 'Calendar',
    description:
      'Day/Week/Month/Agenda views, multi-calendar overlays, attendee RSVP management, recurring meetings, and ICS import/export.',
    recommendedPlan: 'Growth',
    isCore: true,
  },
  {
    key: 'resource_booking',
    label: 'Rooms, Boardrooms & Equipment Booking',
    category: 'Collaboration & Workspace',
    moduleTag: 'Resources',
    description:
      'Shared conference room, boardroom, vehicle, and equipment mailboxes with capacity limits and automated conflict detection.',
    recommendedPlan: 'Growth',
  },
  {
    key: 'contacts_directory_gal',
    label: 'Contacts, Global Address List (GAL) & VIP Triage',
    category: 'Collaboration & Workspace',
    moduleTag: 'Contacts',
    description:
      'Synchronized corporate directory, personal address book, VIP sender prioritization, and vCard/CSV contact management.',
    recommendedPlan: 'Growth',
    isCore: true,
  },
  {
    key: 'tasks_subtasks_reminders',
    label: 'Tasks, Sub-Tasks, Reminders & Mail-to-Task',
    category: 'Collaboration & Workspace',
    moduleTag: 'Tasks',
    description:
      'Actionable task boards with nested sub-tasks, custom categories, scheduled desktop/in-app reminders, and 1-click email-to-task conversion.',
    recommendedPlan: 'Growth',
    isCore: true,
  },

  // 3. Security & DLP
  {
    key: 'dlp_classification',
    label: 'Basic DLP, Mail Classification & Attachment Caps',
    category: 'Security & DLP',
    moduleTag: 'DLP Policy',
    description:
      'User-selectable mail classification (Public, Internal, Confidential, Restricted), external share controls, and per-mailbox attachment size limits.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'quarantine_spam_protection',
    label: 'Spam/Phishing Quarantine & Safe/Blocked Senders',
    category: 'Security & DLP',
    moduleTag: 'Threat Defense',
    description:
      'AI-assisted phishing & malware quarantine holding queue, admin release/purge workflows, and user safe/blocked sender lists.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'email_auth_spf_dkim_dmarc',
    label: 'SPF, DKIM, DMARC & Inbound Auth Inspector',
    category: 'Security & DLP',
    moduleTag: 'Email Auth',
    description:
      'Per-message cryptographic header verification (SPF, DKIM selector, DMARC policy, TLS cipher) and automated DKIM key rotation.',
    recommendedPlan: 'Growth',
    isCore: true,
  },
  {
    key: 'sso_oidc_auth',
    label: 'Enterprise SSO (OIDC / OAuth2 Federation)',
    category: 'Security & DLP',
    moduleTag: 'Auth Providers',
    description:
      'Federated identity integration with Microsoft Entra ID, Okta, Google Workspace, Keycloak, and custom OIDC with JIT provisioning.',
    recommendedPlan: 'Enterprise Business',
  },

  // 4. Compliance & Archiving
  {
    key: 'compliance_journaling',
    label: 'Compliance Journaling (WORM) & Legal Hold',
    category: 'Compliance & Archiving',
    moduleTag: 'Journaling',
    description:
      'Immutable RFC 5322 envelope journaling streams to external WORM vaults and instant litigation/legal hold preservation.',
    recommendedPlan: 'Enterprise Sovereign',
  },
  {
    key: 'retention_auto_purge',
    label: 'Retention Policies & Auto-Archive Sweeps',
    category: 'Compliance & Archiving',
    moduleTag: 'Retention',
    description:
      'Granular folder retention schedules, cold S3 Glacier archival, legal-hold exemption checks, and user auto-archive rules.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'mailbox_export_pdf',
    label: 'Mailbox Export (EML / MBOX / JSON) & PDF Print',
    category: 'Compliance & Archiving',
    moduleTag: 'Export & PDF',
    description:
      'Full or scoped mailbox archive downloads (EML, MBOX, JSON) and formatted conversation PDF/print exports with optional user watermarks.',
    recommendedPlan: 'Growth',
    isCore: true,
  },

  // 5. Governance & Administration
  {
    key: 'rbac_domain_isolation',
    label: 'User-Wise RBAC, Domain Isolation & Tenant Admin',
    category: 'Governance & Administration',
    moduleTag: 'Governance RBAC',
    description:
      'Granular module permissions, strict per-domain/DNS zone isolation for Tenant Admins, and mailbox state governance controls.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'message_trace_audit',
    label: 'Real-Time Message Trace Pipeline & Security Audit',
    category: 'Governance & Administration',
    moduleTag: 'Trace & Audit',
    description:
      'Hop-by-hop SMTP/MTA delivery telemetry inspector and immutable administrative security audit logging.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'mailbox_quota_analytics',
    label: 'Mailbox Storage Analytics & Quota Alerting',
    category: 'Governance & Administration',
    moduleTag: 'Analytics',
    description:
      'Interactive Recharts storage & throughput analytics with automated 80% / 90% / 95% quota threshold alerts.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'custom_color_themes',
    label: 'Custom Light & Dark Color Themes & Branding',
    category: 'Governance & Administration',
    moduleTag: 'Color Themes',
    description:
      '18 calibrated accent and full-surface Light/Dark mode themes with tenant-wide default appearance and user override policies.',
    recommendedPlan: 'Growth',
    isCore: true,
  },

  // 6. Infrastructure & Protocols
  {
    key: 'mobile_mdm_activesync',
    label: 'Mobile MDM, Exchange ActiveSync & Remote Wipe',
    category: 'Infrastructure & Protocols',
    moduleTag: 'Mobile MDM',
    description:
      'iOS/Android mobile device inventory, OS compliance checks, ActiveSync/EAS policies, and selective or full remote device wipe.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'custom_smtp_relay',
    label: 'Dedicated SMTP/IMAP/POP3/JMAP Relay & MTA-STS',
    category: 'Infrastructure & Protocols',
    moduleTag: 'Protocols & Relay',
    description:
      'Per-mailbox protocol toggles (IMAP, POP3, SMTP, JMAP, ActiveSync), dedicated egress IP pools, MTA-STS, and TLS-RPT.',
    recommendedPlan: 'Enterprise Sovereign',
  },
  {
    key: 'architecture_blueprint_pdf',
    label: 'System Architecture Blueprint & Diagram PDF Export',
    category: 'Infrastructure & Protocols',
    moduleTag: 'Blueprint',
    description:
      'Interactive Mermaid topology diagrams, Kubernetes/Postfix/Dovecot control plane specifications, and high-resolution PDF export.',
    recommendedPlan: 'Enterprise Sovereign',
  },
];

export const CORE_DOMAIN_FEATURES: DomainFeatureKey[] = DOMAIN_FEATURE_CATALOG.filter(
  (f) => f.isCore
).map((f) => f.key);

export interface SaasPlanPreset {
  plan: SaasLicensePlan;
  pricePerSeatUsd: number;
  defaultMaxDomains: number;
  defaultStoragePoolTb: number;
  defaultFeatures: DomainFeatureKey[];
  summary: string;
}

export const SAAS_PLAN_PRESETS: Record<SaasLicensePlan, SaasPlanPreset> = {
  Growth: {
    plan: 'Growth',
    pricePerSeatUsd: 4,
    defaultMaxDomains: 3,
    defaultStoragePoolTb: 10,
    defaultFeatures: DOMAIN_FEATURE_CATALOG.filter(
      (f) => f.recommendedPlan === 'Growth'
    ).map((f) => f.key),
    summary:
      'Core webmail, Smart Folders, offline PWA cache, calendar, rooms, contacts, tasks, PDF exports, and color themes.',
  },
  'Enterprise Business': {
    plan: 'Enterprise Business',
    pricePerSeatUsd: 6,
    defaultMaxDomains: 10,
    defaultStoragePoolTb: 50,
    defaultFeatures: DOMAIN_FEATURE_CATALOG.filter(
      (f) => f.recommendedPlan === 'Growth' || f.recommendedPlan === 'Enterprise Business'
    ).map((f) => f.key),
    summary:
      'Adds Gemini AI Summarize & Quick Category, Basic DLP, SSO/OIDC, User-Wise RBAC, Quarantine, Retention, Analytics, and Mobile MDM.',
  },
  'Enterprise Sovereign': {
    plan: 'Enterprise Sovereign',
    pricePerSeatUsd: 8,
    defaultMaxDomains: 25,
    defaultStoragePoolTb: 100,
    defaultFeatures: DOMAIN_FEATURE_CATALOG.map((f) => f.key),
    summary:
      'Full 26-module sovereign suite including WORM compliance journaling, dedicated SMTP/JMAP relay, and architecture blueprint export.',
  },
};

export function generateSaasLicenseKey(slug: string, plan: SaasLicensePlan): string {
  const prefix =
    plan === 'Enterprise Sovereign'
      ? 'SOV'
      : plan === 'Enterprise Business'
        ? 'ENT'
        : 'GRW';
  const cleanSlug = slug.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
  const seg1 = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '9');
  const seg2 = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '7');
  return `ANM-${prefix}-${cleanSlug}-${seg1}-${seg2}`;
}

export function getEffectiveSaasLicense(tenant: Tenant): SaasLicenseConfig {
  if (tenant.saasLicense) {
    return {
      ...tenant.saasLicense,
      showProductLandingPage: tenant.saasLicense.showProductLandingPage ?? true,
    };
  }

  const preset = SAAS_PLAN_PRESETS[tenant.plan] ?? SAAS_PLAN_PRESETS['Enterprise Business'];
  const existingAdmin =
    tenant.users.find((u) => u.role === 'Tenant Admin') ??
    tenant.users.find((u) => u.role === 'Super Admin');

  const cleanSlug = tenant.slug.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 4).padEnd(4, 'X');
  const planCode =
    tenant.plan === 'Enterprise Sovereign'
      ? 'SOV'
      : tenant.plan === 'Enterprise Business'
        ? 'ENT'
        : 'GRW';

  return {
    licenseKey: `ANM-${planCode}-${cleanSlug}-2026-8F4A`,
    plan: tenant.plan,
    status: 'Active',
    billingCycle: 'Annual',
    seatsLicensed: tenant.seatsAllocated,
    maxDomains: Math.max(preset.defaultMaxDomains, tenant.domains.length + 2),
    storagePoolTb: tenant.storageQuotaTb,
    pricePerSeatUsd: preset.pricePerSeatUsd,
    renewalDate: '2027-03-31',
    enforceSeatCap: true,
    showProductLandingPage: true,
    primaryTenantAdminEmail: existingAdmin?.email,
  };
}

export function getEffectiveDomainFeatures(
  domain: CustomDomain,
  plan: SaasLicensePlan
): DomainFeatureKey[] {
  if (domain.enabledFeatures) {
    return domain.enabledFeatures;
  }
  const preset = SAAS_PLAN_PRESETS[plan] ?? SAAS_PLAN_PRESETS['Enterprise Business'];
  return [...preset.defaultFeatures];
}

export function calculateEstimatedMonthlySpend(license: SaasLicenseConfig): number {
  const gross = license.seatsLicensed * license.pricePerSeatUsd;
  return license.billingCycle === 'Annual' ? Math.round(gross * 0.9) : Math.round(gross);
}
