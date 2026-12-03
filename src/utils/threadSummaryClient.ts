import { EmailThread, ThreadSummaryResult } from '../types';
import { getAuthToken } from './authClient';

const summaryCache = new Map<string, ThreadSummaryResult>();

function getSummaryCacheKey(thread: EmailThread): string {
  const lastMsg = thread.messages[thread.messages.length - 1];
  const lastMsgId = lastMsg?.id ?? 'none';
  return `${thread.id}:${thread.messages.length}:${lastMsgId}`;
}

export function getCachedThreadSummary(thread: EmailThread): ThreadSummaryResult | null {
  return summaryCache.get(getSummaryCacheKey(thread)) ?? null;
}

export function clearThreadSummaryCache(threadId?: string): void {
  if (!threadId) {
    summaryCache.clear();
    return;
  }
  const prefix = `${threadId}:`;
  for (const key of Array.from(summaryCache.keys())) {
    if (key.startsWith(prefix)) {
      summaryCache.delete(key);
    }
  }
}

export async function fetchThreadSummary(
  thread: EmailThread,
  options?: { forceRefresh?: boolean; signal?: AbortSignal; engineId?: string }
): Promise<ThreadSummaryResult> {
  const cacheKey = `${getSummaryCacheKey(thread)}:${options?.engineId || 'default'}`;
  if (!options?.forceRefresh) {
    const cached = summaryCache.get(cacheKey);
    if (cached) {
      return cached;
    }
  }

  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch('/api/ai/summarize-thread', {
    method: 'POST',
    headers,
    signal: options?.signal,
    body: JSON.stringify({
      subject: thread.subject,
      engineId: options?.engineId,
      messages: thread.messages.map((msg) => ({
        senderName: msg.from.name,
        senderEmail: msg.from.email,
        displayTime: msg.displayTime || msg.sentAt,
        bodyParagraphs: msg.bodyParagraphs,
      })),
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
        : `AI Summarize request failed (HTTP ${response.status}).`;
    throw new Error(errMessage);
  }

  const data = payload as ThreadSummaryResult;
  if (!data || typeof data.summary !== 'string' || !data.summary.trim()) {
    throw new Error('AI Summarize returned an unexpected response format.');
  }

  summaryCache.set(cacheKey, data);
  return data;
}
