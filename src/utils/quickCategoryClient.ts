import { EmailThread, QuickCategoryResult } from '../types';
import { getAuthToken } from './authClient';

const suggestionCache = new Map<string, QuickCategoryResult>();

export function getCachedQuickCategory(threadId: string): QuickCategoryResult | null {
  return suggestionCache.get(threadId) ?? null;
}

export function clearQuickCategoryCache(threadId?: string): void {
  if (threadId) {
    suggestionCache.delete(threadId);
  } else {
    suggestionCache.clear();
  }
}

export async function fetchQuickCategorySuggestions(
  thread: EmailThread,
  existingFolders: string[],
  options?: { forceRefresh?: boolean; signal?: AbortSignal; engineId?: string }
): Promise<QuickCategoryResult> {
  const cacheKey = `${thread.id}:${options?.engineId || 'default'}`;
  if (!options?.forceRefresh) {
    const cached = suggestionCache.get(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const primaryMsg = thread.messages[0] ?? thread.messages[thread.messages.length - 1];
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch('/api/ai/quick-category', {
    method: 'POST',
    headers,
    signal: options?.signal,
    body: JSON.stringify({
      subject: thread.subject,
      senderName: primaryMsg?.from.name ?? '',
      senderEmail: primaryMsg?.from.email ?? '',
      snippet: thread.snippet,
      existingFolders,
      engineId: options?.engineId,
    }),
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errMessage =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Quick Category request failed (HTTP ${response.status}).`;
    throw new Error(errMessage);
  }

  const data = payload as QuickCategoryResult;
  if (!data || !Array.isArray(data.suggestions) || data.suggestions.length === 0) {
    throw new Error('Quick Category returned an unexpected response format.');
  }

  suggestionCache.set(cacheKey, data);
  return data;
}
