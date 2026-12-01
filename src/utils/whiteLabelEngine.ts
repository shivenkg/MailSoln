import {
  CustomDomain,
  DomainWhiteLabelConfig,
  LandingPageCompanyConfig,
  Tenant,
} from '../types';

const LANDING_COMPANY_STORAGE_KEY = 'alphanova.landingCompanyConfig.v1';
const DOMAIN_WHITE_LABELS_STORAGE_KEY = 'alphanova.domainWhiteLabels.v1';

function svgToDataUri(svgString: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString.trim())}`;
}

export function buildBrandLogoSvg(options: {
  initials: string;
  bgStart: string;
  bgEnd: string;
  accent?: string;
  shape?: 'shield' | 'hex' | 'orbit' | 'diamond';
}): string {
  const { initials, bgStart, bgEnd, accent = '#ffffff', shape = 'shield' } = options;
  const cleanInitials = (initials || 'AN').slice(0, 3).toUpperCase();

  const shapeMarkup =
    shape === 'hex'
      ? `<polygon points="32,5 56,18 56,46 32,59 8,46 8,18" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="2" />`
      : shape === 'orbit'
        ? `<circle cx="32" cy="32" r="24" fill="none" stroke="${accent}" stroke-opacity="0.26" stroke-width="2" stroke-dasharray="6 4" />`
        : shape === 'diamond'
          ? `<rect x="14" y="14" width="36" height="36" rx="6" transform="rotate(45 32 32)" fill="none" stroke="${accent}" stroke-opacity="0.26" stroke-width="2" />`
          : `<path d="M32 6 L54 14 V31 C54 45 44 54 32 58 C20 54 10 45 10 31 V14 Z" fill="none" stroke="${accent}" stroke-opacity="0.28" stroke-width="2" />`;

  return svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgStart}" />
          <stop offset="100%" stop-color="${bgEnd}" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#g)" />
      ${shapeMarkup}
      <text
        x="32"
        y="38"
        text-anchor="middle"
        fill="#ffffff"
        font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif"
        font-weight="800"
        font-size="${cleanInitials.length > 2 ? '16' : '20'}"
        letter-spacing="-0.5"
      >${cleanInitials}</text>
    </svg>
  `);
}

export const BRAND_LOGO_PRESETS: Array<{
  id: string;
  label: string;
  logoUrl: string;
}> = [
  {
    id: 'alphanova-sovereign',
    label: 'AlphaNova Sovereign Crest (Blue)',
    logoUrl: buildBrandLogoSvg({
      initials: 'AN',
      bgStart: '#1d4ed8',
      bgEnd: '#0f172a',
      shape: 'shield',
    }),
  },
  {
    id: 'acme-global',
    label: 'Acme Global Hexagon (Indigo)',
    logoUrl: buildBrandLogoSvg({
      initials: 'AC',
      bgStart: '#2563eb',
      bgEnd: '#1e3a8a',
      shape: 'hex',
    }),
  },
  {
    id: 'acme-eu',
    label: 'Acme Europe Sovereign (Teal)',
    logoUrl: buildBrandLogoSvg({
      initials: 'AEU',
      bgStart: '#0d9488',
      bgEnd: '#115e59',
      shape: 'orbit',
    }),
  },
  {
    id: 'northstar-fin',
    label: 'Northstar Financial Diamond (Emerald)',
    logoUrl: buildBrandLogoSvg({
      initials: 'NF',
      bgStart: '#059669',
      bgEnd: '#064e3b',
      shape: 'diamond',
    }),
  },
  {
    id: 'kestrel-bio',
    label: 'Kestrel BioLabs Orbit (Violet)',
    logoUrl: buildBrandLogoSvg({
      initials: 'KB',
      bgStart: '#7c3aed',
      bgEnd: '#3b0764',
      shape: 'orbit',
    }),
  },
];

