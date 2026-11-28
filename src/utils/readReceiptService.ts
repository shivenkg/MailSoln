import { EmailParticipant, MessageReadReceipt, RecipientReadReceipt } from '../types';

const STORAGE_KEY = 'alphanova.readReceipts.v1';
const REMOVED_IDS_KEY = 'alphanova.readReceipts.removed.v1';

const CLIENT_AGENTS = [
  'AlphaNova Webmail · Chrome 131',
  'Apple Mail · macOS 15.2',
  'AlphaNova Mobile · iOS 19.1',
  'Outlook Desktop · IMAP IDLE',
];

function formatDisplayTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatUtcStamp(date: Date): string {
  return date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

const SEED_RECEIPTS: Record<string, MessageReadReceipt> = {
  'msg-106-1': {
    messageId: 'msg-106-1',
    trackingId: 'mdn-20261125-3310f',
    requested: true,
    requestedAt: '2026-11-25 11:10:08 UTC',
    lastSyncedAt: '2026-11-27 23:40:00 UTC',
    recipients: [
      {
        recipientEmail: 'david.okafor@acme-corp.com',
        recipientName: 'David Okafor',
        status: 'read',
        deliveredAt: '2026-11-25 11:10:11 UTC',
        readAt: '2026-11-25 11:24:19 UTC',
        displayReadTime: 'Nov 25, 11:24 AM',
        clientAgent: 'AlphaNova Webmail · Chrome 131',
        method: 'RFC 3798 MDN',
      },
    ],
  },
  'msg-116-1': {
    messageId: 'msg-116-1',
    trackingId: 'mdn-20261127-9042a',
    requested: true,
    requestedAt: '2026-11-27 09:42:00 UTC',
    lastSyncedAt: '2026-11-27 23:41:00 UTC',
    recipients: [
      {
        recipientEmail: 'elena.rostova@acme-corp.com',
        recipientName: 'Elena Rostova',
        status: 'read',
        deliveredAt: '2026-11-27 09:42:03 UTC',
        readAt: '2026-11-27 09:58:14 UTC',
        displayReadTime: '9:58 AM',
        clientAgent: 'Apple Mail · macOS 15.2',
        method: 'RFC 3798 MDN',
      },
      {
        recipientEmail: 'marcus.chen@acme-corp.com',
        recipientName: 'Marcus Chen',
        status: 'delivered',
        deliveredAt: '2026-11-27 09:42:04 UTC',
        method: 'RFC 3798 MDN',
      },
    ],
  },
};

function readRemovedIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(REMOVED_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function writeRemovedIds(ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMOVED_IDS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota restrictions
  }
}

function readStore(): Record<string, MessageReadReceipt> {
  const removed = readRemovedIds();
  const buildFiltered = (base: Record<string, MessageReadReceipt>) => {
    if (removed.size === 0) return base;
    const next: Record<string, MessageReadReceipt> = {};
    for (const [id, rec] of Object.entries(base)) {
      if (!removed.has(id)) {
        next[id] = rec;
      }
    }
    return next;
  };

  if (typeof window === 'undefined') return buildFiltered({ ...SEED_RECEIPTS });
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = buildFiltered({ ...SEED_RECEIPTS });
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Record<string, MessageReadReceipt>;
    return buildFiltered({ ...SEED_RECEIPTS, ...parsed });
  } catch {
    return buildFiltered({ ...SEED_RECEIPTS });
  }
}

