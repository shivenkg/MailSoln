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

function extractWordTokens(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z0-9][a-z0-9@._'-]*/g);
  return matches ?? [];
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance with an early-exit bound
 * so fuzzy matching handles single-character typos, insertions, deletions, and transpositions
 * (e.g., "postfx", "cutovr", "budjet", "archve") with minimal CPU cost.
 */
function boundedEditDistance(a: string, b: string, maxDistance: number): number {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDistance) return maxDistance + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0)
  );

  for (let i = 0; i <= lenA; i += 1) dp[i][0] = i;
  for (let j = 0; j <= lenB; j += 1) dp[0][j] = j;

  for (let i = 1; i <= lenA; i += 1) {
    let rowMin = maxDistance + 1;
    for (let j = 1; j <= lenB; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDistance) return maxDistance + 1;
  }

  return dp[lenA][lenB];
}

function maxAllowedDistance(termLength: number): number {
  if (termLength <= 2) return 0;
  if (termLength <= 5) return 1;
  return 2;
}

interface FuzzyFieldMatch {
  matched: boolean;
  isFuzzy: boolean;
  bestToken?: string;
  distance: number;
}

function matchTermAgainstTokens(term: string, tokens: string[]): FuzzyFieldMatch {
  const maxDist = maxAllowedDistance(term.length);
  let bestDist = maxDist + 1;
  let bestToken: string | undefined;

  for (const token of tokens) {
    if (token.includes(term)) {
      return { matched: true, isFuzzy: false, bestToken: term, distance: 0 };
    }
    if (maxDist === 0) continue;

    // Compare against full token and, if token is longer, against same-length prefix
    const dist = boundedEditDistance(term, token, maxDist);
    if (dist < bestDist) {
      bestDist = dist;
      bestToken = token;
      if (bestDist === 1 && term.length <= 5) break;
    }

    if (token.length > term.length + 1 && term.length >= 4) {
      const prefixDist = boundedEditDistance(term, token.slice(0, term.length), 1);
      if (prefixDist < bestDist) {
        bestDist = prefixDist;
        bestToken = token;
      }
    }
  }

  if (bestDist <= maxDist && bestToken) {
    return { matched: true, isFuzzy: true, bestToken, distance: bestDist };
  }
  return { matched: false, isFuzzy: false, distance: maxDist + 1 };
}

function matchQueryInField(
  rawLower: string,
  queryLower: string,
  queryTerms: string[]
): FuzzyFieldMatch {
  if (rawLower.includes(queryLower)) {
    return { matched: true, isFuzzy: false, bestToken: queryLower, distance: 0 };
  }

  const tokens = extractWordTokens(rawLower);
  if (tokens.length === 0 || queryTerms.length === 0) {
    return { matched: false, isFuzzy: false, distance: 99 };
  }

  let anyFuzzy = false;
  let totalDist = 0;
  let firstMatchedToken: string | undefined;

  for (const term of queryTerms) {
    const res = matchTermAgainstTokens(term, tokens);
    if (!res.matched) {
      return { matched: false, isFuzzy: false, distance: 99 };
    }
    if (res.isFuzzy) anyFuzzy = true;
    totalDist += res.distance;
    if (!firstMatchedToken && res.bestToken) {
      firstMatchedToken = res.bestToken;
    }
  }

  return {
    matched: true,
    isFuzzy: anyFuzzy,
    bestToken: firstMatchedToken,
    distance: totalDist,
  };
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

  const queryTerms = extractWordTokens(q);

  for (const doc of Object.values(index.documents)) {
    const matchedFields: SearchMatchResult['matchedFields'] = [];
    let isFuzzy = false;
    let matchedTerm: string | undefined;
    let bodyHighlightTerm: string | undefined;
    let score = 0;

    // 1. Subject (exact + fuzzy matching)
    const subjectMatch = matchQueryInField(doc.subjectLower, q, queryTerms);
    if (subjectMatch.matched) {
      matchedFields.push('subject');
      if (subjectMatch.isFuzzy) {
        isFuzzy = true;
        score += Math.max(25, 45 - subjectMatch.distance * 8);
      } else {
        score += 100;
      }
      matchedTerm = subjectMatch.bestToken;
    }

    // 2. Sender (exact + fuzzy for typos in names)
    const senderMatch = matchQueryInField(doc.sendersLower, q, queryTerms);
    if (senderMatch.matched) {
      matchedFields.push('sender');
      if (senderMatch.isFuzzy) {
        if (!matchedFields.includes('subject') || isFuzzy) isFuzzy = true;
        score += Math.max(20, 35 - senderMatch.distance * 6);
      } else {
        score += 80;
        isFuzzy = false;
      }
      if (!matchedTerm) matchedTerm = senderMatch.bestToken;
    }

    // 3. Body content (exact + fuzzy matching)
    const bodyMatch = matchQueryInField(doc.bodyLower, q, queryTerms);
    if (bodyMatch.matched) {
      matchedFields.push('body');
      bodyHighlightTerm = bodyMatch.bestToken ?? q;
      if (bodyMatch.isFuzzy) {
        if (score < 70) isFuzzy = true;
        score += Math.max(15, 30 - bodyMatch.distance * 5);
      } else {
        score += 65;
        isFuzzy = false;
      }
      if (!matchedTerm) matchedTerm = bodyMatch.bestToken;
    }

    // 4. Attachments (exact substring)
    if (doc.attachmentsLower.includes(q)) {
      matchedFields.push('attachment');
      score += 55;
      isFuzzy = false;
      if (!matchedTerm) matchedTerm = q;
    }

    if (matchedFields.length > 0) {
      results[doc.threadId] = {
        threadId: doc.threadId,
        matchedFields,
        bodyExcerpt: matchedFields.includes('body')
          ? extractBodyExcerpt(doc.bodyText, bodyHighlightTerm ?? q)
          : undefined,
        isFuzzy,
        matchedTerm,
        score,
      };
    }
  }

  return results;
}
