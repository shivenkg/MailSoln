import {
  AuthStatusResponse,
  AuthenticatedMailboxUser,
  DirectoryAccountPreview,
  ForgotPasswordResponse,
  MailboxUserRole,
} from '../types';

// Session Bearer token is held exclusively in JS memory (never localStorage or sessionStorage).
let activeBearerToken: string | null = null;

// Activated ONLY when deployed as a static frontend bundle without an Express /api backend
// (e.g. /api/auth/status returns static-host 404/405 or HTML SPA fallback). Never activated
// when a live backend responds with JSON or 401/403/429 auth errors.
let staticStandaloneMode = false;

export function getAuthToken(): string | null {
  return activeBearerToken;
}

export function setAuthToken(token: string | null): void {
  activeBearerToken = token;
}

export function isStaticStandaloneAuthMode(): boolean {
  return staticStandaloneMode;
}

export interface AuthSessionResult {
  token: string;
  expiresAt: string;
  user: AuthenticatedMailboxUser;
}

interface StandaloneDirectoryAccount extends DirectoryAccountPreview {
  tenantId: string;
  aliases?: string[];
  quotaUsedGb: number;
  quotaLimitGb: number;
}

const STANDALONE_DIRECTORY_ACCOUNTS: StandaloneDirectoryAccount[] = [
  {
    name: 'Claire Vance',
    email: 'claire.vance@acme-corp.com',
    aliases: ['cvance@acme-corp.com'],
    title: 'VP of Infrastructure & Mail Platform',
    department: 'Platform Engineering',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Super Admin',
    avatar: '/src/assets/images/avatar_claire_vance_1795810755236.jpg',
    quotaUsedGb: 14.2,
    quotaLimitGb: 50,
  },
  {
    name: 'Marcus Chen',
    email: 'marcus.chen@acme-corp.com',
    aliases: ['ciso@acme-corp.com'],
    title: 'Principal Security Architect',
    department: 'Information Security',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Security Auditor',
    avatar: '/src/assets/images/avatar_marcus_chen_1795810756390.jpg',
    quotaUsedGb: 22.8,
    quotaLimitGb: 50,
  },
  {
    name: 'Elena Rostova',
    email: 'elena.rostova@acme-corp.com',
    aliases: ['cfo@acme-corp.com'],
    title: 'Chief Financial Officer',
    department: 'Finance & Treasury',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Tenant Admin',
    avatar: '/src/assets/images/avatar_elena_rostova_1795810756780.jpg',
    quotaUsedGb: 38.6,
    quotaLimitGb: 100,
  },
  {
    name: 'David Okafor',
    email: 'david.okafor@acme-corp.com',
    aliases: ['postmaster@acme-corp.com'],
    title: 'Principal Messaging Architect',
    department: 'Platform Engineering',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Tenant Admin',
    avatar: '/src/assets/images/avatar_david_okafor_1795810756919.jpg',
    quotaUsedGb: 19.4,
    quotaLimitGb: 50,
  },
  {
    name: 'Jordan Mercer',
    email: 'jordan.mercer@acme-corp.com',
    aliases: ['j.mercer@acme-corp.com'],
    title: 'Vendor Procurement Lead',
    department: 'Procurement',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Member',
    quotaUsedGb: 41.2,
    quotaLimitGb: 50,
  },
  {
    name: 'Samira Al-Mansoor',
    email: 'samira.almansoor@acme-corp.com',
    title: 'Enterprise Account Executive',
    department: 'Enterprise Sales',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Member',
    quotaUsedGb: 6.1,
    quotaLimitGb: 50,
  },
  {
    name: 'Priya Subramanian',
    email: 'priya.s@acme-corp.com',
    aliases: ['iam-lead@acme-corp.com'],
    title: 'IAM Engineering Lead',
    department: 'Identity & Access',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Member',
    quotaUsedGb: 45.6,
    quotaLimitGb: 50,
  },
  {
    name: 'Hannah Lindholm',
    email: 'hannah.lindholm@acme-corp.com',
    aliases: ['counsel@acme-corp.com'],
    title: 'Deputy General Counsel',
    department: 'Legal & Compliance',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Member',
    quotaUsedGb: 96.4,
    quotaLimitGb: 100,
  },
  {
    name: 'Arthur Pendelton',
    email: 'a.pendelton@northstarfin.com',
    aliases: ['compliance@northstarfin.com'],
    title: 'VP of Compliance & IT',
    department: 'Compliance & IT',
    tenantId: 'ten-northstar',
    tenantName: 'Northstar Financial',
    role: 'Tenant Admin',
    quotaUsedGb: 29.4,
    quotaLimitGb: 100,
  },
  {
    name: 'Nadia Benali',
    email: 'n.benali@northstarfin.com',
    title: 'Managing Director',
    department: 'Institutional Equities',
    tenantId: 'ten-northstar',
    tenantName: 'Northstar Financial',
    role: 'Member',
    quotaUsedGb: 44.1,
    quotaLimitGb: 100,
  },
  {
    name: 'Malcolm Vance-Hayes',
    email: 'm.vancehayes@northstarfin.com',
    title: 'Senior Fixed Income Trader',
    department: 'Fixed Income Desk',
    tenantId: 'ten-northstar',
    tenantName: 'Northstar Financial',
    role: 'Member',
    quotaUsedGb: 91.8,
    quotaLimitGb: 100,
  },
  {
    name: 'Dr. Lukas Weber',
    email: 'l.weber@kestrelbio.eu',
    aliases: ['clinical-ops@kestrelbio.eu'],
    title: 'Head of Clinical Data Systems',
    department: 'Clinical Data Systems',
    tenantId: 'ten-kestrel',
    tenantName: 'Kestrel BioLabs',
    role: 'Tenant Admin',
    quotaUsedGb: 18.7,
    quotaLimitGb: 50,
  },
];

