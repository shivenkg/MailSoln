import {
  DlpEnforcementMode,
  DocumentClassificationLevel,
  EmailAttachment,
  MailboxDlpPolicy,
  ManagedUser,
} from '../types';

export const DOCUMENT_CLASSIFICATION_LEVELS: DocumentClassificationLevel[] = [
  'Public',
  'Internal',
  'Confidential',
  'Restricted',
];

export const DLP_ENFORCEMENT_MODES: DlpEnforcementMode[] = [
  'Allow with Label',
  'Warn External',
  'Block External',
];

export const MAX_ATTACHMENT_PRESET_MB = [2, 5, 10, 15, 20, 25, 35, 50, 75, 100] as const;

export const DEFAULT_MAILBOX_DLP_POLICY: MailboxDlpPolicy = {
  maxAttachmentSizeMb: 25,
  defaultClassification: 'Internal',
  allowedClassifications: ['Public', 'Internal', 'Confidential', 'Restricted'],
  requireClassificationLabel: true,
  externalShareAction: 'Warn External',
  blockSensitiveKeywords: true,
  configuredByRole: 'Super Admin',
};

export function getEffectiveMailboxDlpPolicy(
  user?: Pick<ManagedUser, 'dlpPolicy' | 'department' | 'role'> | null
): MailboxDlpPolicy {
  if (user?.dlpPolicy) {
    const allowed =
      user.dlpPolicy.allowedClassifications.length > 0
        ? user.dlpPolicy.allowedClassifications
        : [user.dlpPolicy.defaultClassification];
    const safeMax = Math.min(100, Math.max(1, Math.round(user.dlpPolicy.maxAttachmentSizeMb || 25)));
    return {
      ...DEFAULT_MAILBOX_DLP_POLICY,
      ...user.dlpPolicy,
      maxAttachmentSizeMb: safeMax,
      allowedClassifications: allowed.includes(user.dlpPolicy.defaultClassification)
        ? allowed
        : [user.dlpPolicy.defaultClassification, ...allowed],
    };
  }

  // Sensible role/department fallback for existing seeded accounts
  const dept = (user?.department ?? '').toLowerCase();
  if (dept.includes('finance') || dept.includes('legal') || dept.includes('compliance')) {
    return {
      maxAttachmentSizeMb: 15,
      defaultClassification: 'Confidential',
      allowedClassifications: ['Internal', 'Confidential', 'Restricted'],
      requireClassificationLabel: true,
      externalShareAction: 'Block External',
      blockSensitiveKeywords: true,
      configuredByRole: 'Tenant Admin',
    };
  }
  if (dept.includes('security')) {
    return {
      maxAttachmentSizeMb: 20,
      defaultClassification: 'Restricted',
      allowedClassifications: ['Internal', 'Confidential', 'Restricted'],
      requireClassificationLabel: true,
      externalShareAction: 'Block External',
      blockSensitiveKeywords: true,
      configuredByRole: 'Super Admin',
    };
  }

  return { ...DEFAULT_MAILBOX_DLP_POLICY };
}

export function getClassificationBadgeClasses(level: DocumentClassificationLevel): string {
  switch (level) {
    case 'Public':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300';
    case 'Internal':
      return 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300';
    case 'Confidential':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300';
    case 'Restricted':
      return 'border-red-200 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/50 dark:text-red-300';
  }
}

export function extractEmailAddresses(raw: string): string[] {
  if (!raw.trim()) return [];
  return raw
    .split(/[,;\s]+/)
    .map((token) => token.trim().replace(/^<|>$/g, '').toLowerCase())
    .filter((token) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(token));
}

export interface OutboundDlpEvaluation {
  status: 'allow' | 'warn' | 'block';
  reasons: string[];
  externalRecipients: string[];
  sensitiveMatches: string[];
}

const BASIC_DLP_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'US SSN pattern', regex: /\b\d{3}-\d{2}-\d{4}\b/ },
  { label: 'Payment card number', regex: /\b(?:\d[ -]*?){15,16}\b/ },
  { label: 'Private key material', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i },
  { label: 'Cloud/API secret token', regex: /\b(?:AKIA[0-9A-Z]{16}|sk_live_[0-9a-zA-Z]{16,})\b/ },
];

