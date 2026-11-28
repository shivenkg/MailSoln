import { EmailThread, SecurityPolicy } from '../types';

export type SmartPriorityTier = 'critical' | 'policy' | 'standard';

export interface PolicyKeywordRule {
  policyId: string;
  policyTitle: string;
  category: SecurityPolicy['category'];
  keywords: string[];
}

export interface MatchedPolicyInfo {
  policyId: string;
  policyTitle: string;
  category: SecurityPolicy['category'];
  matchedKeywords: string[];
}

export interface ThreadPriorityAssessment {
  tier: SmartPriorityTier;
  score: number;
  isHighImportance: boolean;
  highImportanceReasons: string[];
  matchedPolicies: MatchedPolicyInfo[];
  matchedKeywords: string[];
}

export interface SmartSortGroup {
  tier: SmartPriorityTier;
  label: string;
  description: string;
  items: Array<{
    thread: EmailThread;
    assessment: ThreadPriorityAssessment;
  }>;
}

const KNOWN_POLICY_PHRASES: Array<{ pattern: RegExp; keyword: string }> = [
  { pattern: /\bmta-sts\b/i, keyword: 'MTA-STS' },
  { pattern: /\btls\s*1\.3\b/i, keyword: 'TLS 1.3' },
  { pattern: /\btls\s*1\.2\b/i, keyword: 'TLS 1.2' },
  { pattern: /\bfido2\b/i, keyword: 'FIDO2' },
  { pattern: /\bpasskeys?\b/i, keyword: 'Passkey' },
  { pattern: /\bwebauthn\b/i, keyword: 'WebAuthn' },
  { pattern: /\bmfa\b/i, keyword: 'MFA' },
  { pattern: /\btotp\b/i, keyword: 'TOTP' },
  { pattern: /\boidc\b/i, keyword: 'OIDC' },
  { pattern: /\boauth2\b/i, keyword: 'OAuth2' },
  { pattern: /\bxoauth2\b/i, keyword: 'XOAUTH2' },
  { pattern: /\bbasic auth\b/i, keyword: 'Basic Auth' },
  { pattern: /\bimap\b/i, keyword: 'IMAP' },
  { pattern: /\bsmtp\b/i, keyword: 'SMTP' },
  { pattern: /\bpostfix\b/i, keyword: 'Postfix' },
  { pattern: /\bdovecot\b/i, keyword: 'Dovecot' },
  { pattern: /\bsandbox\b/i, keyword: 'Sandbox' },
  { pattern: /\bdetonation\b/i, keyword: 'Detonation' },
  { pattern: /\bmacros?\b/i, keyword: 'Macros' },
  { pattern: /\bdlp\b/i, keyword: 'DLP' },
  { pattern: /\bpayment cards?\b/i, keyword: 'Payment Card' },
  { pattern: /\bnational ids?\b/i, keyword: 'National ID' },
  { pattern: /\bs\/mime\b/i, keyword: 'S/MIME' },
  { pattern: /\bworm\b/i, keyword: 'WORM' },
  { pattern: /\bjournaling\b/i, keyword: 'Journaling' },
  { pattern: /\bimmutable\b/i, keyword: 'Immutable' },
  { pattern: /\bfinra\b/i, keyword: 'FINRA' },
  { pattern: /\bgdpr\b/i, keyword: 'GDPR' },
  { pattern: /\bdkim\b/i, keyword: 'DKIM' },
  { pattern: /\bdmarc\b/i, keyword: 'DMARC' },
  { pattern: /\bspf\b/i, keyword: 'SPF' },
  { pattern: /\bsoc\s*2\b/i, keyword: 'SOC 2' },
  { pattern: /\bencryption\b/i, keyword: 'Encryption' },
  { pattern: /\bcertificate\b/i, keyword: 'Certificate' },
  { pattern: /\bquarantine\b/i, keyword: 'Quarantine' },
  { pattern: /\bphishing\b/i, keyword: 'Phishing' },
  { pattern: /\bmx\b/i, keyword: 'MX' },
];

const POLICY_STOPWORDS = new Set([
  'enforce',
  'block',
  'legacy',
  'strict',
  'mode',
  'mandatory',
  'require',
  'permit',
  'only',
  'all',
  'users',
  'mail',
  'inbound',
  'outbound',
  'external',
  'global',
  'verified',
  'domains',
  'before',
  'delivery',
  'recipient',
  'fails',
  'validation',
  'below',
  'isolated',
  'parts',
  'patterns',
  'portal',
  'canonical',
  'envelopes',
  'vault',
  'user',
  'mailbox',
  'tokens',
  'port',
  'and',
  'the',
  'for',
  'with',
  'from',
  'into',
  'that',
  'this',
  'your',
  'their',
  'submission',
  'protection',
  'compliance',
  'transport',
  'identity',
  'threat',
  'attachment',
  'attachments',
  'archives',
  'documents',
  'scripts',
  'inspect',
  'fork',
  'defer',
  'object',
  'lock',
  'year',
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const escaped = escapeRegex(keyword);
  const pattern = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
  return pattern.test(haystack);
}

/**
 * Extracts concrete security keywords from the Admin Console's currently enabled
 * SecurityPolicy configurations. Disabled policies do not contribute keywords.
 */
export function extractPolicyKeywordRules(policies: SecurityPolicy[]): PolicyKeywordRule[] {
  const activePolicies = policies.filter((p) => p.enabled);

  return activePolicies
    .map((policy) => {
      const combined = `${policy.title} ${policy.description}`;
      const seen = new Set<string>();
      const keywords: string[] = [];

      for (const entry of KNOWN_POLICY_PHRASES) {
        if (entry.pattern.test(combined)) {
          const lower = entry.keyword.toLowerCase();
          if (!seen.has(lower)) {
            seen.add(lower);
            keywords.push(entry.keyword);
          }
        }
      }

      // Also extract salient domain tokens from custom or newly edited policy titles
      const titleTokens = policy.title
        .replace(/[^a-zA-Z0-9\-/.\s]/g, ' ')
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 4 && !POLICY_STOPWORDS.has(t.toLowerCase()));

      for (const token of titleTokens) {
        const lower = token.toLowerCase();
        if (!seen.has(lower) && keywords.length < 8) {
          seen.add(lower);
          keywords.push(token);
        }
      }

      return {
        policyId: policy.id,
        policyTitle: policy.title,
        category: policy.category,
        keywords,
      };
    })
    .filter((rule) => rule.keywords.length > 0);
}

