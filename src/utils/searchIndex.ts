import {
  EmailThread,
  SearchIndexDocument,
  SearchIndexState,
  SearchMatchResult,
} from '../types';

function tokenizeCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function buildDocumentForThread(thread: EmailThread, indexedAt: string): SearchIndexDocument {
  const sendersList: string[] = [];
  const bodyParts: string[] = [];
  const attachmentNames: string[] = [];

  for (const msg of thread.messages) {
    sendersList.push(`${msg.from.name} ${msg.from.email}`);
    for (const r of msg.to) {
      sendersList.push(`${r.name} ${r.email}`);
    }
    bodyParts.push(msg.bodyParagraphs.join(' '));
    for (const att of msg.attachments) {
      attachmentNames.push(att.filename);
    }
  }

  const sendersText = sendersList.join(' ');
  const bodyText = bodyParts.join(' ');
  const attachmentsText = attachmentNames.join(' ');
  const combined = `${thread.subject} ${sendersText} ${bodyText} ${attachmentsText}`;

  return {
    threadId: thread.id,
    folder: thread.folder,
    labels: thread.labels,
    subject: thread.subject,
    subjectLower: thread.subject.toLowerCase(),
    sendersText,
    sendersLower: sendersText.toLowerCase(),
    bodyText,
    bodyLower: bodyText.toLowerCase(),
    attachmentsText,
    attachmentsLower: attachmentsText.toLowerCase(),
    tokenCount: tokenizeCount(combined),
    indexedAt,
  };
}

export function buildSearchIndex(threads: EmailThread[], previousVersion = 0): SearchIndexState {
  const indexedAt = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const documents: Record<string, SearchIndexDocument> = {};
  let totalMessagesIndexed = 0;
  let totalTokens = 0;

  for (const thread of threads) {
    const doc = buildDocumentForThread(thread, indexedAt);
    documents[thread.id] = doc;
    totalMessagesIndexed += thread.messages.length;
    totalTokens += doc.tokenCount;
  }

  return {
    documents,
    totalMessagesIndexed,
    totalTokens,
    lastIndexedAt: indexedAt,
    version: previousVersion + 1,
  };
}

function extractBodyExcerpt(bodyText: string, needleLower: string): string {
  const idx = bodyText.toLowerCase().indexOf(needleLower);
  if (idx === -1) return bodyText.slice(0, 110);
  const start = Math.max(0, idx - 34);
  const end = Math.min(bodyText.length, idx + needleLower.length + 66);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < bodyText.length ? '…' : '';
  return `${prefix}${bodyText.slice(start, end).trim()}${suffix}`;
}

export function querySearchIndex(
  index: SearchIndexState,
  rawQuery: string
): Record<string, SearchMatchResult> {
  const q = rawQuery.trim().toLowerCase();
  const results: Record<string, SearchMatchResult> = {};
  if (!q) return results;

  for (const doc of Object.values(index.documents)) {
    const matchedFields: SearchMatchResult['matchedFields'] = [];
    if (doc.subjectLower.includes(q)) matchedFields.push('subject');
    if (doc.sendersLower.includes(q)) matchedFields.push('sender');
    if (doc.bodyLower.includes(q)) matchedFields.push('body');
    if (doc.attachmentsLower.includes(q)) matchedFields.push('attachment');

    if (matchedFields.length > 0) {
      results[doc.threadId] = {
        threadId: doc.threadId,
        matchedFields,
        bodyExcerpt: matchedFields.includes('body')
          ? extractBodyExcerpt(doc.bodyText, q)
          : undefined,
      };
    }
  }

  return results;
}
