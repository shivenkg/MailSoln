import { AutoArchiveRule, EmailThread } from '../types';

const EXCLUDED_SYSTEM_FOLDERS = new Set([
  'archive',
  'trash',
  'spam',
  'drafts',
  'scheduled',
]);

export function getThreadLatestDate(thread: EmailThread): Date | null {
  const lastMsg = thread.messages[thread.messages.length - 1];
  if (!lastMsg?.sentAt) return null;
  const parsed = new Date(lastMsg.sentAt);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getThreadAgeDays(thread: EmailThread, referenceDate = new Date()): number {
  const latest = getThreadLatestDate(thread);
  if (!latest) return 0;
  const diffMs = referenceDate.getTime() - latest.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function doesThreadMatchAutoArchiveRule(
  thread: EmailThread,
  rule: AutoArchiveRule,
  referenceDate = new Date()
): boolean {
  if (EXCLUDED_SYSTEM_FOLDERS.has(thread.folder)) {
    return false;
  }

  if (rule.sourceFolder === 'inbox' && thread.folder !== 'inbox') {
    return false;
  }
  if (rule.sourceFolder === 'sent' && thread.folder !== 'sent') {
    return false;
  }

  if (rule.excludeStarred && thread.isStarred) {
    return false;
  }

  if (rule.excludeFlagged && (thread.isFlagged || thread.labels.includes('Legal Hold'))) {
    return false;
  }

  if (rule.onlyRead && thread.isUnread) {
    return false;
  }

  const ageDays = getThreadAgeDays(thread, referenceDate);
  if (ageDays < Math.max(0, rule.olderThanDays)) {
    return false;
  }

  if (rule.senderContains && rule.senderContains.trim()) {
    const q = rule.senderContains.trim().toLowerCase();
    const senderHit = thread.messages.some(
      (m) =>
        m.from.email.toLowerCase().includes(q) || m.from.name.toLowerCase().includes(q)
    );
    if (!senderHit) return false;
  }

  if (rule.subjectContains && rule.subjectContains.trim()) {
    const q = rule.subjectContains.trim().toLowerCase();
    if (!thread.subject.toLowerCase().includes(q)) return false;
  }

  if (rule.labelFilter && rule.labelFilter.trim()) {
    if (!thread.labels.includes(rule.labelFilter.trim())) return false;
  }

  return true;
}

export function countMatchingThreadsForRule(
  threads: EmailThread[],
  rule: AutoArchiveRule,
  referenceDate = new Date()
): number {
  return threads.filter((t) => doesThreadMatchAutoArchiveRule(t, rule, referenceDate)).length;
}

export interface AutoArchiveSweepResult {
  nextThreads: EmailThread[];
  nextRules: AutoArchiveRule[];
  archivedCount: number;
  archivedThreadIds: string[];
  ruleHits: Array<{ ruleName: string; count: number }>;
}

/**
 * Evaluates all enabled auto-archive rules against the current mailbox threads.
 * Each thread is matched by the first enabled rule that qualifies and moved to 'archive'.
 */
export function runAutoArchiveSweep(
  threads: EmailThread[],
  rules: AutoArchiveRule[],
  referenceDate = new Date()
): AutoArchiveSweepResult {
  const activeRules = rules.filter((r) => r.enabled);
  const runStamp = referenceDate.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });

  if (activeRules.length === 0) {
    return {
      nextThreads: threads,
      nextRules: rules,
      archivedCount: 0,
      archivedThreadIds: [],
      ruleHits: [],
    };
  }

  const hitCounts: Record<string, number> = {};
  const archivedThreadIds: string[] = [];

  const nextThreads = threads.map((thread) => {
    for (const rule of activeRules) {
      if (doesThreadMatchAutoArchiveRule(thread, rule, referenceDate)) {
        hitCounts[rule.id] = (hitCounts[rule.id] ?? 0) + 1;
        archivedThreadIds.push(thread.id);
        return {
          ...thread,
          folder: 'archive',
          archivedByRuleName: rule.name,
          archivedAt: runStamp,
        };
      }
    }
    return thread;
  });

  const nextRules = rules.map((rule) => {
    if (!rule.enabled) return rule;
    const hits = hitCounts[rule.id] ?? 0;
    return {
      ...rule,
      archivedCount: rule.archivedCount + hits,
      lastRunAt: runStamp,
    };
  });

  const ruleHits = activeRules
    .filter((r) => (hitCounts[r.id] ?? 0) > 0)
    .map((r) => ({ ruleName: r.name, count: hitCounts[r.id] }));

  return {
    nextThreads,
    nextRules,
    archivedCount: archivedThreadIds.length,
    archivedThreadIds,
    ruleHits,
  };
}

export function describeAutoArchiveRule(rule: AutoArchiveRule): string {
  const scopeLabel =
    rule.sourceFolder === 'inbox'
      ? 'Inbox'
      : rule.sourceFolder === 'sent'
        ? 'Sent'
        : 'All active folders';

  const parts: string[] = [
    scopeLabel,
    rule.olderThanDays === 0 ? 'Any age' : `Older than ${rule.olderThanDays}d`,
  ];

  const skips: string[] = [];
  if (rule.excludeStarred) skips.push('starred');
  if (rule.excludeFlagged) skips.push('flagged');
  if (skips.length > 0) {
    parts.push(`Skip ${skips.join(' & ')}`);
  }

  if (rule.onlyRead) {
    parts.push('Read only');
  }
  if (rule.senderContains?.trim()) {
    parts.push(`From "${rule.senderContains.trim()}"`);
  }
  if (rule.subjectContains?.trim()) {
    parts.push(`Subject "${rule.subjectContains.trim()}"`);
  }
  if (rule.labelFilter?.trim()) {
    parts.push(`Label: ${rule.labelFilter.trim()}`);
  }

  return parts.join(' · ');
}
