import { EmailThread, MailRule, SmartFolder, SmartFolderCondition } from '../types';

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

export interface SmartFolderColorTheme {
  id: string;
  dotClass: string;
  chipClass: string;
  leftBarClass: string;
  textClass: string;
}

const SMART_FOLDER_PALETTE: SmartFolderColorTheme[] = [
  {
    id: 'indigo',
    dotClass: 'bg-indigo-600 dark:bg-indigo-400',
    chipClass:
      'border-indigo-200/90 bg-indigo-50/90 text-indigo-800 dark:border-indigo-800/80 dark:bg-indigo-950/60 dark:text-indigo-200',
    leftBarClass: 'border-l-indigo-500 dark:border-l-indigo-400',
    textClass: 'text-indigo-700 dark:text-indigo-300',
  },
  {
    id: 'violet',
    dotClass: 'bg-violet-600 dark:bg-violet-400',
    chipClass:
      'border-violet-200/90 bg-violet-50/90 text-violet-800 dark:border-violet-800/80 dark:bg-violet-950/60 dark:text-violet-200',
    leftBarClass: 'border-l-violet-500 dark:border-l-violet-400',
    textClass: 'text-violet-700 dark:text-violet-300',
  },
  {
    id: 'emerald',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    chipClass:
      'border-emerald-200/90 bg-emerald-50/90 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-200',
    leftBarClass: 'border-l-emerald-500 dark:border-l-emerald-400',
    textClass: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'amber',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    chipClass:
      'border-amber-200/90 bg-amber-50/90 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-200',
    leftBarClass: 'border-l-amber-500 dark:border-l-amber-400',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'rose',
    dotClass: 'bg-rose-600 dark:bg-rose-400',
    chipClass:
      'border-rose-200/90 bg-rose-50/90 text-rose-800 dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-200',
    leftBarClass: 'border-l-rose-500 dark:border-l-rose-400',
    textClass: 'text-rose-700 dark:text-rose-300',
  },
  {
    id: 'cyan',
    dotClass: 'bg-cyan-600 dark:bg-cyan-400',
    chipClass:
      'border-cyan-200/90 bg-cyan-50/90 text-cyan-800 dark:border-cyan-800/80 dark:bg-cyan-950/60 dark:text-cyan-200',
    leftBarClass: 'border-l-cyan-500 dark:border-l-cyan-400',
    textClass: 'text-cyan-700 dark:text-cyan-300',
  },
  {
    id: 'teal',
    dotClass: 'bg-teal-600 dark:bg-teal-400',
    chipClass:
      'border-teal-200/90 bg-teal-50/90 text-teal-800 dark:border-teal-800/80 dark:bg-teal-950/60 dark:text-teal-200',
    leftBarClass: 'border-l-teal-500 dark:border-l-teal-400',
    textClass: 'text-teal-700 dark:text-teal-300',
  },
  {
    id: 'fuchsia',
    dotClass: 'bg-fuchsia-600 dark:bg-fuchsia-400',
    chipClass:
      'border-fuchsia-200/90 bg-fuchsia-50/90 text-fuchsia-800 dark:border-fuchsia-800/80 dark:bg-fuchsia-950/60 dark:text-fuchsia-200',
    leftBarClass: 'border-l-fuchsia-500 dark:border-l-fuchsia-400',
    textClass: 'text-fuchsia-700 dark:text-fuchsia-300',
  },
];

export function getSmartFolderColorTheme(
  folderOrId: Pick<SmartFolder, 'id' | 'name'> | string,
  index?: number
): SmartFolderColorTheme {
  const key =
    typeof folderOrId === 'string'
      ? folderOrId.toLowerCase()
      : `${folderOrId.id} ${folderOrId.name}`.toLowerCase();

  if (key.includes('compliance') || key.includes('legal') || key.includes('audit')) {
    return SMART_FOLDER_PALETTE[1]; // violet
  }
  if (key.includes('security') || key.includes('alert') || key.includes('incident') || key.includes('dmarc')) {
    return SMART_FOLDER_PALETTE[4]; // rose
  }
  if (key.includes('external') || key.includes('verified') || key.includes('vendor')) {
    return SMART_FOLDER_PALETTE[2]; // emerald
  }
  if (key.includes('finance') || key.includes('invoice') || key.includes('executive') || key.includes('vip')) {
    return SMART_FOLDER_PALETTE[3]; // amber
  }
  if (key.includes('internal') || key.includes('docs') || key.includes('files') || key.includes('engineering')) {
    return SMART_FOLDER_PALETTE[0]; // indigo
  }

  if (typeof index === 'number' && index >= 0) {
    return SMART_FOLDER_PALETTE[index % SMART_FOLDER_PALETTE.length];
  }

  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return SMART_FOLDER_PALETTE[hash % SMART_FOLDER_PALETTE.length];
}

export interface ThreadClassificationIndicator {
  id: string;
  kind: 'smartFolder' | 'mailRule';
  label: string;
  smartFolderId?: string;
  isAutoClassify: boolean;
  tooltip: string;
  theme: SmartFolderColorTheme;
}

function doesMailRuleMatchThread(thread: EmailThread, rule: MailRule): boolean {
  if (!rule.enabled) return false;
  const val = rule.conditionValue.trim().toLowerCase();
  if (!val) return false;

  switch (rule.conditionField) {
    case 'from':
      return thread.messages.some((m) =>
        `${m.from.name} ${m.from.email}`.toLowerCase().includes(val)
      );
    case 'subject':
      return thread.subject.toLowerCase().includes(val);
    case 'to':
      return thread.messages.some((m) =>
        [...m.to, ...(m.cc ?? [])].some((r) =>
          `${r.name} ${r.email}`.toLowerCase().includes(val)
        )
      );
    default:
      return false;
  }
}

export function getThreadClassificationIndicators(
  thread: EmailThread,
  smartFolders: SmartFolder[],
  rules: MailRule[] = []
): ThreadClassificationIndicator[] {
  const results: ThreadClassificationIndicator[] = [];

  smartFolders.forEach((sf, idx) => {
    if (!evaluateSmartFolder(thread, sf)) return;
    const isAuto = Boolean(sf.autoClassify?.enabled);
    const theme = getSmartFolderColorTheme(sf, idx);
    results.push({
      id: `sf-${sf.id}`,
      kind: 'smartFolder',
      label: sf.name,
      smartFolderId: sf.id,
      isAutoClassify: isAuto,
      tooltip: `${isAuto ? 'Auto-Classification Rule' : 'Smart Folder'}: ${sf.name} (${describeSmartFolder(sf)})`,
      theme,
    });
  });

  rules.forEach((rule, idx) => {
    if (!doesMailRuleMatchThread(thread, rule)) return;
    const theme = getSmartFolderColorTheme(`rule-${rule.id}-${rule.name}`, idx + 3);
    results.push({
      id: `rule-${rule.id}`,
      kind: 'mailRule',
      label: rule.name,
      isAutoClassify: true,
      tooltip: `Mail Rule: ${rule.name} (${rule.conditionField} contains "${rule.conditionValue}" -> ${rule.actionType}${
        rule.actionTarget ? ` ${rule.actionTarget}` : ''
      })`,
      theme,
    });
  });

  return results;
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