export const DEFAULT_LANDING_COMPANY_CONFIG: LandingPageCompanyConfig = {
  companyName: 'AlphaNova Cloud Technologies Inc.',
  productName: 'AlphaNova Mail',
  logoUrl: BRAND_LOGO_PRESETS[0].logoUrl,
  tagline: 'Cloud-Neutral Enterprise Email, Security & Collaboration Platform',
  description:
    'Sovereign multi-tenant enterprise messaging infrastructure powered by Postfix, Dovecot, Rspamd, PostgreSQL 16 Row-Level Security, and FIPS 140-3 KMS encryption.',
  headquartersAddress: '350 Mission Street, Suite 2400, San Francisco, CA 94105, United States',
  regionalOffices: 'Frankfurt (eu-central-1) · Virginia (us-east-1) · Zurich · Singapore',
  salesEmail: 'enterprise-sales@alphanova.cloud',
  supportEmail: 'soc-support@alphanova.cloud',
  phone: '+1 (800) 555-0199',
  websiteUrl: 'https://alphanova.cloud',
  registrationText: 'SOC 2 Type II · ISO/IEC 27001:2022 · GDPR Art. 28 · FINRA Rule 4511 WORM Ready',
  copyrightText: '© 2026 AlphaNova Cloud Technologies Inc. All rights reserved.',
  updatedAt: '2026-11-28T09:00:00Z',
  updatedBy: 'claire.vance@acme-corp.com',
};

const SEED_DOMAIN_WHITE_LABELS: Record<string, DomainWhiteLabelConfig> = {
  'acme-corp.com': {
    enabled: true,
    brandName: 'Acme Global Mail',
    companyName: 'Acme Global Corporation',
    logoUrl: BRAND_LOGO_PRESETS[1].logoUrl,
    tagline: 'Acme Global Enterprise Messaging & Sovereign Workspace',
    supportEmail: 'it-helpdesk@acme-corp.com',
    customerSuggestionNote:
      'Customer requested Acme Global Hexagon crest logo with "Acme Global Mail" workspace branding for all @acme-corp.com mailboxes.',
    updatedAt: '2026-11-27T10:00:00Z',
    updatedBy: 'claire.vance@acme-corp.com',
  },
  'eu.acme-corp.com': {
    enabled: true,
    brandName: 'Acme Europe Sovereign Mail',
    companyName: 'Acme Europe GmbH (Frankfurt)',
    logoUrl: BRAND_LOGO_PRESETS[2].logoUrl,
    tagline: 'EU-Central-1 GDPR Pinned Enterprise Mail Workspace',
    supportEmail: 'eu-it@eu.acme-corp.com',
    customerSuggestionNote:
      'Suggested by EU Data Protection Officer: distinct AEU teal emblem and "Acme Europe Sovereign Mail" title for @eu.acme-corp.com.',
    updatedAt: '2026-11-27T11:30:00Z',
    updatedBy: 'elena.rostova@acme-corp.com',
  },
  'northstarfin.com': {
    enabled: true,
    brandName: 'Northstar Financial Mail',
    companyName: 'Northstar Financial Group',
    logoUrl: BRAND_LOGO_PRESETS[3].logoUrl,
    tagline: 'FINRA Rule 4511 Compliant Institutional Messaging',
    supportEmail: 'compliance-it@northstarfin.com',
    customerSuggestionNote:
      'Customer requested emerald Northstar Financial diamond logo and institutional trading desk branding for @northstarfin.com.',
    updatedAt: '2026-11-26T14:20:00Z',
    updatedBy: 'a.pendelton@northstarfin.com',
  },
  'kestrelbio.eu': {
    enabled: true,
    brandName: 'Kestrel BioLabs Mail',
    companyName: 'Kestrel BioLabs AG (Basel)',
    logoUrl: BRAND_LOGO_PRESETS[4].logoUrl,
    tagline: 'Clinical Research & GxP Sovereign Communications',
    supportEmail: 'clinical-it@kestrelbio.eu',
    customerSuggestionNote:
      'Customer requested Kestrel BioLabs violet orbit logo and Basel clinical branding for @kestrelbio.eu.',
    updatedAt: '2026-11-25T16:10:00Z',
    updatedBy: 'l.weber@kestrelbio.eu',
  },
};

