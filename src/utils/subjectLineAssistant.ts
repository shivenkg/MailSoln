import { EmailThread } from '../types';

export interface SubjectLineAlternative {
  id: string;
  style: 'Action-Oriented' | 'Executive Summary' | 'Concise Follow-Up';
  subject: string;
  rationale: string;
}

export interface SubjectLineAssistantResult {
  sourceLabel: string;
  sourceThreadSubject?: string;
  keywords: string[];
  intent: string;
  alternatives: SubjectLineAlternative[];
}

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'all', 'also', 'always', 'among', 'and',
  'any', 'are', 'around', 'back', 'because', 'been', 'before', 'being', 'below', 'between',
  'both', 'but', 'can', 'could', 'did', 'does', 'doing', 'done', 'down', 'during', 'each',
  'email', 'few', 'for', 'from', 'further', 'get', 'getting', 'good', 'great', 'had', 'has',
  'have', 'having', 'hello', 'here', 'hers', 'herself', 'hey', 'him', 'himself', 'his', 'how',
  'into', 'its', 'itself', 'just', 'keep', 'kindly', 'know', 'let', 'like', 'make', 'many',
  'may', 'maybe', 'more', 'most', 'much', 'must', 'need', 'next', 'not', 'note', 'now', 'off',
  'once', 'one', 'only', 'other', 'our', 'ours', 'out', 'over', 'own', 'per', 'please',
  'prior', 'really', 'regarding', 'regards', 'same', 'see', 'send', 'sent', 'share', 'sharing',
  'should', 'since', 'some', 'soon', 'still', 'such', 'sure', 'take', 'team', 'than', 'thank',
  'thanks', 'that', 'the', 'their', 'theirs', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'through', 'time', 'today', 'tomorrow', 'too', 'under', 'until', 'very', 'want',
  'was', 'way', 'week', 'well', 'were', 'what', 'when', 'where', 'which', 'while', 'who',
  'why', 'will', 'with', 'without', 'would', 'yes', 'yesterday', 'you', 'your', 'yours',
  'hi', 'dear', 'best', 'cheers', 'attached', 'find', 'below', 'following', 'let', 'us',
]);

const KNOWN_ACRONYMS: Record<string, string> = {
  smtp: 'SMTP',
  imap: 'IMAP',
  dkim: 'DKIM',
  dmarc: 'DMARC',
  spf: 'SPF',
  tls: 'TLS',
  scim: 'SCIM',
  oidc: 'OIDC',
  oauth2: 'OAuth2',
  sso: 'SSO',
  mfa: 'MFA',
  fido2: 'FIDO2',
  gdpr: 'GDPR',
  finra: 'FINRA',
  soc: 'SOC',
  s3: 'S3',
  mx: 'MX',
  rto: 'RTO',
  rpo: 'RPO',
  kpi: 'KPI',
  tco: 'TCO',
  sla: 'SLA',
  hr: 'HR',
  eu: 'EU',
  us: 'US',
  q1: 'Q1',
  q2: 'Q2',
  q3: 'Q3',
  q4: 'Q4',
  fy26: 'FY26',
  fy27: 'FY27',
  worm: 'WORM',
  dns: 'DNS',
  dnssec: 'DNSSEC',
  ksk: 'KSK',
  rls: 'RLS',
  caldav: 'CalDAV',
  carddav: 'CardDAV',
  activesync: 'ActiveSync',
  'mta-sts': 'MTA-STS',
  'tls-rpt': 'TLS-RPT',
  'soc2': 'SOC 2',
  postfix: 'Postfix',
  dovecot: 'Dovecot',
  opensearch: 'OpenSearch',
  postgresql: 'PostgreSQL',
  entra: 'Entra ID',
  alphanova: 'AlphaNova',
  kafka: 'Kafka',
};

