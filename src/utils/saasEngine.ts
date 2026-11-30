import {
  CustomDomain,
  DomainFeatureKey,
  SaasLicenseConfig,
  SaasLicensePlan,
  Tenant,
} from '../types';

export interface DomainFeatureDefinition {
  key: DomainFeatureKey;
  label: string;
  category: 'Security & DLP' | 'Compliance' | 'Productivity' | 'Infrastructure';
  description: string;
  recommendedPlan: SaasLicensePlan;
}

export const DOMAIN_FEATURE_CATALOG: DomainFeatureDefinition[] = [
  {
    key: 'dlp_classification',
    label: 'Basic DLP & Mail Classification',
    category: 'Security & DLP',
    description:
      'Enforce per-mailbox attachment caps, classification labels (Public–Restricted), and external DLP checks.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'smart_folders_auto_classify',
    label: 'Smart Folders & Auto-Classify',
    category: 'Productivity',
    description:
      'Virtual rule-driven folders with color-coded classification badges and automatic triage rules.',
    recommendedPlan: 'Growth',
  },
  {
    key: 'compliance_journaling',
    label: 'Compliance Journaling & Legal Hold',
    category: 'Compliance',
    description:
      'Immutable RFC 5322 envelope journaling to WORM storage and mailbox legal hold preservation.',
    recommendedPlan: 'Enterprise Sovereign',
  },
  {
    key: 'sso_oidc_auth',
    label: 'Enterprise SSO (OIDC / OAuth2)',
    category: 'Security & DLP',
    description:
      'Federated sign-in via Microsoft Entra ID, Okta, Keycloak, or custom OIDC with JIT provisioning.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'mobile_mdm_activesync',
    label: 'Mobile MDM & ActiveSync',
    category: 'Infrastructure',
    description:
      'ActiveSync/EAS mobile sync, device inventory enforcement, and remote corporate wipe.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'mailbox_export_pdf',
    label: 'Mailbox Export (EML / MBOX / PDF)',
    category: 'Compliance',
    description:
      'Self-service and admin mailbox exports with bookmark/attachment controls and PDF printouts.',
    recommendedPlan: 'Growth',
  },
  {
    key: 'retention_auto_purge',
    label: 'Retention & Auto-Archive Policies',
    category: 'Compliance',
    description:
      'Scheduled folder retention sweeps, cold S3 archival, and legal-hold-aware auto-purge.',
    recommendedPlan: 'Enterprise Business',
  },
  {
    key: 'custom_smtp_relay',
    label: 'Dedicated SMTP Relay & MTA-STS',
    category: 'Infrastructure',
    description:
      'Custom outbound relay pools, automated DKIM key rotation, MTA-STS, and TLS-RPT enforcement.',
    recommendedPlan: 'Enterprise Sovereign',
  },
  {
    key: 'resource_booking',
    label: 'Rooms & Equipment Booking',
    category: 'Productivity',
    description:
      'Shared resource mailboxes with conflict detection, capacity rules, and calendar integration.',
    recommendedPlan: 'Growth',
  },
];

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
    defaultFeatures: [
      'smart_folders_auto_classify',
      'mailbox_export_pdf',
      'resource_booking',
    ],
    summary: 'Core cloud mail, Smart Folders, exports, and resource booking for growing teams.',
  },
  'Enterprise Business': {
    plan: 'Enterprise Business',
    pricePerSeatUsd: 6,
    defaultMaxDomains: 10,
    defaultStoragePoolTb: 50,
    defaultFeatures: [
      'dlp_classification',
      'smart_folders_auto_classify',
      'sso_oidc_auth',
      'mobile_mdm_activesync',
      'mailbox_export_pdf',
      'retention_auto_purge',
      'resource_booking',
    ],
    summary: 'Adds Basic DLP, federated SSO/OIDC, MDM/ActiveSync, and retention policies.',
  },
  'Enterprise Sovereign': {
    plan: 'Enterprise Sovereign',
    pricePerSeatUsd: 8,
    defaultMaxDomains: 25,
    defaultStoragePoolTb: 100,
    defaultFeatures: DOMAIN_FEATURE_CATALOG.map((f) => f.key),
    summary: 'Full sovereign suite including WORM journaling, dedicated SMTP relay, and all compliance modules.',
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
    return tenant.saasLicense;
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