export function loadLandingCompanyConfig(): LandingPageCompanyConfig {
  if (typeof window === 'undefined') return DEFAULT_LANDING_COMPANY_CONFIG;
  try {
    const raw = window.localStorage.getItem(LANDING_COMPANY_STORAGE_KEY);
    if (!raw) return DEFAULT_LANDING_COMPANY_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LandingPageCompanyConfig>;
    return {
      ...DEFAULT_LANDING_COMPANY_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_LANDING_COMPANY_CONFIG;
  }
}

export function saveLandingCompanyConfig(config: LandingPageCompanyConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANDING_COMPANY_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedDomainWhiteLabels(): Record<string, DomainWhiteLabelConfig> {
  if (typeof window === 'undefined') return { ...SEED_DOMAIN_WHITE_LABELS };
  try {
    const raw = window.localStorage.getItem(DOMAIN_WHITE_LABELS_STORAGE_KEY);
    if (!raw) return { ...SEED_DOMAIN_WHITE_LABELS };
    const parsed = JSON.parse(raw) as Record<string, DomainWhiteLabelConfig>;
    return {
      ...SEED_DOMAIN_WHITE_LABELS,
      ...parsed,
    };
  } catch {
    return { ...SEED_DOMAIN_WHITE_LABELS };
  }
}

export function saveDomainWhiteLabelToStorage(
  domainName: string,
  config: DomainWhiteLabelConfig
): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadSavedDomainWhiteLabels();
    existing[domainName.trim().toLowerCase()] = config;
    window.localStorage.setItem(DOMAIN_WHITE_LABELS_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildDefaultDomainWhiteLabel(
  domainName: string,
  tenantName?: string
): DomainWhiteLabelConfig {
  const normalized = domainName.trim().toLowerCase();
  const savedMap = loadSavedDomainWhiteLabels();
  if (savedMap[normalized]) {
    return savedMap[normalized];
  }

  const rootSegment = normalized.split('.')[0] || 'enterprise';
  const prettyRoot = rootSegment
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
  const initials = prettyRoot
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
    .toUpperCase();

  return {
    enabled: true,
    brandName: `${prettyRoot} Mail`,
    companyName: tenantName || `${prettyRoot} Enterprise`,
    logoUrl: buildBrandLogoSvg({
      initials: initials || 'EM',
      bgStart: '#1d4ed8',
      bgEnd: '#1e293b',
      shape: 'hex',
    }),
    tagline: `Enterprise Workspace for @${normalized}`,
    supportEmail: `it-support@${normalized}`,
    customerSuggestionNote: `Auto-provisioned white-label profile for @${normalized}. Customize logo and brand name anytime.`,
  };
}

export function getEffectiveDomainWhiteLabel(
  domainObj: CustomDomain,
  tenantName?: string
): DomainWhiteLabelConfig {
  if (domainObj.whiteLabel) {
    return domainObj.whiteLabel;
  }
  return buildDefaultDomainWhiteLabel(domainObj.domain, tenantName);
}

export function extractDomainFromEmail(email: string): string {
  const trimmed = (email || '').trim().toLowerCase();
  const atIdx = trimmed.lastIndexOf('@');
  if (atIdx === -1 || atIdx === trimmed.length - 1) return '';
  return trimmed.slice(atIdx + 1);
}

export function resolveMailboxWhiteLabelByEmail(
  email: string,
  tenants: Tenant[]
): {
  domain: string;
  tenantName: string | null;
  whiteLabel: DomainWhiteLabelConfig | null;
} {
  const domain = extractDomainFromEmail(email);
  if (!domain) {
    return { domain: '', tenantName: null, whiteLabel: null };
  }

  for (const ten of tenants) {
    const matchedDomain = ten.domains.find(
      (d) => d.domain.trim().toLowerCase() === domain
    );
    if (matchedDomain) {
      const wl = getEffectiveDomainWhiteLabel(matchedDomain, ten.name);
      return {
        domain: matchedDomain.domain,
        tenantName: ten.name,
        whiteLabel: wl,
      };
    }
  }

  const savedMap = loadSavedDomainWhiteLabels();
  if (savedMap[domain]) {
    return {
      domain,
      tenantName: savedMap[domain].companyName,
      whiteLabel: savedMap[domain],
    };
  }

  // Fallback for any custom customer email domain typed into the login/registration box
  if (domain.includes('.')) {
    const generated = buildDefaultDomainWhiteLabel(domain);
    return {
      domain,
      tenantName: generated.companyName,
      whiteLabel: generated,
    };
  }

  return { domain, tenantName: null, whiteLabel: null };
}
