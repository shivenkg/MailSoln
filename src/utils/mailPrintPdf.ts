import { EmailThread } from '../types';

export interface PrintPdfUserContext {
  name?: string;
  email?: string;
  department?: string;
  machineUserId?: string;
  includeBookmark?: boolean;
}

interface ResolvedAuditMeta {
  userName: string;
  userEmail: string;
  machineUserId: string;
  formattedDateTime: string;
  pdfDateStamp: string;
}

const WORKSTATION_TAG_STORAGE_KEY = 'alphanova.workstationTag.v1';

function detectPlatformCode(): string {
  if (typeof navigator === 'undefined') return 'SYS';
  const ua = (navigator.userAgent || '').toLowerCase();
  const platform = (navigator.platform || '').toLowerCase();
  if (platform.includes('win') || ua.includes('windows')) return 'WIN';
  if (platform.includes('mac') || ua.includes('mac os')) return 'MAC';
  if (ua.includes('android')) return 'AND';
  if (ua.includes('iphone') || ua.includes('ipad')) return 'IOS';
  if (platform.includes('linux') || ua.includes('linux')) return 'LNX';
  return 'WEB';
}

function getPersistentMachineTag(): string {
  const platform = detectPlatformCode();
  if (typeof window === 'undefined') return `${platform}-LOCAL`;

  try {
    const existing = window.localStorage.getItem(WORKSTATION_TAG_STORAGE_KEY);
    if (existing && /^[A-Z0-9-]+$/.test(existing)) {
      return existing;
    }
    const seed =
      typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
        ? Array.from(crypto.getRandomValues(new Uint8Array(2)))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('')
            .toUpperCase()
        : Math.floor(0x1000 + Math.random() * 0xefff)
            .toString(16)
            .toUpperCase();
    const tag = `${platform}-${seed}`;
    window.localStorage.setItem(WORKSTATION_TAG_STORAGE_KEY, tag);
    return tag;
  } catch {
    return `${platform}-WKSTN`;
  }
}

function formatAuditDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const timeStr = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return `${yyyy}-${mm}-${dd} ${timeStr}`;
}

function formatPdfDateStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('');
}

function resolveAuditMeta(userOrEmail?: string | PrintPdfUserContext): ResolvedAuditMeta {
  const now = new Date();
  const context: PrintPdfUserContext =
    typeof userOrEmail === 'string' ? { email: userOrEmail } : userOrEmail ?? {};

  const userEmail = (context.email ?? '').trim();
  const inferredNameFromEmail = userEmail
    ? userEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
    : 'Mailbox User';

  const userName = (context.name ?? '').trim() || inferredNameFromEmail;
  const userHandle = (
    userEmail ? userEmail.split('@')[0] : userName.toLowerCase().replace(/[^a-z0-9]+/g, '.')
  )
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 32) || 'user';

  const machineUserId =
    context.machineUserId?.trim() || `${getPersistentMachineTag()}\\${userHandle}`;

  return {
    userName,
    userEmail,
    machineUserId,
    formattedDateTime: formatAuditDateTime(now),
    pdfDateStamp: formatPdfDateStamp(now),
  };
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function sanitizeFilename(subject: string): string {
  const slug = subject
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `AlphaNova-${slug || 'message'}.pdf`;
}

function toPdfAscii(text: string): string {
  return text
    .replace(/\u2014|\u2013/g, '--')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7|\u2022/g, '-')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfString(text: string): string {
  return toPdfAscii(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const normalized = toPdfAscii(text).replace(/\r\n/g, '\n');
  const result: string[] = [];

  for (const rawLine of normalized.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        if (word.length > maxChars) {
          for (let i = 0; i < word.length; i += maxChars) {
            result.push(word.slice(i, i + maxChars));
          }
        } else {
          current = word;
        }
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ` ${word}`;
      } else {
        result.push(current);
        if (word.length > maxChars) {
          for (let i = 0; i < word.length; i += maxChars) {
            result.push(word.slice(i, i + maxChars));
          }
          current = '';
        } else {
          current = word;
        }
      }
    }
    if (current) {
      result.push(current);
    }
  }

  return result.length > 0 ? result : [''];
}

