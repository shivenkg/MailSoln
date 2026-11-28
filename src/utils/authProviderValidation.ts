import { AuthProviderProtocol, AuthProviderVendor } from '../types';

const PRIVATE_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^::1$/,
  /^\[::1\]$/,
  /\.local$/i,
  /\.internal$/i,
];

export interface UrlValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates external OAuth2 / OIDC endpoint URLs:
 * - Strictly requires https://
 * - Blocks loopback, link-local metadata, and private RFC 1918 hostnames
 * - Rejects embedded credentials in URLs
 */
export function validateExternalHttpsUrl(rawUrl: string, fieldLabel: string): UrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: `${fieldLabel} is required.` };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: `${fieldLabel} must be a valid URL.` };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: `${fieldLabel} must use HTTPS.` };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: `${fieldLabel} must not contain embedded credentials.` };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname.includes('.') || PRIVATE_HOST_PATTERNS.some((rx) => rx.test(hostname))) {
    return {
      valid: false,
      error: `${fieldLabel} must reference a public, routable external identity host.`,
    };
  }

  return { valid: true };
}

/**
 * Converts a newly entered client secret into a non-reversible masked summary.
 * Plaintext secrets are never stored in client state or rendered back to the UI.
 */
export function maskClientSecretInput(rawSecret: string): string {
  const trimmed = rawSecret.trim();
  if (!trimmed) return 'PKCE Public Client (No Secret)';
  const suffix = trimmed.length >= 4 ? trimmed.slice(-4) : '••••';
  return `••••••••••••${suffix}`;
}

export function buildTenantRedirectUri(tenantSlug: string): string {
  const safeSlug = tenantSlug.replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'tenant';
  return `https://auth.alphanova-mail.net/oauth2/callback/${safeSlug}`;
}

export interface VendorPresetTemplate {
  vendor: AuthProviderVendor;
  protocol: AuthProviderProtocol;
  defaultName: string;
  issuerUrl: string;
  authorizationUrl: string;
  tokenUrl: string;
  jwksUri: string;
  userInfoUrl: string;
  scopes: string[];
  emailClaim: string;
  groupsClaim: string;
}

export const VENDOR_PRESETS: Record<AuthProviderVendor, VendorPresetTemplate> = {
  'Microsoft Entra ID': {
    vendor: 'Microsoft Entra ID',
    protocol: 'OIDC',
    defaultName: 'Microsoft Entra ID',
    issuerUrl: 'https://login.microsoftonline.com/<tenant-guid>/v2.0',
    authorizationUrl: 'https://login.microsoftonline.com/<tenant-guid>/oauth2/v2.0/authorize',
    tokenUrl: 'https://login.microsoftonline.com/<tenant-guid>/oauth2/v2.0/token',
    jwksUri: 'https://login.microsoftonline.com/<tenant-guid>/discovery/v2.0/keys',
    userInfoUrl: 'https://graph.microsoft.com/oidc/userinfo',
    scopes: ['openid', 'profile', 'email', 'offline_access'],
    emailClaim: 'preferred_username',
    groupsClaim: 'groups',
  },
  Okta: {
    vendor: 'Okta',
    protocol: 'OIDC',
    defaultName: 'Okta Workforce Identity',
    issuerUrl: 'https://org.okta.com/oauth2/default',
    authorizationUrl: 'https://org.okta.com/oauth2/default/v1/authorize',
    tokenUrl: 'https://org.okta.com/oauth2/default/v1/token',
    jwksUri: 'https://org.okta.com/oauth2/default/v1/keys',
    userInfoUrl: 'https://org.okta.com/oauth2/default/v1/userinfo',
    scopes: ['openid', 'profile', 'email', 'groups'],
    emailClaim: 'email',
    groupsClaim: 'groups',
  },
  'Google Workspace': {
    vendor: 'Google Workspace',
    protocol: 'OIDC',
    defaultName: 'Google Workspace Identity',
    issuerUrl: 'https://accounts.google.com',
    authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    jwksUri: 'https://www.googleapis.com/oauth2/v3/certs',
    userInfoUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
    scopes: ['openid', 'profile', 'email'],
    emailClaim: 'email',
    groupsClaim: 'hd',
  },
  Keycloak: {
    vendor: 'Keycloak',
    protocol: 'OIDC',
    defaultName: 'Keycloak Enterprise Realm',
    issuerUrl: 'https://sso.example.com/realms/enterprise',
    authorizationUrl: 'https://sso.example.com/realms/enterprise/protocol/openid-connect/auth',
    tokenUrl: 'https://sso.example.com/realms/enterprise/protocol/openid-connect/token',
    jwksUri: 'https://sso.example.com/realms/enterprise/protocol/openid-connect/certs',
    userInfoUrl: 'https://sso.example.com/realms/enterprise/protocol/openid-connect/userinfo',
    scopes: ['openid', 'profile', 'email', 'roles'],
    emailClaim: 'email',
    groupsClaim: 'groups',
  },
  Auth0: {
    vendor: 'Auth0',
    protocol: 'OIDC',
    defaultName: 'Auth0 Enterprise SSO',
    issuerUrl: 'https://tenant.us.auth0.com',
    authorizationUrl: 'https://tenant.us.auth0.com/authorize',
    tokenUrl: 'https://tenant.us.auth0.com/oauth/token',
    jwksUri: 'https://tenant.us.auth0.com/.well-known/jwks.json',
    userInfoUrl: 'https://tenant.us.auth0.com/userinfo',
    scopes: ['openid', 'profile', 'email'],
    emailClaim: 'email',
    groupsClaim: 'https://alphanova.io/groups',
  },
  'Custom OIDC': {
    vendor: 'Custom OIDC',
    protocol: 'OIDC',
    defaultName: 'Custom OIDC Provider',
    issuerUrl: 'https://idp.example.com',
    authorizationUrl: 'https://idp.example.com/oauth2/authorize',
    tokenUrl: 'https://idp.example.com/oauth2/token',
    jwksUri: 'https://idp.example.com/.well-known/jwks.json',
    userInfoUrl: 'https://idp.example.com/oauth2/userinfo',
    scopes: ['openid', 'profile', 'email'],
    emailClaim: 'email',
    groupsClaim: 'groups',
  },
  'Custom OAuth2': {
    vendor: 'Custom OAuth2',
    protocol: 'OAuth2',
    defaultName: 'Custom OAuth 2.0 Provider',
    issuerUrl: 'https://auth.example.com',
    authorizationUrl: 'https://auth.example.com/oauth/authorize',
    tokenUrl: 'https://auth.example.com/oauth/token',
    jwksUri: '',
    userInfoUrl: 'https://auth.example.com/api/v1/me',
    scopes: ['read:user', 'user:email'],
    emailClaim: 'email',
    groupsClaim: 'teams',
  },
};