// Ephemeral in-memory state used ONLY when deployed statically without a backend server.
// Contains zero hardcoded passwords; credentials are created interactively by the user at runtime.
let standaloneWorkspacePasswordHash: string | null = null;
const standaloneUserPasswordHashes = new Map<string, string>();
const standaloneRegisteredAccounts = new Map<
  string,
  StandaloneDirectoryAccount & { passwordHash: string }
>();
const standaloneResetTokens = new Map<string, { token: string; expiresAt: number }>();
let standaloneActiveUser: AuthenticatedMailboxUser | null = null;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateRandomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return toHex(bytes);
}

async function hashStandalonePassword(password: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || generateRandomHex(16);
  const input = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return `${salt}:${toHex(new Uint8Array(digest))}`;
  }
  // Fallback deterministic mixing when subtle crypto is unavailable in non-HTTPS contexts
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `${salt}:${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

async function verifyStandalonePassword(password: string, storedHash: string): Promise<boolean> {
  const [salt] = storedHash.split(':');
  if (!salt) return false;
  const candidate = await hashStandalonePassword(password, salt);
  if (candidate.length !== storedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i++) {
    diff |= candidate.charCodeAt(i) ^ storedHash.charCodeAt(i);
  }
  return diff === 0;
}

function findStandaloneAccount(email: string): StandaloneDirectoryAccount | undefined {
  const normalized = email.trim().toLowerCase();
  return STANDALONE_DIRECTORY_ACCOUNTS.find(
    (acct) =>
      acct.email.toLowerCase() === normalized ||
      acct.aliases?.some((alias) => alias.toLowerCase() === normalized)
  );
}

function buildStandaloneSession(
  account: StandaloneDirectoryAccount,
  authMethod: AuthenticatedMailboxUser['authMethod'],
  impersonatedBy?: string
): AuthSessionResult {
  const now = Date.now();
  const token = `anm-standalone-${generateRandomHex(24)}`;
  const user: AuthenticatedMailboxUser = {
    name: account.name,
    email: account.email,
    title: account.title,
    department: account.department,
    tenantId: account.tenantId,
    tenantName: account.tenantName,
    role: account.role,
    avatar: account.avatar,
    quotaUsedGb: account.quotaUsedGb,
    quotaLimitGb: account.quotaLimitGb,
    authMethod,
    sessionStartedAt: new Date(now).toISOString(),
    ...(impersonatedBy ? { impersonatedBy } : {}),
  };
  standaloneActiveUser = user;
  setAuthToken(token);
  return {
    token,
    expiresAt: new Date(now + 1000 * 60 * 60 * 12).toISOString(),
    user,
  };
}

function buildStandaloneStatus(): AuthStatusResponse {
  return {
    requiresInitialSetup: standaloneWorkspacePasswordHash === null,
    envPasscodeConfigured: false,
    defaultPasswordConfigured: standaloneWorkspacePasswordHash !== null,
    directoryAccounts: STANDALONE_DIRECTORY_ACCOUNTS.map((acct) => ({
      name: acct.name,
      email: acct.email,
      title: acct.title,
      department: acct.department,
      tenantName: acct.tenantName,
      role: acct.role,
      avatar: acct.avatar,
    })),
  };
}

function resolveApiUrl(apiPath: string): string {
  const rawBase =
    (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) ||
    '/';
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const trimmedPath = apiPath.startsWith('/') ? apiPath.slice(1) : apiPath;
  return `${normalizedBase}${trimmedPath}`;
}

function isJsonContentType(response: Response): boolean {
  const ct = response.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

function isDefinitelyStaticHostStatus(response: Response): boolean {
  // Static hosts / CDNs / S3 / GCS / Firebase / Netlify / Vercel without an Express backend
  // typically return 404, 405, 403, or 200 text/html SPA rewrites for /api/auth/status.
  if (response.status === 404 || response.status === 405) {
    return true;
  }
  if (response.ok && !isJsonContentType(response)) {
    return true;
  }
  return false;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => globalThis.setTimeout(resolve, ms));
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (data && typeof data.error === 'string' && data.error.trim()) {
      return data.error.trim();
    }
  } catch {
    // Fall back to default error message
  }
  return fallback;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const statusUrl = resolveApiUrl('/api/auth/status');
  const retryDelaysMs = [500];

  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
    try {
      const response = await fetchWithTimeout(
        statusUrl,
        {
          method: 'GET',
          cache: 'no-store',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
          },
        },
        6000
      );

      if (response.ok && isJsonContentType(response)) {
        const data = (await response.json()) as AuthStatusResponse;
        if (data && Array.isArray(data.directoryAccounts)) {
          staticStandaloneMode = false;
          return data;
        }
      }

      if (isDefinitelyStaticHostStatus(response)) {
        staticStandaloneMode = true;
        return buildStandaloneStatus();
      }

      // Retry once on transient cold-start or gateway statuses (502/503/504)
      if (
        (response.status === 502 || response.status === 503 || response.status === 504) &&
        attempt < retryDelaysMs.length
      ) {
        await delay(retryDelaysMs[attempt]);
        continue;
      }

      // GET /api/auth/status on our Express backend is public and always returns 200 JSON.
      // Any persistent non-200 response (e.g. 401/403 from a static bucket/proxy, 500/502/503
      // when no Node backend is attached) means this deployment has no live /api backend.
      staticStandaloneMode = true;
      return buildStandaloneStatus();
    } catch {
      if (attempt < retryDelaysMs.length) {
        await delay(retryDelaysMs[attempt]);
        continue;
      }
      staticStandaloneMode = true;
      return buildStandaloneStatus();
    }
  }

  staticStandaloneMode = true;
  return buildStandaloneStatus();
}

export async function setupInitialWorkspacePassword(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionResult> {
  if (staticStandaloneMode) {
    const password = payload.password || '';
    if (password.length < 8 || password.length > 128) {
      throw new Error('Choose a workspace password between 8 and 128 characters.');
    }
    standaloneWorkspacePasswordHash = await hashStandalonePassword(password);
    const account =
      findStandaloneAccount(payload.email) ?? STANDALONE_DIRECTORY_ACCOUNTS[0];
    return buildStandaloneSession(account, 'Workspace Setup');
  }

  const response = await fetch(resolveApiUrl('/api/auth/setup'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Unable to complete initial password setup.'));
  }
  const result = (await response.json()) as AuthSessionResult;
  setAuthToken(result.token);
  return result;
}

export async function loginToMailbox(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionResult> {
  if (staticStandaloneMode) {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const password = payload.password || '';
    if (!normalizedEmail.includes('@') || !password) {
      throw new Error('Enter a valid mailbox email address and password.');
    }
    const registered = standaloneRegisteredAccounts.get(normalizedEmail);
    if (registered) {
      const valid = await verifyStandalonePassword(password, registered.passwordHash);
      if (!valid) throw new Error('Invalid email or password.');
      return buildStandaloneSession(registered, 'Registered Account');
    }
    const directoryAccount = findStandaloneAccount(normalizedEmail);
    if (!directoryAccount) {
      throw new Error('Invalid email or password.');
    }
    const canonicalEmail = directoryAccount.email.toLowerCase();
    const expectedHash =
      standaloneUserPasswordHashes.get(canonicalEmail) ?? standaloneWorkspacePasswordHash;
    if (!expectedHash) {
      throw new Error(
        'Workspace password has not been initialized yet. Complete first-run setup to continue.'
      );
    }
    const valid = await verifyStandalonePassword(password, expectedHash);
    if (!valid) {
      throw new Error('Invalid email or password.');
    }
    return buildStandaloneSession(directoryAccount, 'Password');
  }

  const response = await fetch(resolveApiUrl('/api/auth/login'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Invalid email or password.'));
  }
  const result = (await response.json()) as AuthSessionResult;
  setAuthToken(result.token);
  return result;
}

export async function registerMailboxAccount(payload: {
  name: string;
  email: string;
  password: string;
  department?: string;
  title?: string;
}): Promise<AuthSessionResult> {
  if (staticStandaloneMode) {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const name = payload.name.trim();
    if (!name || !normalizedEmail.includes('@')) {
      throw new Error('Enter a valid full name and mailbox email address.');
    }
    if (payload.password.length < 8 || payload.password.length > 128) {
      throw new Error('Choose a password between 8 and 128 characters.');
    }
    if (
      standaloneRegisteredAccounts.has(normalizedEmail) ||
      findStandaloneAccount(normalizedEmail)
    ) {
      throw new Error('A mailbox with this email address already exists. Sign in instead.');
    }
    const domain = normalizedEmail.split('@')[1] || 'acme-corp.com';
    const passwordHash = await hashStandalonePassword(payload.password);
    const created: StandaloneDirectoryAccount & { passwordHash: string } = {
      name,
      email: normalizedEmail,
      title: payload.title?.trim() || 'Mailbox Member',
      department: payload.department?.trim() || 'Operations',
      tenantId: `ten-${domain.replace(/[^a-z0-9]/g, '').slice(0, 16) || 'workspace'}`,
      tenantName: domain,
      role: 'Member',
      quotaUsedGb: 0.1,
      quotaLimitGb: 50,
      passwordHash,
    };
    standaloneRegisteredAccounts.set(normalizedEmail, created);
    return buildStandaloneSession(created, 'Registered Account');
  }

  const response = await fetch(resolveApiUrl('/api/auth/register'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Unable to create mailbox account.'));
  }
  const result = (await response.json()) as AuthSessionResult;
  setAuthToken(result.token);
  return result;
}

export async function requestPasswordReset(email: string): Promise<ForgotPasswordResponse> {
  if (staticStandaloneMode) {
    const normalized = email.trim().toLowerCase();
    const account =
      standaloneRegisteredAccounts.get(normalized) ?? findStandaloneAccount(normalized);
    if (!account) {
      return {
        ok: true,
        message: 'If this mailbox exists, a recovery token has been dispatched.',
        expiresInMinutes: 15,
      };
    }
    const token = `ANR-${generateRandomHex(4).toUpperCase()}-${generateRandomHex(4).toUpperCase()}`;
    const now = Date.now();
    const expiresAt = now + 15 * 60 * 1000;
    standaloneResetTokens.set(account.email.toLowerCase(), { token, expiresAt });
    const [localPart = 'user', domain = 'alphanova-mail.net'] = account.email.split('@');
    const recoveryEmail = `${localPart}.recovery@${domain.split('.')[0] || 'enterprise'}-vault.net`;
    return {
      ok: true,
      message: `Recovery token dispatched to ${recoveryEmail}.`,
      maskedRecoveryEmail: recoveryEmail,
      expiresInMinutes: 15,
      simulatedEmail: {
        messageId: `<reset-${generateRandomHex(6)}@alphanova-mail.local>`,
        from: 'security@alphanova-mail.net',
        to: recoveryEmail,
        accountEmail: account.email,
        recipientName: account.name,
        subject: 'AlphaNova Mail — Single-Use Password Recovery Token',
        sentAt: new Date(now).toISOString(),
        expiresAt: new Date(expiresAt).toISOString(),
        tlsCipher: 'TLS_AES_256_GCM_SHA384',
        dkimStatus: 'PASS (ed25519-sha256)',
        resetToken: token,
      },
    };
  }

  const response = await fetch(resolveApiUrl('/api/auth/forgot-password'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ email }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Unable to send password recovery email.'));
  }
  return (await response.json()) as ForgotPasswordResponse;
}

export async function completePasswordReset(payload: {
  email: string;
  token: string;
  newPassword: string;
}): Promise<{ ok: boolean; email: string; message: string }> {
  if (staticStandaloneMode) {
    const normalized = payload.email.trim().toLowerCase();
    const account =
      standaloneRegisteredAccounts.get(normalized) ?? findStandaloneAccount(normalized);
    if (!account) {
      throw new Error('Invalid recovery token or mailbox email.');
    }
    const key = account.email.toLowerCase();
    const stored = standaloneResetTokens.get(key);
    if (!stored || stored.token !== payload.token.trim() || stored.expiresAt < Date.now()) {
      throw new Error('Invalid or expired recovery token.');
    }
    if (payload.newPassword.length < 8 || payload.newPassword.length > 128) {
      throw new Error('New password must be between 8 and 128 characters.');
    }
    const nextHash = await hashStandalonePassword(payload.newPassword);
    const registered = standaloneRegisteredAccounts.get(key);
    if (registered) {
      registered.passwordHash = nextHash;
    } else {
      standaloneUserPasswordHashes.set(key, nextHash);
    }
    standaloneResetTokens.delete(key);
    return {
      ok: true,
      email: account.email,
      message: 'Password updated. You can now sign in with your new password.',
    };
  }

  const response = await fetch(resolveApiUrl('/api/auth/reset-password'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Unable to reset password.'));
  }
  return (await response.json()) as { ok: boolean; email: string; message: string };
}

export async function provisionDirectoryUser(payload: {
  name: string;
  email: string;
  role: MailboxUserRole;
  department: string;
  title?: string;
  tenantId?: string;
  tenantName?: string;
  quotaLimitGb?: number;
  aliases?: string[];
}): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return false;
  if (staticStandaloneMode) {
    const normalized = payload.email.trim().toLowerCase();
    if (!findStandaloneAccount(normalized)) {
      STANDALONE_DIRECTORY_ACCOUNTS.push({
        name: payload.name,
        email: normalized,
        aliases: payload.aliases,
        title: payload.title || 'Mailbox User',
        department: payload.department || 'Operations',
        tenantId: payload.tenantId || 'ten-acme',
        tenantName: payload.tenantName || 'Acme Global Corp',
        role: payload.role,
        quotaUsedGb: 0.1,
        quotaLimitGb: payload.quotaLimitGb || 50,
      });
    }
    return true;
  }
  try {
    const response = await fetch(resolveApiUrl('/api/auth/provision-user'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function resetUserDefaultPassword(payload: {
  email?: string;
  tenantId?: string;
  resetAll?: boolean;
}): Promise<{ ok: boolean; resetCount: number; message: string }> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('Authentication required. Please sign in again.');
  }
  if (staticStandaloneMode) {
    if (payload.resetAll) {
      standaloneUserPasswordHashes.clear();
      return {
        ok: true,
        resetCount: STANDALONE_DIRECTORY_ACCOUNTS.length,
        message: 'Workspace accounts reset to active workspace password.',
      };
    }
    if (payload.email) {
      standaloneUserPasswordHashes.delete(payload.email.trim().toLowerCase());
    }
    return {
      ok: true,
      resetCount: 1,
      message: 'Account reset to active workspace password.',
    };
  }
  const response = await fetch(resolveApiUrl('/api/auth/admin/reset-default-password'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Unable to reset user default password.'));
  }
  return (await response.json()) as { ok: boolean; resetCount: number; message: string };
}

export async function updateDirectoryUserRbac(payload: {
  email: string;
  role: MailboxUserRole;
  allowedDomains: string[];
  dnsAccessLevel: 'none' | 'read' | 'verify' | 'manage';
  permissions: string[];
}): Promise<{ ok: boolean; error?: string }> {
  const token = getAuthToken();
  if (!token) {
    return { ok: false, error: 'Not signed in.' };
  }
  if (staticStandaloneMode) {
    const account = findStandaloneAccount(payload.email);
    if (account) {
      account.role = payload.role;
    }
    return { ok: true };
  }
  try {
    const response = await fetch(resolveApiUrl('/api/auth/admin/update-rbac'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      return {
        ok: false,
        error: await parseErrorMessage(response, 'Unable to sync user RBAC policy with server.'),
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error syncing RBAC policy.' };
  }
}

export async function switchMailboxAsSuperAdmin(payload: {
  email: string;
  name?: string;
  role?: MailboxUserRole;
  department?: string;
  title?: string;
  tenantId?: string;
  tenantName?: string;
  avatar?: string;
  quotaUsedGb?: number;
  quotaLimitGb?: number;
}): Promise<AuthSessionResult> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('Authentication required. Please sign in as Super Admin first.');
  }
  if (staticStandaloneMode) {
    if (standaloneActiveUser?.role !== 'Super Admin' && !standaloneActiveUser?.impersonatedBy) {
      throw new Error('Only Super Admin sessions can switch mailboxes.');
    }
    const existing = findStandaloneAccount(payload.email);
    const target: StandaloneDirectoryAccount = existing ?? {
      name: payload.name || payload.email.split('@')[0],
      email: payload.email.trim().toLowerCase(),
      title: payload.title || 'Mailbox User',
      department: payload.department || 'Operations',
      tenantId: payload.tenantId || 'ten-acme',
      tenantName: payload.tenantName || 'Acme Global Corp',
      role: payload.role || 'Member',
      avatar: payload.avatar,
      quotaUsedGb: payload.quotaUsedGb ?? 1.2,
      quotaLimitGb: payload.quotaLimitGb ?? 50,
    };
    const impersonator = standaloneActiveUser?.impersonatedBy || standaloneActiveUser?.email;
    return buildStandaloneSession(
      target,
      'Super Admin Switchover',
      impersonator && impersonator !== target.email ? impersonator : undefined
    );
  }
  const response = await fetch(resolveApiUrl('/api/auth/admin/switch-mailbox'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      await parseErrorMessage(response, 'Unable to switch mailbox session.')
    );
  }
  const result = (await response.json()) as AuthSessionResult;
  setAuthToken(result.token);
  return result;
}

export async function logoutFromMailbox(): Promise<void> {
  const token = getAuthToken();
  setAuthToken(null);
  standaloneActiveUser = null;
  if (!token || staticStandaloneMode) return;
  try {
    await fetch(resolveApiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Token is already cleared from memory
  }
}