function buildPrintableHtml(
  thread: EmailThread,
  meta: ResolvedAuditMeta,
  includeBookmark: boolean
): string {
  const labelsText = thread.labels.length > 0 ? thread.labels.join(', ') : 'None';

  const messagesHtml = thread.messages
    .map((msg, idx) => {
      const toList = msg.to
        .map((r) => (r.email ? `${escapeHtml(r.name)} &lt;${escapeHtml(r.email)}&gt;` : escapeHtml(r.name)))
        .join(', ');
      const ccList =
        msg.cc && msg.cc.length > 0
          ? msg.cc
              .map((r) => `${escapeHtml(r.name)} &lt;${escapeHtml(r.email)}&gt;`)
              .join(', ')
          : '';

      const bodyHtml = msg.recallRecord
        ? `<p class="recalled">[Message recalled by sender on ${escapeHtml(
            msg.recallRecord.recalledAt
          )}]</p>`
        : msg.bodyParagraphs
            .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
            .join('');

      const attachmentsHtml =
        msg.attachments.length > 0
          ? `<div class="attachments">
              <div class="attachments-title">Attachments (${msg.attachments.length})</div>
              <ul>
                ${msg.attachments
                  .map(
                    (att) =>
                      `<li><strong>${escapeHtml(att.filename)}</strong> &mdash; ${escapeHtml(
                        formatBytes(att.sizeBytes)
                      )} (${escapeHtml(att.mimeType)})</li>`
                  )
                  .join('')}
              </ul>
            </div>`
          : '';

      return `<article class="message" id="msg-${idx + 1}">
        <header class="message-header">
          <div class="message-top">
            <div>
              <div class="sender">${escapeHtml(msg.from.name)} <span class="email">&lt;${escapeHtml(
                msg.from.email
              )}&gt;</span></div>
              <div class="meta-row"><strong>To:</strong> ${toList}</div>
              ${ccList ? `<div class="meta-row"><strong>CC:</strong> ${ccList}</div>` : ''}
            </div>
            <div class="timestamp">
              <div>${escapeHtml(msg.displayTime)}</div>
              <div class="msg-index">Message ${idx + 1} of ${thread.messages.length}</div>
            </div>
          </div>
          <div class="auth-bar">
            SPF: ${escapeHtml(msg.auth.spf.toUpperCase())} &middot;
            DKIM: ${escapeHtml(msg.auth.dkim.toUpperCase())} &middot;
            DMARC: ${escapeHtml(msg.auth.dmarc.toUpperCase())} &middot;
            ${escapeHtml(msg.auth.tlsVersion)}
          </div>
        </header>
        <div class="message-body">${bodyHtml}</div>
        ${attachmentsHtml}
      </article>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(thread.subject)}${
    includeBookmark ? ` — ${escapeHtml(meta.userName)}` : ''
  } — AlphaNova Mail</title>
  <style>
    @page {
      margin: 14mm 15mm 18mm 15mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      line-height: 1.55;
      font-size: 13px;
    }
    .print-layout {
      width: 100%;
      border-collapse: collapse;
    }
    .print-layout td {
      padding: 0;
      vertical-align: top;
    }
    .page-watermark {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-32deg);
      font-size: 46px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: rgba(15, 23, 42, 0.06);
      white-space: nowrap;
      pointer-events: none;
      z-index: 0;
      user-select: none;
    }
    .content-wrapper {
      position: relative;
      z-index: 1;
      padding: 18px 20px 10px 20px;
    }
    .user-bookmark-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
      padding: 6px 12px;
      border: 1px solid #bfdbfe;
      border-left: 4px solid #1d4ed8;
      border-radius: 4px;
      background: #eff6ff;
      font-size: 11.5px;
      color: #1e3a8a;
    }
    .bookmark-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
    }
    .bookmark-ribbon {
      display: inline-block;
      width: 9px;
      height: 12px;
      background: #1d4ed8;
      clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%);
    }
    .bookmark-sub {
      color: #334155;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.5px;
    }
    .doc-header {
      border-bottom: 2px solid #1d4ed8;
      padding-bottom: 10px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .brand {
      font-size: 15px;
      font-weight: 700;
      color: #1d4ed8;
      letter-spacing: -0.01em;
    }
    .print-meta {
      font-size: 11px;
      color: #64748b;
      text-align: right;
    }
    h1 {
      font-size: 20px;
      margin: 0 0 8px 0;
      color: #020617;
      line-height: 1.3;
    }
    .thread-meta {
      font-size: 11.5px;
      color: #475569;
      margin-bottom: 18px;
    }
    .message {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 14px 16px;
      margin-bottom: 14px;
      background: rgba(255, 255, 255, 0.92);
      page-break-inside: avoid;
    }
    .message-header {
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 10px;
      margin-bottom: 12px;
    }
    .message-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .sender {
      font-weight: 600;
      font-size: 13.5px;
      color: #0f172a;
    }
    .email {
      font-weight: 400;
      color: #475569;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
    }
    .meta-row {
      font-size: 12px;
      color: #334155;
      margin-top: 2px;
    }
    .timestamp {
      text-align: right;
      font-size: 11.5px;
      color: #475569;
      white-space: nowrap;
    }
    .msg-index {
      font-size: 10.5px;
      color: #94a3b8;
      margin-top: 2px;
    }
    .auth-bar {
      margin-top: 8px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.5px;
      color: #64748b;
    }
    .message-body p {
      margin: 0 0 10px 0;
    }
    .message-body p:last-child {
      margin-bottom: 0;
    }
    .recalled {
      font-style: italic;
      color: #64748b;
    }
    .attachments {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px dashed #cbd5e1;
      font-size: 12px;
    }
    .attachments-title {
      font-weight: 600;
      margin-bottom: 4px;
      color: #334155;
    }
    .attachments ul {
      margin: 0;
      padding-left: 18px;
    }
    .footer-spacer {
      height: 44px;
    }
    .print-footer {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      z-index: 2;
      background: #ffffff;
      border-top: 1px solid #cbd5e1;
      padding: 6px 20px 2px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      font-size: 10px;
      color: #475569;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .print-footer strong {
      color: #0f172a;
    }
    @media screen {
      .print-footer {
        position: sticky;
      }
    }
  </style>
</head>
<body>
  ${
    includeBookmark
      ? `<div class="page-watermark" aria-hidden="true">${escapeHtml(meta.userName)}</div>`
      : ''
  }

  <table class="print-layout">
    <tbody>
      <tr>
        <td>
          <div class="content-wrapper">
            ${
              includeBookmark
                ? `<a id="user-bookmark" name="user-bookmark"></a>
            <div class="user-bookmark-bar">
              <div class="bookmark-badge">
                <span class="bookmark-ribbon" aria-hidden="true"></span>
                <span>User Bookmark: ${escapeHtml(meta.userName)}</span>
              </div>
              <div class="bookmark-sub">
                ${meta.userEmail ? `${escapeHtml(meta.userEmail)} &middot; ` : ''}Machine UserID: ${escapeHtml(
                  meta.machineUserId
                )}
              </div>
            </div>`
                : ''
            }

            <div class="doc-header">
              <div class="brand">AlphaNova Mail</div>
              <div class="print-meta">
                <div>User: ${escapeHtml(meta.userName)}${
                  meta.userEmail ? ` &lt;${escapeHtml(meta.userEmail)}&gt;` : ''
                }</div>
                <div>Printed: ${escapeHtml(meta.formattedDateTime)}</div>
              </div>
            </div>
            <h1>${escapeHtml(thread.subject)}</h1>
            <div class="thread-meta">
              Folder: ${escapeHtml(thread.folder)} &middot;
              Messages: ${thread.messages.length} &middot;
              Labels: ${escapeHtml(labelsText)}
            </div>
            ${messagesHtml}
          </div>
        </td>
      </tr>
    </tbody>
    <tfoot>
      <tr>
        <td><div class="footer-spacer"></div></td>
      </tr>
    </tfoot>
  </table>

  <footer class="print-footer">
    <span><strong>Date &amp; Time:</strong> ${escapeHtml(meta.formattedDateTime)}</span>
    <span><strong>Machine UserID:</strong> ${escapeHtml(meta.machineUserId)}</span>
    ${
      includeBookmark
        ? `<span><strong>Bookmark:</strong> ${escapeHtml(meta.userName)}</span>`
        : ''
    }
  </footer>
</body>
</html>`;
}

/**
 * Opens the browser's native print dialog for the selected email conversation
 * using an isolated hidden iframe (avoids window.open popup blocking).
 */
export function printEmailThread(
  thread: EmailThread,
  userOrEmail?: string | PrintPdfUserContext
): void {
  if (typeof document === 'undefined') return;
  const meta = resolveAuditMeta(userOrEmail);
  const includeBookmark =
    typeof userOrEmail === 'object' && userOrEmail !== null && userOrEmail.includeBookmark === false
      ? false
      : true;
  const html = buildPrintableHtml(thread, meta, includeBookmark);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 500);
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.addEventListener('afterprint', cleanup, { once: true });
    window.setTimeout(() => {
      try {
        win.focus();
        win.print();
      } finally {
        window.setTimeout(cleanup, 2000);
      }
    }, 60);
  };

  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
  } else {
    iframe.srcdoc = html;
  }
}