export function evaluateOutboundDlp(params: {
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  attachments: EmailAttachment[];
  classification?: DocumentClassificationLevel;
  policy: MailboxDlpPolicy;
  internalDomains: string[];
}): OutboundDlpEvaluation {
  const {
    to,
    cc,
    bcc,
    subject,
    body,
    attachments,
    classification,
    policy,
    internalDomains,
  } = params;

  const normalizedInternal = new Set(
    internalDomains.map((d) => d.trim().toLowerCase()).filter(Boolean)
  );
  const allRecipients = [
    ...extractEmailAddresses(to),
    ...extractEmailAddresses(cc),
    ...extractEmailAddresses(bcc),
  ];
  const externalRecipients = allRecipients.filter((email) => {
    const domain = email.split('@')[1]?.toLowerCase() ?? '';
    return domain && normalizedInternal.size > 0 && !normalizedInternal.has(domain);
  });

  const blockReasons: string[] = [];
  const warnReasons: string[] = [];

  // 1. Attachment total size check against provisioned maxAttachmentSizeMb
  const maxBytes = policy.maxAttachmentSizeMb * 1024 * 1024;
  const totalBytes = attachments.reduce((sum, att) => sum + att.sizeBytes, 0);
  if (totalBytes > maxBytes) {
    blockReasons.push(
      `Total attachments (${(totalBytes / (1024 * 1024)).toFixed(1)} MB) exceed this mailbox's provisioned ${policy.maxAttachmentSizeMb} MB limit.`
    );
  }

  // 2. Mandatory classification label check
  if (policy.requireClassificationLabel && !classification) {
    blockReasons.push('A document classification label is required by mailbox DLP policy.');
  }

  // 3. Allowed classification check
  if (classification && !policy.allowedClassifications.includes(classification)) {
    blockReasons.push(
      `Classification "${classification}" is not permitted for this mailbox (allowed: ${policy.allowedClassifications.join(', ')}).`
    );
  }

  // 4. External sharing check for Confidential / Restricted messages & attachments
  const isSensitiveClass =
    classification === 'Confidential' || classification === 'Restricted';
  if (isSensitiveClass && externalRecipients.length > 0) {
    const preview = externalRecipients.slice(0, 2).join(', ');
    const more = externalRecipients.length > 2 ? ` +${externalRecipients.length - 2} more` : '';
    if (policy.externalShareAction === 'Block External') {
      blockReasons.push(
        `DLP policy blocks sending "${classification}" messages to external recipient(s): ${preview}${more}.`
      );
    } else if (policy.externalShareAction === 'Warn External') {
      warnReasons.push(
        `You are sending "${classification}" content externally (${preview}${more}). Confirm recipient authorization before sending.`
      );
    }
  }

  // 5. Basic DLP keyword/pattern scan across subject, body & attachment filenames
  const sensitiveMatches: string[] = [];
  if (policy.blockSensitiveKeywords) {
    const combinedText = [
      subject,
      body,
      ...attachments.map((att) => att.filename),
    ].join('\n');

    for (const pattern of BASIC_DLP_PATTERNS) {
      if (pattern.regex.test(combinedText)) {
        sensitiveMatches.push(pattern.label);
      }
    }

    if (sensitiveMatches.length > 0) {
      if (externalRecipients.length > 0 || policy.externalShareAction === 'Block External') {
        blockReasons.push(
          `Basic DLP scanner blocked sensitive data (${sensitiveMatches.join(', ')}) in outbound content.`
        );
      } else {
        warnReasons.push(
          `Basic DLP scanner detected potential sensitive data (${sensitiveMatches.join(', ')}). Verify before sending.`
        );
      }
    }
  }

  if (blockReasons.length > 0) {
    return {
      status: 'block',
      reasons: [...blockReasons, ...warnReasons],
      externalRecipients,
      sensitiveMatches,
    };
  }
  if (warnReasons.length > 0) {
    return {
      status: 'warn',
      reasons: warnReasons,
      externalRecipients,
      sensitiveMatches,
    };
  }

  return {
    status: 'allow',
    reasons: [],
    externalRecipients,
    sensitiveMatches,
  };
}
