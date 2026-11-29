import {
  CustomDomain,
  DnsAccessLevel,
  MailboxUserRole,
  ManagedUser,
  RbacModulePermission,
  UserRbacPolicy,
} from '../types';

export interface RbacPermissionDefinition {
  id: RbacModulePermission;
  label: string;
  description: string;
}

export const RBAC_PERMISSION_CATALOG: RbacPermissionDefinition[] = [
  {
    id: 'manage_domains_dns',
    label: 'Domains & DNS Zones',
    description: 'View, verify, and manage MX/SPF/DKIM/DMARC records for assigned domains only.',
  },
  {
    id: 'provision_mailboxes',
    label: 'Provision Mailboxes',
    description: 'Create and manage user mailboxes within authorized domain scope.',
  },
  {
    id: 'manage_dlp',
    label: 'Attachment & DLP Norms',
    description: 'Configure per-mailbox attachment caps and document classification rules.',
  },
  {
    id: 'manage_rbac',
    label: 'User-Wise RBAC Delegation',
    description: 'Assign roles, permissions, and strict domain/DNS isolation boundaries.',
  },
  {
    id: 'view_message_trace',
    label: 'Message Trace & Diagnostics',
    description: 'Inspect SMTP hop pipelines, TLS/SPF/DKIM verdicts, and delivery latency.',
  },
  {
    id: 'manage_quarantine',
    label: 'Quarantine Release & Purge',
    description: 'Release or purge quarantined messages flagged by anti-phishing filters.',
  },
  {
    id: 'manage_retention',
    label: 'Retention & Journaling',
    description: 'Manage compliance archiving, legal holds, and automated purge rules.',
  },
  {
    id: 'manage_auth_providers',
    label: 'Identity & Auth Providers',
    description: 'Configure OIDC, SAML, Passkey/FIDO2, and SCIM directory integrations.',
  },
];

export const DNS_ACCESS_LEVEL_OPTIONS: Array<{
  value: DnsAccessLevel;
  label: string;
  summary: string;
}> = [
  {
    value: 'none',
    label: 'No Domain / DNS Access',
    summary: 'Cannot view DNS records, verify propagation, or manage any domain zone.',
  },
  {
    value: 'read',
    label: 'Read-Only DNS (Assigned Domains)',
    summary: 'Can inspect MX/SPF/DKIM/DMARC records on assigned domains only.',
  },
  {
    value: 'verify',
    label: 'Read & Verify DNS (Assigned Domains)',
    summary: 'Can view records and run DNS propagation checks on assigned domains only.',
  },
  {
    value: 'manage',
    label: 'Full Domain & DNS Admin (Assigned Domains)',
    summary: 'Can manage DNS records, verify propagation, and provision on assigned domains.',
  },
];

export function getDefaultPermissionsForRole(role: MailboxUserRole): RbacModulePermission[] {
  switch (role) {
    case 'Super Admin':
      return RBAC_PERMISSION_CATALOG.map((item) => item.id);
    case 'Tenant Admin':
      return [
        'manage_domains_dns',
        'provision_mailboxes',
        'manage_dlp',
        'manage_rbac',
        'view_message_trace',
        'manage_quarantine',
        'manage_retention',
        'manage_auth_providers',
      ];
    case 'Security Auditor':
      return ['view_message_trace', 'manage_quarantine'];
    case 'Member':
    default:
      return [];
  }
}

export function getDefaultDnsAccessForRole(role: MailboxUserRole): DnsAccessLevel {
  switch (role) {
    case 'Super Admin':
    case 'Tenant Admin':
      return 'manage';
    case 'Security Auditor':
      return 'read';
    case 'Member':
    default:
      return 'none';
  }
}

export function extractDomainFromEmail(email?: string): string {
  if (!email) return '';
  const parts = email.trim().toLowerCase().split('@');
  return parts.length === 2 ? parts[1] : '';
}

export function normalizeDomainList(domains: string[], tenantDomainFqdns: string[]): string[] {
  const validTenantSet = new Set(tenantDomainFqdns.map((d) => d.trim().toLowerCase()));
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const raw of domains) {
    const clean = raw.trim().toLowerCase();
    if (!clean || seen.has(clean)) continue;
    if (validTenantSet.size > 0 && !validTenantSet.has(clean)) continue;
    seen.add(clean);
    normalized.push(clean);
  }
  return normalized;
}

