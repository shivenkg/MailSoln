import { AuthStatusResponse, AuthenticatedMailboxUser } from '../types';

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