export function getActivePolicyKeywordsList(policies: SecurityPolicy[]): string[] {
  const rules = extractPolicyKeywordRules(policies);
  const seen = new Set<string>();
  const list: string[] = [];
  for (const rule of rules) {
    for (const kw of rule.keywords) {
      const key = kw.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(kw);
      }
    }
  }
  return list;
}

export function classifyThreadPriority(
  thread: EmailThread,
  policyRules: PolicyKeywordRule[]
): ThreadPriorityAssessment {
  const bodySample = thread.messages
    .map((m) => m.bodyParagraphs.join(' '))
    .join(' ');
  const searchable = `${thread.subject} ${thread.snippet} ${thread.labels.join(' ')} ${bodySample}`;

  const highImportanceReasons: string[] = [];
  if (thread.importance === 'high') {
    highImportanceReasons.push('High Importance');
  }
  if (thread.isFlagged) {
    highImportanceReasons.push('Flagged');
  }
  if (thread.labels.includes('Legal Hold')) {
    highImportanceReasons.push('Legal Hold');
  }
  if (/\b(urgent|critical|action required|immediate)\b/i.test(thread.subject)) {
    highImportanceReasons.push('Urgent Subject');
  }

  const matchedPolicies: MatchedPolicyInfo[] = [];
  const allMatchedKeywordsSet = new Set<string>();
  const allMatchedKeywords: string[] = [];

  for (const rule of policyRules) {
    const hits = rule.keywords.filter((kw) => matchesKeyword(searchable, kw));
    if (hits.length > 0) {
      matchedPolicies.push({
        policyId: rule.policyId,
        policyTitle: rule.policyTitle,
        category: rule.category,
        matchedKeywords: hits,
      });
      for (const kw of hits) {
        const key = kw.toLowerCase();
        if (!allMatchedKeywordsSet.has(key)) {
          allMatchedKeywordsSet.add(key);
          allMatchedKeywords.push(kw);
        }
      }
    }
  }

  const isHighImportance = highImportanceReasons.length > 0;
  const hasPolicyMatch = matchedPolicies.length > 0;

  // Priority score governs ordering within each tier
  let score = 0;
  if (thread.isPinned) score += 1000;
  if (thread.importance === 'high') score += 320;
  if (thread.isFlagged) score += 260;
  if (thread.labels.includes('Legal Hold')) score += 220;
  if (/\b(urgent|critical|action required|immediate)\b/i.test(thread.subject)) score += 180;
  score += Math.min(240, matchedPolicies.length * 75 + allMatchedKeywords.length * 25);
  if (thread.isUnread) score += 35;
  if (thread.isStarred) score += 20;

  // Determine Smart Sort group tier
  const tier: SmartPriorityTier = isHighImportance
    ? 'critical'
    : hasPolicyMatch
      ? 'policy'
      : 'standard';

  return {
    tier,
    score,
    isHighImportance,
    highImportanceReasons,
    matchedPolicies,
    matchedKeywords: allMatchedKeywords,
  };
}

export function groupThreadsBySmartPriority(
  threads: EmailThread[],
  policies: SecurityPolicy[]
): SmartSortGroup[] {
  const policyRules = extractPolicyKeywordRules(policies);
  const buckets: Record<
    SmartPriorityTier,
    Array<{ thread: EmailThread; assessment: ThreadPriorityAssessment; originalIdx: number }>
  > = {
    critical: [],
    policy: [],
    standard: [],
  };

  threads.forEach((thread, idx) => {
    const assessment = classifyThreadPriority(thread, policyRules);
    buckets[assessment.tier].push({ thread, assessment, originalIdx: idx });
  });

  const sortBucket = (
    items: Array<{ thread: EmailThread; assessment: ThreadPriorityAssessment; originalIdx: number }>
  ) =>
    [...items]
      .sort((a, b) => {
        if (b.assessment.score !== a.assessment.score) {
          return b.assessment.score - a.assessment.score;
        }
        return a.originalIdx - b.originalIdx;
      })
      .map(({ thread, assessment }) => ({ thread, assessment }));

  const definitions: Array<{
    tier: SmartPriorityTier;
    label: string;
    description: string;
  }> = [
    {
      tier: 'critical',
      label: 'High Importance & Flagged',
      description: 'High-importance flags, legal holds, and urgent escalations',
    },
    {
      tier: 'policy',
      label: 'Security Policy Matches',
      description: 'Matches keywords from active Admin Console security policies',
    },
    {
      tier: 'standard',
      label: 'Standard Priority',
      description: 'General correspondence ordered by unread status and recency',
    },
  ];

  return definitions
    .map((def) => ({
      ...def,
      items: sortBucket(buckets[def.tier]),
    }))
    .filter((group) => group.items.length > 0);
}