function writeStore(store: Record<string, MessageReadReceipt>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota restrictions
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function getSeedReceipts(): Record<string, MessageReadReceipt> {
  return readStore();
}

export function registerReadReceiptTracking(
  messageId: string,
  recipients: EmailParticipant[],
  isScheduled = false
): MessageReadReceipt {
  const now = new Date();
  const stamp = formatUtcStamp(now);
  const trackingId = `mdn-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 6)}`;

  const record: MessageReadReceipt = {
    messageId,
    trackingId,
    requested: true,
    requestedAt: stamp,
    lastSyncedAt: stamp,
    recipients: recipients.map((rec) => ({
      recipientEmail: rec.email,
      recipientName: rec.name || rec.email.split('@')[0],
      status: isScheduled ? 'pending' : 'delivered',
      deliveredAt: isScheduled ? undefined : stamp,
      method: 'RFC 3798 MDN',
    })),
  };

  const store = readStore();
  store[messageId] = record;
  writeStore(store);
  return record;
}

export async function pollReadReceiptBackend(
  messageIds?: string[]
): Promise<Record<string, MessageReadReceipt>> {
  await delay(160);
  const store = readStore();
  const now = new Date();
  const nowStamp = formatUtcStamp(now);
  const targetIds = messageIds ?? Object.keys(store);
  let mutated = false;

  for (const id of targetIds) {
    const record = store[id];
    if (!record || !record.requested) continue;

    // Auto-progress newly sent messages (delivered > 12s ago) for the first recipient in the mock backend
    const updatedRecipients: RecipientReadReceipt[] = record.recipients.map((rec, idx) => {
      if (rec.status !== 'delivered' || !rec.deliveredAt || id === 'msg-116-1') {
        return rec;
      }
      const deliveredMs = Date.parse(rec.deliveredAt.replace(' UTC', 'Z').replace(' ', 'T'));
      const elapsedMs = Number.isNaN(deliveredMs) ? 0 : now.getTime() - deliveredMs;
      if (elapsedMs >= 12000 + idx * 8000) {
        mutated = true;
        return {
          ...rec,
          status: 'read',
          readAt: nowStamp,
          displayReadTime: formatDisplayTime(now),
          clientAgent: CLIENT_AGENTS[(id.length + idx) % CLIENT_AGENTS.length],
          method: rec.recipientEmail.endsWith('@acme-corp.com')
            ? 'RFC 3798 MDN'
            : 'IMAP SEEN Sync',
        };
      }
      return rec;
    });

    store[id] = {
      ...record,
      lastSyncedAt: nowStamp,
      recipients: updatedRecipients,
    };
  }

  if (mutated) {
    writeStore(store);
  }
  return store;
}

export async function simulateRecipientReadReceipt(
  messageId: string,
  recipientEmail?: string
): Promise<MessageReadReceipt | null> {
  await delay(140);
  const store = readStore();
  const record = store[messageId];
  if (!record) return null;

  const now = new Date();
  const nowStamp = formatUtcStamp(now);
  const display = formatDisplayTime(now);

  const nextRecord: MessageReadReceipt = {
    ...record,
    lastSyncedAt: nowStamp,
    recipients: record.recipients.map((rec, idx) => {
      const shouldMark = recipientEmail
        ? rec.recipientEmail.toLowerCase() === recipientEmail.toLowerCase()
        : rec.status !== 'read';
      if (!shouldMark) return rec;
      return {
        ...rec,
        status: 'read',
        deliveredAt: rec.deliveredAt ?? nowStamp,
        readAt: nowStamp,
        displayReadTime: display,
        clientAgent: CLIENT_AGENTS[(messageId.length + idx) % CLIENT_AGENTS.length],
        method: rec.recipientEmail.endsWith('@acme-corp.com')
          ? 'RFC 3798 MDN'
          : 'IMAP SEEN Sync',
      };
    }),
  };

  store[messageId] = nextRecord;
  writeStore(store);
  return nextRecord;
}

export type ReadReceiptDisplayState = 'pending' | 'delivered' | 'read';

export function getAggregateReceiptState(
  receipt: MessageReadReceipt
): ReadReceiptDisplayState {
  if (receipt.recipients.some((r) => r.status === 'read')) {
    return 'read';
  }
  if (receipt.recipients.length > 0 && receipt.recipients.every((r) => r.status === 'pending')) {
    return 'pending';
  }
  return 'delivered';
}

export function cycleMessageReadReceiptStatus(
  messageId: string,
  fallbackRecipients?: EmailParticipant[]
): { record: MessageReadReceipt; nextState: ReadReceiptDisplayState } | null {
  const store = readStore();
  const now = new Date();
  const nowStamp = formatUtcStamp(now);
  const display = formatDisplayTime(now);

  let record = store[messageId];
  if (!record) {
    if (!fallbackRecipients || fallbackRecipients.length === 0) return null;
    record = registerReadReceiptTracking(messageId, fallbackRecipients, true);
  }

  const currentState = getAggregateReceiptState(record);
  const nextState: ReadReceiptDisplayState =
    currentState === 'pending'
      ? 'delivered'
      : currentState === 'delivered'
        ? 'read'
        : 'pending';

  const updatedRecipients: RecipientReadReceipt[] = record.recipients.map((rec, idx) => {
    if (nextState === 'pending') {
      return {
        recipientEmail: rec.recipientEmail,
        recipientName: rec.recipientName,
        status: 'pending',
        method: 'RFC 3798 MDN',
      };
    }
    if (nextState === 'delivered') {
      return {
        recipientEmail: rec.recipientEmail,
        recipientName: rec.recipientName,
        status: 'delivered',
        deliveredAt: rec.deliveredAt ?? nowStamp,
        method: 'RFC 3798 MDN',
      };
    }
    return {
      ...rec,
      status: 'read',
      deliveredAt: rec.deliveredAt ?? nowStamp,
      readAt: nowStamp,
      displayReadTime: display,
      clientAgent:
        rec.clientAgent ?? CLIENT_AGENTS[(messageId.length + idx) % CLIENT_AGENTS.length],
      method: 'RFC 3798 MDN',
    };
  });

  const nextRecord: MessageReadReceipt = {
    ...record,
    requested: true,
    lastSyncedAt: nowStamp,
    recipients: updatedRecipients,
  };

  store[messageId] = nextRecord;
  writeStore(store);
  return { record: nextRecord, nextState };
}

export function removeReadReceiptTracking(messageId: string): void {
  const removed = readRemovedIds();
  removed.add(messageId);
  writeRemovedIds(removed);

  const store = readStore();
  if (messageId in store) {
    delete store[messageId];
    writeStore(store);
  }
}

export function resetReadReceiptBackend(): Record<string, MessageReadReceipt> {
  writeRemovedIds(new Set());
  writeStore({ ...SEED_RECEIPTS });
  return { ...SEED_RECEIPTS };
}