interface PdfLineItem {
  text: string;
  font: 'F1' | 'F2';
  size: number;
  leading: number;
  gray?: number;
  ruleAfter?: boolean;
  bookmarkTitle?: string;
}

interface PdfBookmarkTarget {
  title: string;
  pageIndex: number;
  y: number;
}

/**
 * Generates a valid multi-page binary PDF 1.4 file for the email conversation,
 * including native PDF Outlines/Bookmarks under the user's name, subtle page
 * bookmark ribbon & watermark, and a footer with Date/Time and Machine UserID.
 */
export function exportEmailThreadToPdf(
  thread: EmailThread,
  userOrEmail?: string | PrintPdfUserContext
): string {
  const filename = sanitizeFilename(thread.subject);
  const meta = resolveAuditMeta(userOrEmail);
  const includeBookmark =
    typeof userOrEmail === 'object' && userOrEmail !== null && userOrEmail.includeBookmark === false
      ? false
      : true;
  const items: PdfLineItem[] = [];

  items.push({
    text: 'AlphaNova Mail -- Conversation Export',
    font: 'F2',
    size: 10,
    leading: 16,
    gray: 0.25,
    bookmarkTitle: `Subject: ${thread.subject}`,
  });

  for (const line of wrapTextLines(thread.subject, 66)) {
    items.push({ text: line, font: 'F2', size: 15, leading: 20, gray: 0.05 });
  }

  const metaSummary = [
    includeBookmark ? `Bookmark User: ${meta.userName}` : `User: ${meta.userName}`,
    meta.userEmail ? `Mailbox: ${meta.userEmail}` : null,
    `Folder: ${thread.folder}`,
    `Messages: ${thread.messages.length}`,
    thread.labels.length > 0 ? `Labels: ${thread.labels.join(', ')}` : null,
    `Exported: ${meta.formattedDateTime}`,
  ]
    .filter(Boolean)
    .join(' | ');

  for (const line of wrapTextLines(metaSummary, 92)) {
    items.push({ text: line, font: 'F1', size: 8.5, leading: 12, gray: 0.38 });
  }
  items.push({ text: '', font: 'F1', size: 8, leading: 10, ruleAfter: true });

  thread.messages.forEach((msg, idx) => {
    const toText = msg.to
      .map((r) => (r.email ? `${r.name} <${r.email}>` : r.name))
      .join(', ');
    const ccText =
      msg.cc && msg.cc.length > 0
        ? msg.cc.map((r) => `${r.name} <${r.email}>`).join(', ')
        : '';

    items.push({
      text: `Message ${idx + 1} of ${thread.messages.length} -- ${msg.displayTime}`,
      font: 'F2',
      size: 9.5,
      leading: 14,
      gray: 0.2,
      bookmarkTitle: `Message ${idx + 1}: ${msg.from.name} (${msg.displayTime})`,
    });
    for (const line of wrapTextLines(`From: ${msg.from.name} <${msg.from.email}>`, 88)) {
      items.push({ text: line, font: 'F2', size: 10, leading: 14, gray: 0.08 });
    }
    for (const line of wrapTextLines(`To: ${toText}`, 90)) {
      items.push({ text: line, font: 'F1', size: 9.5, leading: 13, gray: 0.25 });
    }
    if (ccText) {
      for (const line of wrapTextLines(`CC: ${ccText}`, 90)) {
        items.push({ text: line, font: 'F1', size: 9.5, leading: 13, gray: 0.25 });
      }
    }
    items.push({
      text: `Auth: SPF=${msg.auth.spf.toUpperCase()} | DKIM=${msg.auth.dkim.toUpperCase()} | DMARC=${msg.auth.dmarc.toUpperCase()} | ${msg.auth.tlsVersion}`,
      font: 'F1',
      size: 8,
      leading: 13,
      gray: 0.42,
    });
    items.push({ text: '', font: 'F1', size: 8, leading: 6 });

    if (msg.recallRecord) {
      for (const line of wrapTextLines(
        `[Message recalled by sender on ${msg.recallRecord.recalledAt}]`,
        86
      )) {
        items.push({ text: line, font: 'F1', size: 10, leading: 14, gray: 0.4 });
      }
    } else {
      for (const para of msg.bodyParagraphs) {
        for (const line of wrapTextLines(para, 86)) {
          items.push({ text: line, font: 'F1', size: 10.5, leading: 14.5, gray: 0.1 });
        }
        items.push({ text: '', font: 'F1', size: 8, leading: 6 });
      }
    }

    if (msg.attachments.length > 0) {
      items.push({
        text: `Attachments (${msg.attachments.length}):`,
        font: 'F2',
        size: 9.5,
        leading: 13,
        gray: 0.2,
      });
      for (const att of msg.attachments) {
        for (const line of wrapTextLines(
          `- ${att.filename} (${formatBytes(att.sizeBytes)}, ${att.mimeType})`,
          86
        )) {
          items.push({ text: line, font: 'F1', size: 9, leading: 12.5, gray: 0.3 });
        }
      }
    }

    items.push({ text: '', font: 'F1', size: 8, leading: 12, ruleAfter: true });
  });

  // Paginate onto US Letter (612 x 792 pt)
  const pageWidth = 612;
  const pageHeight = 792;
  const marginX = 50;
  const topY = includeBookmark ? 734 : 752;
  const bottomY = 66;

  const pages: string[][] = [];
  const childBookmarks: PdfBookmarkTarget[] = [];
  let currentOps: string[] = [];
  let cursorY = topY;

  const flushPage = () => {
    if (currentOps.length > 0) {
      pages.push(currentOps);
      currentOps = [];
    }
    cursorY = topY;
  };

  for (const item of items) {
    if (cursorY - item.leading < bottomY) {
      flushPage();
    }

    if (item.bookmarkTitle) {
      childBookmarks.push({
        title: item.bookmarkTitle.slice(0, 80),
        pageIndex: pages.length,
        y: Math.min(pageHeight, Math.round(cursorY + 14)),
      });
    }

    if (item.text) {
      const gray = item.gray ?? 0.1;
      currentOps.push(
        `BT /${item.font} ${item.size} Tf ${gray.toFixed(2)} g 1 0 0 1 ${marginX} ${cursorY.toFixed(
          1
        )} Tm (${escapePdfString(item.text)}) Tj ET`
      );
    }

    cursorY -= item.leading;

    if (item.ruleAfter) {
      const ruleY = Math.max(bottomY, cursorY + 4);
      currentOps.push(
        `0.82 G 0.7 w ${marginX} ${ruleY.toFixed(1)} m ${(pageWidth - marginX).toFixed(
          1
        )} ${ruleY.toFixed(1)} l S`
      );
      cursorY -= 6;
    }
  }
  flushPage();

  if (pages.length === 0) {
    pages.push(['BT /F1 11 Tf 0.10 g 1 0 0 1 50 734 Tm (Empty conversation) Tj ET']);
  }

  // Decorate each page with optional user watermark & top bookmark ribbon, plus audit footer
  const totalPages = pages.length;
  const watermarkText = escapePdfString(meta.userName);
  const topBookmarkText = escapePdfString(`User Bookmark: ${meta.userName}`);

  const pageStreams = pages.map((ops, index) => {
    const streamParts: string[] = [];

    if (includeBookmark) {
      // Diagonal background watermark of user name (drawn first so text sits cleanly on top)
      streamParts.push(
        [
          'q',
          '0.91 g',
          `BT /F2 36 Tf 0.8192 0.5736 -0.5736 0.8192 135 280 Tm (${watermarkText}) Tj ET`,
          'Q',
        ].join('\n')
      );

      // Top-of-page user bookmark banner bar
      streamParts.push(
        [
          'q',
          '0.93 0.96 1.00 rg',
          `${marginX} 754 ${pageWidth - marginX * 2} 18 re f`,
          '0.11 0.31 0.85 rg',
          `${marginX} 754 3.5 18 re f`,
          `BT /F2 8.5 Tf 0.11 0.24 0.58 rg 1 0 0 1 ${marginX + 10} 760 Tm (${topBookmarkText}) Tj ET`,
          'Q',
        ].join('\n')
      );
    }

    streamParts.push(...ops);

    // Bottom footer rule + 2-line audit footer (Date & Time + Machine UserID + Page)
    const footerLine1 = `Date & Time: ${meta.formattedDateTime}  |  Machine UserID: ${meta.machineUserId}`;
    const footerLine2 = includeBookmark
      ? `User Bookmark: ${meta.userName}${
          meta.userEmail ? ` <${meta.userEmail}>` : ''
        }  |  AlphaNova Mail -- Page ${index + 1} of ${totalPages}`
      : `AlphaNova Mail -- Page ${index + 1} of ${totalPages}`;

    streamParts.push(
      [
        'q',
        `0.78 G 0.6 w ${marginX} 48 m ${pageWidth - marginX} 48 l S`,
        `BT /F2 7.8 Tf 0.28 g 1 0 0 1 ${marginX} 36 Tm (${escapePdfString(footerLine1)}) Tj ET`,
        `BT /F1 7.5 Tf 0.42 g 1 0 0 1 ${marginX} 24 Tm (${escapePdfString(footerLine2)}) Tj ET`,
        'Q',
      ].join('\n')
    );

    return streamParts.join('\n');
  });

  // Assemble PDF 1.4 objects
  const objects: string[] = [];
  const pageObjNumbers: number[] = [];
  for (let i = 0; i < totalPages; i += 1) {
    pageObjNumbers.push(5 + i * 2);
  }

  const nextObjStart = 5 + totalPages * 2;
  const outlinesRootObjNum = nextObjStart;
  const userBookmarkObjNum = outlinesRootObjNum + 1;
  const firstChildObjNum = userBookmarkObjNum + 1;
  const lastChildObjNum = firstChildObjNum + childBookmarks.length - 1;
  const infoObjNum = includeBookmark
    ? childBookmarks.length > 0
      ? lastChildObjNum + 1
      : userBookmarkObjNum + 1
    : nextObjStart;

  objects.push(
    includeBookmark
      ? `1 0 obj\n<< /Type /Catalog /Pages 2 0 R /Outlines ${outlinesRootObjNum} 0 R /PageMode /UseOutlines >>\nendobj\n`
      : '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'
  );
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNumbers
      .map((n) => `${n} 0 R`)
      .join(' ')}] /Count ${totalPages} >>\nendobj\n`
  );
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n'
  );

  pageStreams.forEach((stream, idx) => {
    const pageObjNum = 5 + idx * 2;
    const contentObjNum = pageObjNum + 1;
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  });

  if (includeBookmark) {
    // Outlines Root
    const totalOutlineItems = 1 + childBookmarks.length;
    objects.push(
      `${outlinesRootObjNum} 0 obj\n<< /Type /Outlines /First ${userBookmarkObjNum} 0 R /Last ${userBookmarkObjNum} 0 R /Count ${totalOutlineItems} >>\nendobj\n`
    );

    // Top-level User Name Bookmark
    const rootBookmarkTitle = meta.userEmail
      ? `${meta.userName} (${meta.userEmail})`
      : meta.userName;
    const userBookmarkChildrenClause =
      childBookmarks.length > 0
        ? ` /First ${firstChildObjNum} 0 R /Last ${lastChildObjNum} 0 R /Count ${childBookmarks.length}`
        : '';
    objects.push(
      `${userBookmarkObjNum} 0 obj\n<< /Title (${escapePdfString(
        rootBookmarkTitle
      )}) /Parent ${outlinesRootObjNum} 0 R${userBookmarkChildrenClause} /Dest [${
        pageObjNumbers[0]
      } 0 R /XYZ 0 ${pageHeight} 0] >>\nendobj\n`
    );

    // Child Bookmarks (Subject + Messages)
    childBookmarks.forEach((bm, idx) => {
      const objNum = firstChildObjNum + idx;
      const prevClause = idx > 0 ? ` /Prev ${objNum - 1} 0 R` : '';
      const nextClause = idx < childBookmarks.length - 1 ? ` /Next ${objNum + 1} 0 R` : '';
      const targetPageObj = pageObjNumbers[Math.min(bm.pageIndex, pageObjNumbers.length - 1)];
      objects.push(
        `${objNum} 0 obj\n<< /Title (${escapePdfString(
          bm.title
        )}) /Parent ${userBookmarkObjNum} 0 R${prevClause}${nextClause} /Dest [${targetPageObj} 0 R /XYZ 0 ${
          bm.y
        } 0] >>\nendobj\n`
      );
    });
  }

  // Document Info Dictionary
  const infoSubject = includeBookmark
    ? `User Bookmark: ${meta.userName} | Machine UserID: ${meta.machineUserId}`
    : `Machine UserID: ${meta.machineUserId}`;
  objects.push(
    `${infoObjNum} 0 obj\n<< /Title (${escapePdfString(
      thread.subject
    )}) /Author (${escapePdfString(meta.userName)}) /Subject (${escapePdfString(
      infoSubject
    )}) /Creator (AlphaNova Mail) /Producer (AlphaNova Mail PDF Engine) /CreationDate (D:${
      meta.pdfDateStamp
    }) >>\nendobj\n`
  );

  const header = '%PDF-1.4\n';
  const offsets: number[] = [0];
  let runningLength = header.length;

  for (const obj of objects) {
    offsets.push(runningLength);
    runningLength += obj.length;
  }

  const xrefStart = runningLength;
  const xrefLines = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n `),
  ];

  const trailer = [
    'trailer',
    `<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoObjNum} 0 R >>`,
    'startxref',
    String(xrefStart),
    '%%EOF',
  ];

  const pdfString = header + objects.join('') + xrefLines.join('\n') + '\n' + trailer.join('\n');
  const blob = new Blob([pdfString], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return filename;
}