function formatKeywordToken(raw: string): string {
  const lower = raw.toLowerCase();
  if (KNOWN_ACRONYMS[lower]) return KNOWN_ACRONYMS[lower];
  if (/^[A-Z0-9-]{2,8}$/.test(raw) && /[A-Z]/.test(raw)) return raw;
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function cleanSubjectPrefix(subject: string): string {
  return subject
    .replace(/^(re|fwd|fw|draft):\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function clampLength(text: string, maxLen = 72): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 36 ? sliced.slice(0, lastSpace) : sliced).replace(/[,:\-—]+$/, '')}…`;
}

function detectIntent(combinedLower: string): {
  label: string;
  actionPrefix: string;
  summaryPrefix: string;
  followUpPrefix: string;
} {
  if (/\b(sign[- ]?off|approve|approval|confirm|confirmation|authorization)\b/.test(combinedLower)) {
    return {
      label: 'Approval & Sign-Off',
      actionPrefix: 'Sign-Off Requested:',
      summaryPrefix: 'Approval Review:',
      followUpPrefix: 'Confirming Next Steps —',
    };
  }
  if (/\b(urgent|overdue|critical|incident|hold|litigation|custodian|bounce|blocked)\b/.test(combinedLower)) {
    return {
      label: 'Action & Compliance',
      actionPrefix: 'Action Required:',
      summaryPrefix: 'Compliance Update:',
      followUpPrefix: 'Follow-Up:',
    };
  }
  if (/\b(budget|licensing|spend|cost|tco|forecast|invoice|finance|board|committee)\b/.test(combinedLower)) {
    return {
      label: 'Financial & Executive',
      actionPrefix: 'Decision Needed:',
      summaryPrefix: 'Executive Brief:',
      followUpPrefix: 'Follow-Up:',
    };
  }
  if (/\b(audit|soc 2|evidence|binder|control|security|rotation|encryption|passkey)\b/.test(combinedLower)) {
    return {
      label: 'Security & Audit',
      actionPrefix: 'Review Needed:',
      summaryPrefix: 'Security Summary:',
      followUpPrefix: 'Audit Follow-Up:',
    };
  }
  if (/\b(schedule|meeting|walkthrough|review|sync|window|maintenance|cutover|rollout|migration)\b/.test(combinedLower)) {
    return {
      label: 'Operations & Scheduling',
      actionPrefix: 'Readiness Check:',
      summaryPrefix: 'Schedule & Status:',
      followUpPrefix: 'Next Steps:',
    };
  }
  return {
    label: 'General Follow-Up',
    actionPrefix: 'Action Required:',
    summaryPrefix: 'Status Update:',
    followUpPrefix: 'Follow-Up:',
  };
}

function extractKeywords(segments: Array<{ text: string; weight: number }>): string[] {
  const scores = new Map<string, { score: number; display: string }>();

  for (const segment of segments) {
    if (!segment.text.trim()) continue;
    // Preserve hyphenated technical tokens like MTA-STS, TLS-RPT, zero-downtime
    const matches = segment.text.match(/[A-Za-z0-9][A-Za-z0-9'-]{1,24}/g) ?? [];
    for (const token of matches) {
      const cleaned = token.replace(/^['-]+|['-]+$/g, '');
      if (!cleaned) continue;
      const lower = cleaned.toLowerCase();
      if (lower.length < 3 && !KNOWN_ACRONYMS[lower]) continue;
      if (/^\d+$/.test(lower)) continue;
      if (STOP_WORDS.has(lower)) continue;

      const isTech = Boolean(KNOWN_ACRONYMS[lower]);
      const delta = segment.weight * (isTech ? 1.8 : 1);
      const prev = scores.get(lower);
      if (prev) {
        prev.score += delta;
      } else {
        scores.set(lower, { score: delta, display: formatKeywordToken(cleaned) });
      }
    }
  }

  return Array.from(scores.values())
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.display)
    .slice(0, 6);
}

export function generateSubjectLineSuggestions(params: {
  replyToThreadId?: string;
  to: string;
  currentSubject: string;
  draftBody: string;
  threads: EmailThread[];
  variantSeed?: number;
}): SubjectLineAssistantResult | null {
  const { replyToThreadId, to, currentSubject, draftBody, threads, variantSeed = 0 } = params;

  // 1. Locate linked thread (explicit replyToThreadId first, otherwise latest thread involving primary recipient)
  let contextThread: EmailThread | undefined;
  if (replyToThreadId) {
    contextThread = threads.find((t) => t.id === replyToThreadId);
  }
  if (!contextThread && to.trim()) {
    const primaryRecipient = to
      .split(/[;,]/)
      .map((s) => s.trim().toLowerCase())
      .find((s) => s.includes('@'));
    if (primaryRecipient) {
      contextThread = threads.find((t) =>
        t.messages.some(
          (m) =>
            m.from.email.toLowerCase() === primaryRecipient ||
            m.to.some((rec) => rec.email.toLowerCase() === primaryRecipient)
        )
      );
    }
  }

  const trimmedBody = draftBody.trim();
  const cleanedCurrentSubject = cleanSubjectPrefix(currentSubject);

  // Need either a linked thread or at least a few words of draft content
  if (!contextThread && trimmedBody.length < 8 && cleanedCurrentSubject.length < 4) {
    return null;
  }

  const segments: Array<{ text: string; weight: number }> = [];
  let sourceLabel = 'Draft body';

  if (contextThread) {
    const recentMessages = contextThread.messages.slice(-2);
    const threadBodyText = recentMessages
      .map((m) => m.bodyParagraphs.join(' '))
      .join(' ');
    segments.push({ text: cleanSubjectPrefix(contextThread.subject), weight: 3.0 });
    segments.push({ text: threadBodyText, weight: 2.2 });
    if (contextThread.labels.length > 0) {
      segments.push({ text: contextThread.labels.join(' '), weight: 1.2 });
    }
    sourceLabel = trimmedBody
      ? 'Recent thread messages + draft body'
      : 'Recent thread messages';
  }

  if (trimmedBody) {
    segments.push({ text: trimmedBody, weight: 2.8 });
  }
  if (cleanedCurrentSubject) {
    segments.push({ text: cleanedCurrentSubject, weight: 1.6 });
  }

  const keywords = extractKeywords(segments);
  if (keywords.length === 0) {
    return null;
  }

  const combinedLower = segments.map((s) => s.text.toLowerCase()).join(' ');
  const intent = detectIntent(combinedLower);

  const kw1 = keywords[0];
  const kw2 = keywords[1] ?? keywords[0];
  const kw3 = keywords[2] ?? '';
  const kw4 = keywords[3] ?? '';
  const isReply = Boolean(replyToThreadId || /^re:/i.test(currentSubject.trim()));
  const rePrefix = isReply ? 'Re: ' : '';

  const pairMain = kw2 && kw2 !== kw1 ? `${kw1} & ${kw2}` : kw1;
  const topicPhrase = kw3 ? `${kw1} ${kw2} — ${kw3}` : pairMain;
  const compactTopic = kw3 ? `${kw1}, ${kw2} & ${kw3}` : pairMain;
  const altPair = kw4 ? `${kw1} & ${kw4}` : pairMain;

  const variant = Math.abs(variantSeed) % 2;

  const alt1 =
    variant === 0
      ? clampLength(`${rePrefix}${intent.actionPrefix} ${topicPhrase}`)
      : clampLength(`${rePrefix}${pairMain} — Action & Sign-Off${kw3 ? ` (${kw3})` : ''}`);

  const alt2 =
    variant === 0
      ? clampLength(`${intent.summaryPrefix} ${compactTopic}`)
      : clampLength(`${kw1} Update: ${kw2}${kw3 ? ` & ${kw3}` : ''} Readiness`);

  const alt3 =
    variant === 0
      ? clampLength(`${rePrefix}${intent.followUpPrefix} ${altPair}`)
      : clampLength(`${rePrefix}${pairMain} — Next Steps`);

  const uniqueSubjects = Array.from(new Set([alt1, alt2, alt3]));
  while (uniqueSubjects.length < 3) {
    uniqueSubjects.push(
      clampLength(`${rePrefix}${kw1} Coordination${kw2 && kw2 !== kw1 ? ` (${kw2})` : ''}`)
    );
  }

  return {
    sourceLabel,
    sourceThreadSubject: contextThread ? cleanSubjectPrefix(contextThread.subject) : undefined,
    keywords: keywords.slice(0, 5),
    intent: intent.label,
    alternatives: [
      {
        id: 'subj-action',
        style: 'Action-Oriented',
        subject: uniqueSubjects[0],
        rationale: `Highlights required decision or response around ${pairMain}.`,
      },
      {
        id: 'subj-exec',
        style: 'Executive Summary',
        subject: uniqueSubjects[1],
        rationale: `Scannable topic framing using ${compactTopic}.`,
      },
      {
        id: 'subj-followup',
        style: 'Concise Follow-Up',
        subject: uniqueSubjects[2],
        rationale: 'Short, inbox-friendly phrasing for quick thread triage.',
      },
    ],
  };
}
