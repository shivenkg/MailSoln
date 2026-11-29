import { EmailThread, SmartFolder, SmartFolderCondition } from '../types';

function extractSenderDomains(thread: EmailThread): string[] {
  const domains = new Set<string>();
  for (const msg of thread.messages) {
    const email = (msg.from.email || '').trim().toLowerCase();
    const atIdx = email.lastIndexOf('@');
    if (atIdx !== -1 && atIdx < email.length - 1) {
      domains.add(email.slice(atIdx + 1));
    }
  }
  return Array.from(domains);
}

function parsePatternTokens(raw: string): string[] {
  return raw
    .split(/[,;|]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

function normalizeDomainToken(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '');
}

function evaluateCondition(thread: EmailThread, cond: SmartFolderCondition): boolean {
  const target = cond.value.trim().toLowerCase();

  switch (cond.field) {
    case 'senderDomain': {
      const domains = extractSenderDomains(thread);
      if (domains.length === 0) return false;
      const normalizedTarget = normalizeDomainToken(target);
      if (!normalizedTarget) return false;

      if (cond.operator === 'equals') {
        return domains.some((d) => d === normalizedTarget);
      }
      if (cond.operator === 'notContains') {
        const excludedTokens = parsePatternTokens(target).map(normalizeDomainToken).filter(Boolean);
        return excludedTokens.every((tok) => !domains.some((d) => d.includes(tok)));
      }
      if (cond.operator === 'matchesAny') {
        const domainTokens = parsePatternTokens(target).map(normalizeDomainToken).filter(Boolean);
        if (domainTokens.length === 0) return false;
        return domainTokens.some((tok) =>
          domains.some((d) => d === tok || d.endsWith(`.${tok}`) || d.includes(tok))
        );
      }
      if (cond.operator === 'matchesRegex') {
        try {
          const regex = new RegExp(cond.value.trim(), 'i');
          return domains.some((d) => regex.test(d));
        } catch {
          return domains.some((d) => d.includes(normalizedTarget));
        }
      }
      return domains.some((d) => d.includes(normalizedTarget));
    }

    case 'bodyPattern': {
      const bodyRaw = thread.messages.flatMap((m) => m.bodyParagraphs).join('\n');
      const bodyLower = bodyRaw.toLowerCase();
      if (!target) return false;

      if (cond.operator === 'matchesRegex') {
        try {
          const regex = new RegExp(cond.value.trim(), 'i');
          return regex.test(bodyRaw);
        } catch {
          return bodyLower.includes(target);
        }
      }

      const keywords = parsePatternTokens(target);
      if (keywords.length === 0) return false;

      if (cond.operator === 'matchesAll') {
        return keywords.every((kw) => bodyLower.includes(kw));
      }
      if (cond.operator === 'notContains') {
        return keywords.every((kw) => !bodyLower.includes(kw));
      }
      if (cond.operator === 'equals') {
        return bodyLower.trim() === target;
      }
      // matchesAny or contains: match any keyword pattern in body
      return keywords.some((kw) => bodyLower.includes(kw));
    }

    case 'subject': {
      const subj = thread.subject.toLowerCase();
      if (cond.operator === 'equals') return subj === target;
      if (cond.operator === 'notContains') return !subj.includes(target);
      if (cond.operator === 'matchesAny') {
        const tokens = parsePatternTokens(target);
        return tokens.some((tok) => subj.includes(tok));
      }
      if (cond.operator === 'matchesAll') {
        const tokens = parsePatternTokens(target);
        return tokens.length > 0 && tokens.every((tok) => subj.includes(tok));
      }
      if (cond.operator === 'matchesRegex') {
        try {
          return new RegExp(cond.value.trim(), 'i').test(thread.subject);
        } catch {
          return subj.includes(target);
        }
      }
      return subj.includes(target);
    }

    case 'from': {
      const senders = thread.messages
        .map((m) => `${m.from.name} ${m.from.email}`.toLowerCase())
        .join(' ');
      if (cond.operator === 'equals') {
        return thread.messages.some((m) => m.from.email.toLowerCase() === target);
      }
      if (cond.operator === 'notContains') {
        return !thread.messages.some((m) =>
          `${m.from.name} ${m.from.email}`.toLowerCase().includes(target)
        );
      }
      return senders.includes(target);
    }

    case 'to': {
      const recipients = thread.messages
        .flatMap((m) => [...m.to, ...(m.cc ?? [])])
        .map((r) => `${r.name} ${r.email}`.toLowerCase())
        .join(' ');
      if (cond.operator === 'equals') {
        return thread.messages
          .flatMap((m) => [...m.to, ...(m.cc ?? [])])
          .some((r) => r.email.toLowerCase() === target);
      }
      if (cond.operator === 'notContains') return !recipients.includes(target);
      return recipients.includes(target);
    }

    case 'body': {
      const body = thread.messages
        .flatMap((m) => m.bodyParagraphs)
        .join(' ')
        .toLowerCase();
      if (cond.operator === 'equals') return body === target;
      if (cond.operator === 'notContains') return !body.includes(target);
      return body.includes(target);
    }

    case 'label': {
      const labelsLower = thread.labels.map((l) => l.toLowerCase());
      if (cond.operator === 'notContains') {
        return !labelsLower.some((l) => l.includes(target));
      }
      if (cond.operator === 'equals') {
        return labelsLower.includes(target);
      }
      return labelsLower.some((l) => l.includes(target));
    }

    case 'hasAttachment': {
      const hasAtt = thread.messages.some((m) => m.attachments.length > 0);
      const wantTrue = target !== 'false';
      return hasAtt === wantTrue;
    }

    case 'isUnread': {
      const wantUnread = target !== 'false';
      return thread.isUnread === wantUnread;
    }

    case 'authStatus': {
      const latest = thread.messages[thread.messages.length - 1];
      if (!latest) return false;
      const allPass =
        latest.auth.spf === 'pass' &&
        latest.auth.dkim === 'pass' &&
        latest.auth.dmarc === 'pass';
      if (target === 'pass') return allPass;
      return !allPass;
    }

    default:
      return false;
  }
}

export function evaluateSmartFolder(thread: EmailThread, folder: SmartFolder): boolean {
  if (!folder.includeSpamAndTrash && (thread.folder === 'trash' || thread.folder === 'spam')) {
    return false;
  }
  if (folder.conditions.length === 0) return false;

  if (folder.matchMode === 'all') {
    return folder.conditions.every((cond) => evaluateCondition(thread, cond));
  }
  return folder.conditions.some((cond) => evaluateCondition(thread, cond));
}

export interface AutoClassificationSweepResult {
  nextThreads: EmailThread[];
  nextSmartFolders: SmartFolder[];
  matchedThreadCount: number;
  updatedThreadCount: number;
  appliedLabels: string[];
  ruleHits: Array<{ folderId: string; folderName: string; count: number }>;
}

/**
 * Evaluates active Automatic Classification Rules on Smart Folders and applies
 * configured classification metadata (labels, flags, high importance, pin) to matching threads.
 */
export function runSmartFolderAutoClassification(
  threads: EmailThread[],
  smartFolders: SmartFolder[],
  targetSmartFolderId?: string,
  now: Date = new Date()
): AutoClassificationSweepResult {
  const targetFolders = smartFolders.filter((sf) => {
    if (targetSmartFolderId && sf.id !== targetSmartFolderId) return false;
    return Boolean(sf.autoClassify?.enabled);
  });

  if (targetFolders.length === 0) {
    return {
      nextThreads: threads,
      nextSmartFolders: smartFolders,
      matchedThreadCount: 0,
      updatedThreadCount: 0,
      appliedLabels: [],
      ruleHits: [],
    };
  }

  const runStamp = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  const hitCountByFolderId = new Map<string, number>();
  const matchedThreadIds = new Set<string>();
  const appliedLabelsSet = new Set<string>();
  let updatedThreadCount = 0;

  const nextThreads = threads.map((thread) => {
    let nextThread = thread;
    let changed = false;

    for (const sf of targetFolders) {
      if (!evaluateSmartFolder(nextThread, sf)) continue;

      matchedThreadIds.add(thread.id);
      hitCountByFolderId.set(sf.id, (hitCountByFolderId.get(sf.id) ?? 0) + 1);

      const cfg = sf.autoClassify;
      if (!cfg) continue;

      const labelToApply = cfg.applyLabel?.trim();
      if (labelToApply) {
        const hasLabel = nextThread.labels.some(
          (l) => l.toLowerCase() === labelToApply.toLowerCase()
        );
        if (!hasLabel) {
          nextThread = {
            ...nextThread,
            labels: [...nextThread.labels, labelToApply],
          };
          changed = true;
        }
        appliedLabelsSet.add(labelToApply);
      }

      if (cfg.markHighImportance && nextThread.importance !== 'high') {
        nextThread = { ...nextThread, importance: 'high' };
        changed = true;
      }

      if (cfg.flagMatched && !nextThread.isFlagged) {
        nextThread = { ...nextThread, isFlagged: true };
        changed = true;
      }

      if (cfg.pinMatched && !nextThread.isPinned) {
        nextThread = { ...nextThread, isPinned: true };
        changed = true;
      }
    }

    if (changed) {
      updatedThreadCount += 1;
    }
    return nextThread;
  });

  const nextSmartFolders = smartFolders.map((sf) => {
    const wasEvaluated = targetFolders.some((t) => t.id === sf.id);
    if (!wasEvaluated || !sf.autoClassify) return sf;
    return {
      ...sf,
      autoClassify: {
        ...sf.autoClassify,
        lastRunAt: runStamp,
        classifiedCount: hitCountByFolderId.get(sf.id) ?? 0,
      },
    };
  });

  const ruleHits = targetFolders.map((sf) => ({
    folderId: sf.id,
    folderName: sf.name,
    count: hitCountByFolderId.get(sf.id) ?? 0,
  }));

  return {
    nextThreads,
    nextSmartFolders,
    matchedThreadCount: matchedThreadIds.size,
    updatedThreadCount,
    appliedLabels: Array.from(appliedLabelsSet),
    ruleHits,
  };
}

const FIELD_LABELS: Record<SmartFolderCondition['field'], string> = {
  senderDomain: 'Sender Domain',
  hasAttachment: 'Attachment',
  bodyPattern: 'Body Keywords',
  from: 'Sender',
  to: 'Recipient',
  subject: 'Subject',
  body: 'Body',
  label: 'Label',
  isUnread: 'Unread',
  authStatus: 'SPF/DKIM/DMARC',
};

const OP_LABELS: Record<SmartFolderCondition['operator'], string> = {
  contains: 'contains',
  notContains: 'excludes',
  equals: 'is',
  matchesAny: 'matches any of',
  matchesAll: 'matches all of',
  matchesRegex: 'matches regex',
};

export function describeSmartFolder(folder: SmartFolder): string {
  const joiner = folder.matchMode === 'all' ? ' AND ' : ' OR ';
  return folder.conditions
    .map((c) => {
      const f = FIELD_LABELS[c.field];
      if (c.field === 'hasAttachment') {
        return c.value === 'false' ? 'No attachments' : 'Has attachment';
      }
      if (c.field === 'isUnread') return c.value === 'false' ? 'Already read' : 'Unread';
      if (c.field === 'authStatus') return c.value === 'pass' ? 'Auth Verified' : 'Auth Warning';
      return `${f} ${OP_LABELS[c.operator]} "${c.value}"`;
    })
    .join(joiner);
}

export function describeAutoClassifyActions(folder: SmartFolder): string {
  const cfg = folder.autoClassify;
  if (!cfg?.enabled) return 'Manual Smart Folder';
  const parts: string[] = [];
  if (cfg.applyLabel?.trim()) parts.push(`Label "${cfg.applyLabel.trim()}"`);
  if (cfg.flagMatched) parts.push('Flag');
  if (cfg.markHighImportance) parts.push('High Importance');
  if (cfg.pinMatched) parts.push('Pin');
  return parts.length > 0 ? `Auto-Classify → ${parts.join(' + ')}` : 'Auto-Classify Active';
}