export function getEffectiveUserRbac(
  user: Pick<ManagedUser, 'email' | 'role' | 'rbacPolicy'> | undefined | null,
  tenantDomains: CustomDomain[]
): UserRbacPolicy {
  const tenantFqdns = tenantDomains.map((d) => d.domain.toLowerCase());
  const primaryFqdn =
    tenantDomains.find((d) => d.isPrimary)?.domain.toLowerCase() ?? tenantFqdns[0] ?? '';

  if (!user) {
    return {
      allowedDomains: [],
      allowAllTenantDomains: false,
      dnsAccessLevel: 'none',
      permissions: [],
      strictDomainIsolation: true,
    };
  }

  if (user.rbacPolicy) {
    const isSuper = user.role === 'Super Admin';
    const allowAll = isSuper && user.rbacPolicy.allowAllTenantDomains !== false;
    const allowedDomains = allowAll
      ? tenantFqdns
      : normalizeDomainList(user.rbacPolicy.allowedDomains, tenantFqdns);
    return {
      ...user.rbacPolicy,
      allowedDomains,
      allowAllTenantDomains: allowAll,
      strictDomainIsolation: !allowAll,
    };
  }

  // Sensible default RBAC policy when user has no explicit override yet
  if (user.role === 'Super Admin') {
    return {
      allowedDomains: tenantFqdns,
      allowAllTenantDomains: true,
      dnsAccessLevel: 'manage',
      permissions: getDefaultPermissionsForRole('Super Admin'),
      strictDomainIsolation: false,
      updatedByRole: 'Super Admin',
    };
  }

  const userEmailDomain = extractDomainFromEmail(user.email);
  const matchingOwnDomain = tenantFqdns.includes(userEmailDomain)
    ? userEmailDomain
    : primaryFqdn;

  if (user.role === 'Tenant Admin') {
    return {
      allowedDomains: tenantFqdns,
      allowAllTenantDomains: false,
      dnsAccessLevel: 'manage',
      permissions: getDefaultPermissionsForRole('Tenant Admin'),
      strictDomainIsolation: true,
      updatedByRole: 'Tenant Admin',
    };
  }

  if (user.role === 'Security Auditor') {
    return {
      allowedDomains: matchingOwnDomain ? [matchingOwnDomain] : [],
      allowAllTenantDomains: false,
      dnsAccessLevel: 'read',
      permissions: getDefaultPermissionsForRole('Security Auditor'),
      strictDomainIsolation: true,
      updatedByRole: 'Tenant Admin',
    };
  }

  return {
    allowedDomains: matchingOwnDomain ? [matchingOwnDomain] : [],
    allowAllTenantDomains: false,
    dnsAccessLevel: 'none',
    permissions: [],
    strictDomainIsolation: true,
    updatedByRole: 'Tenant Admin',
  };
}

/**
 * Returns ONLY the domains the acting user is permitted to access.
 * Enforces strict domain isolation: any domain outside allowedDomains is excluded.
 */
export function getAccessibleDomainsForActor(
  actor: Pick<ManagedUser, 'email' | 'role' | 'rbacPolicy'> | undefined | null,
  tenantDomains: CustomDomain[]
): CustomDomain[] {
  if (!actor) return [];
  const policy = getEffectiveUserRbac(actor, tenantDomains);
  if (actor.role === 'Super Admin' && policy.allowAllTenantDomains) {
    return tenantDomains;
  }
  const allowedSet = new Set(policy.allowedDomains.map((d) => d.toLowerCase()));
  return tenantDomains.filter((dom) => allowedSet.has(dom.domain.toLowerCase()));
}

export function canActorAccessDomain(
  actor: Pick<ManagedUser, 'email' | 'role' | 'rbacPolicy'> | undefined | null,
  domainFqdn: string,
  tenantDomains: CustomDomain[]
): boolean {
  const clean = domainFqdn.trim().toLowerCase();
  if (!actor || !clean) return false;
  const accessible = getAccessibleDomainsForActor(actor, tenantDomains);
  return accessible.some((d) => d.domain.toLowerCase() === clean);
}

export function canActorEditTargetRbac(
  actorRole: MailboxUserRole,
  targetUser: Pick<ManagedUser, 'role'>,
  actorPolicy?: UserRbacPolicy
): boolean {
  if (actorRole === 'Super Admin') return true;
  if (actorRole !== 'Tenant Admin') return false;
  if (targetUser.role === 'Super Admin') return false;
  if (actorPolicy && !actorPolicy.permissions.includes('manage_rbac')) return false;
  return true;
}

export function getDnsAccessLabel(level: DnsAccessLevel): string {
  switch (level) {
    case 'manage':
      return 'DNS Manage';
    case 'verify':
      return 'DNS Verify';
    case 'read':
      return 'DNS Read';
    case 'none':
    default:
      return 'No DNS';
  }
}
