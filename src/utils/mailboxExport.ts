import {
  EmailThread,
  MailboxExportFormat,
  MailboxExportScope,
} from '../types';

export interface MailboxExportArtifact {
  payload: string;
  sizeBytes: number;
  threadsCount: number;
  messagesCount: number;
  filename: string;
  sha256Preview: string;
}

interface ExportAccountContext {
  name: string;
  email: string;
  tenantName: string;
}

function computeDigestPreview(input: string): string {
  // Deterministic 32-bit FNV-1a pair formatted as a hex fingerprint for export manifests
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${hex1}…${hex2}`;
}

export function filterThreadsForExport(
  threads: EmailThread[],
  scope: MailboxExportScope
): EmailThread[] {
  if (scope === 'exclude_spam_trash') {
    return threads.filter((t) => t.folder !== 'spam' && t.folder !== 'trash');
  }
  return threads;
}

function formatMboxCtime(isoString: string): string {
  const parsed = new Date(isoString);
  const d = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const day = days[d.getUTCDay()];
  const month = months[d.getUTCMonth()];
  const dateNum = String(d.getUTCDate()).padStart(2, ' ');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${day} ${month} ${dateNum} ${hh}:${mm}:${ss} ${d.getUTCFullYear()}`;
}

function escapeMboxFromLines(text: string): string {
  return text.replace(/^(>*From )/gm, '>$1');
}

export function buildMailboxExportArtifact(
  allThreads: EmailThread[],
  account: ExportAccountContext,
  options: {
    format: MailboxExportFormat;
    scope: MailboxExportScope;
    includeAttachmentsMeta: boolean;
  }
): MailboxExportArtifact {
  const threads = filterThreadsForExport(allThreads, options.scope);
  const exportedAt = new Date().toISOString();
  const dateSlug = exportedAt.slice(0, 10);
  const safeEmailSlug = account.email.replace(/[^a-z0-9._-]/gi, '_');

  let messagesCount = 0;
  for (const t of threads) {
    messagesCount += t.messages.length;
  }

  if (options.format === 'json') {
    const folderSummary: Record<string, number> = {};
    for (const t of threads) {
      folderSummary[t.folder] = (folderSummary[t.folder] ?? 0) + 1;
    }

    const doc = {
      schemaVersion: 'alphanova-mailbox-export/1.0',
      exportedAt,
      account: {
        name: account.name,
        email: account.email,
        organization: account.tenantName,
      },
      scope: options.scope,
      summary: {
        threadsCount: threads.length,
        messagesCount,
        folderBreakdown: folderSummary,
      },
      threads: threads.map((t) => ({
        id: t.id,
        subject: t.subject,
        folder: t.folder,
        labels: t.labels,
        isUnread: t.isUnread,
        isStarred: t.isStarred,
        isFlagged: Boolean(t.isFlagged),
        archivedByRuleName: t.archivedByRuleName ?? null,
        updatedAt: t.updatedAt,
        messages: t.messages.map((m) => ({
          id: m.id,
          messageId: m.auth.messageId,
          sentAt: m.sentAt,
          from: m.from,
          to: m.to,
          cc: m.cc ?? [],
          bcc: m.bcc ?? [],
          body: m.bodyParagraphs.join('\n\n'),
          authentication: {
            spf: m.auth.spf,
            dkim: m.auth.dkim,
            dmarc: m.auth.dmarc,
            tlsVersion: m.auth.tlsVersion,
            mtaSts: m.auth.mtaSts,
            sourceIp: m.auth.sourceIp,
          },
          ...(options.includeAttachmentsMeta
            ? {
                attachments: m.attachments.map((att) => ({
                  filename: att.filename,
                  mimeType: att.mimeType,
                  sizeBytes: att.sizeBytes,
                  sha256: att.sha256,
                })),
              }
            : {}),
        })),
      })),
    };

    const payload = JSON.stringify(doc, null, 2);
    const sizeBytes = new Blob([payload]).size;
    return {
      payload,
      sizeBytes,
      threadsCount: threads.length,
      messagesCount,
      filename: `alphanova-mailbox-${safeEmailSlug}-${dateSlug}.json`,
      sha256Preview: computeDigestPreview(payload),
    };
  }

  // RFC 4155 MBOX format
  const mboxEntries: string[] = [];
  for (const thread of threads) {
    for (const msg of thread.messages) {
      const parsedDate = new Date(msg.sentAt);
      const rfcDate = Number.isNaN(parsedDate.getTime())
        ? new Date().toUTCString()
        : parsedDate.toUTCString();
      const fromLine = `From ${msg.from.email || 'MAILER-DAEMON'} ${formatMboxCtime(msg.sentAt)}`;
      const toHeader = msg.to
        .map((r) => (r.name ? `"${r.name}" <${r.email}>` : r.email))
        .join(', ');
      const ccHeader =
        msg.cc && msg.cc.length > 0
          ? `Cc: ${msg.cc.map((c) => (c.name ? `"${c.name}" <${c.email}>` : c.email)).join(', ')}`
          : null;

      const headers = [
        fromLine,
        `Message-ID: ${msg.auth.messageId}`,
        `Date: ${rfcDate}`,
        `From: "${msg.from.name}" <${msg.from.email}>`,
        `To: ${toHeader}`,
        ...(ccHeader ? [ccHeader] : []),
        `Subject: ${thread.subject}`,
        `X-AlphaNova-Thread-ID: ${thread.id}`,
        `X-AlphaNova-Folder: ${thread.folder}`,
        ...(thread.labels.length > 0 ? [`X-AlphaNova-Labels: ${thread.labels.join(', ')}`] : []),
        `Authentication-Results: mx.alphanova; spf=${msg.auth.spf}; dkim=${msg.auth.dkim}; dmarc=${msg.auth.dmarc}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
      ];

      let body = escapeMboxFromLines(msg.bodyParagraphs.join('\n\n'));
      if (options.includeAttachmentsMeta && msg.attachments.length > 0) {
        const manifest = msg.attachments
          .map(
            (att) =>
              `- ${att.filename} (${att.mimeType}, ${att.sizeBytes} bytes, sha256:${att.sha256})`
          )
          .join('\n');
        body = `${body}\n\n[Attachments Manifest]\n${manifest}`;
      }

      mboxEntries.push(`${headers.join('\n')}\n\n${body}\n`);
    }
  }

  const payload = mboxEntries.join('\n');
  const sizeBytes = new Blob([payload]).size;
  return {
    payload,
    sizeBytes,
    threadsCount: threads.length,
    messagesCount,
    filename: `alphanova-mailbox-${safeEmailSlug}-${dateSlug}.mbox`,
    sha256Preview: computeDigestPreview(payload),
  };
}

export function triggerArchiveDownload(
  filename: string,
  payload: string,
  format: MailboxExportFormat
): void {
  const mimeType =
    format === 'json' ? 'application/json;charset=utf-8' : 'application/mbox;charset=utf-8';
  const blob = new Blob([payload], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatExportSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
