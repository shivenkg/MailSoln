import { EmailThread, SmartFolder, SmartFolderCondition } from '../types';

function evaluateCondition(thread: EmailThread, cond: SmartFolderCondition): boolean {
  const target = cond.value.trim().toLowerCase();

  switch (cond.field) {
    case 'subject': {
      const subj = thread.subject.toLowerCase();
      if (cond.operator === 'equals') return subj === target;
      if (cond.operator === 'notContains') return !subj.includes(target);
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

const FIELD_LABELS: Record<SmartFolderCondition['field'], string> = {
  from: 'Sender',
  to: 'Recipient',
  subject: 'Subject',
  body: 'Body',
  label: 'Label',
  hasAttachment: 'Has Attachment',
  isUnread: 'Unread',
  authStatus: 'SPF/DKIM/DMARC',
};

const OP_LABELS: Record<SmartFolderCondition['operator'], string> = {
  contains: 'contains',
  notContains: 'excludes',
  equals: 'is',
};

export function describeSmartFolder(folder: SmartFolder): string {
  const joiner = folder.matchMode === 'all' ? ' AND ' : ' OR ';
  return folder.conditions
    .map((c) => {
      const f = FIELD_LABELS[c.field];
      if (c.field === 'hasAttachment') return c.value === 'false' ? 'No attachments' : 'Has attachment';
      if (c.field === 'isUnread') return c.value === 'false' ? 'Already read' : 'Unread';
      if (c.field === 'authStatus') return c.value === 'pass' ? 'Auth Verified' : 'Auth Warning';
      return `${f} ${OP_LABELS[c.operator]} "${c.value}"`;
    })
    .join(joiner);
}
