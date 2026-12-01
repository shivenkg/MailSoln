import { AuthStatusResponse, AuthenticatedMailboxUser, ForgotPasswordResponse } from '../types';

// Session Bearer token is held exclusively in JS memory (never localStorage or sessionStorage).
let activeBearerToken: string | null = null;

export function getAuthToken(): string | null {
  return activeBearerToken;
}

export function setAuthToken(token: string | null): void {
  activeBearerToken = token;
}

export interface AuthSessionResult {
  token: string;
  expiresAt: string;
  user: AuthenticatedMailboxUser;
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
  const response = await fetch('/api/auth/status', {
    method: 'GET',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Unable to check mailbox authentication status.'));
  }
  return (await response.json()) as AuthStatusResponse;
}

export async function setupInitialWorkspacePassword(payload: {
  email: string;
  password: string;
}): Promise<AuthSessionResult> {
  const response = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const response = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const response = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  const response = await fetch('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
  role: 'Super Admin' | 'Tenant Admin' | 'Security Auditor' | 'Member';
  department: string;
  title?: string;
  tenantId?: string;
  tenantName?: string;
  quotaLimitGb?: number;
  aliases?: string[];
}): Promise<boolean> {
  const token = getAuthToken();
  if (!token) return false;
  try {
    const response = await fetch('/api/auth/provision-user', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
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
  const response = await fetch('/api/auth/admin/reset-default-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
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
  role: 'Super Admin' | 'Tenant Admin' | 'Security Auditor' | 'Member';
  allowedDomains: string[];
  dnsAccessLevel: 'none' | 'read' | 'verify' | 'manage';
  permissions: string[];
}): Promise<{ ok: boolean; error?: string }> {
  const token = getAuthToken();
  if (!token) {
    return { ok: false, error: 'Not signed in.' };
  }
  try {
    const response = await fetch('/api/auth/admin/update-rbac', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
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
  role?: 'Super Admin' | 'Tenant Admin' | 'Security Auditor' | 'Member';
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
  const response = await fetch('/api/auth/admin/switch-mailbox', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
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
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Token is already cleared from memory
  }
}
