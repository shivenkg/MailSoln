import { MessageTraceEntry, MessageTraceHop, Tenant } from '../types';

export interface TracePipelineResult {
  hops: MessageTraceHop[];
  spamScore: number;
  spamThreshold: number;
  smtpCode: string;
  sourceIp: string;
}

export function buildMessageTracePipeline(
  trace: MessageTraceEntry,
  tenant: Tenant
): TracePipelineResult {
  const total = Math.max(trace.latencyMs, 12);
  const isRejected = trace.status === 'Rejected';
  const isQuarantined = trace.status === 'Quarantined';
  const isOutbound = trace.direction === 'Outbound';
  const isInternal = trace.direction === 'Internal';
  const primaryDomain =
    tenant.domains.find((d) => d.isPrimary)?.domain ?? tenant.domains[0]?.domain ?? 'acme-corp.com';

  const sourceIp =
    trace.sourceIp ??
    (isRejected
      ? '185.220.101.47'
      : isQuarantined
        ? trace.spf === 'pass'
          ? '195.201.44.82'
          : '45.142.212.19'
        : isOutbound || isInternal
          ? '198.51.100.40'
          : '203.0.113.51');

  const spamThreshold = 6.0;
  const spamScore =
    trace.spamScore ??
    (isRejected
      ? 9.8
      : isQuarantined
        ? trace.spf === 'pass'
          ? 5.4
          : 14.8
        : isInternal
          ? 0.1
          : 0.6);

  const smtpCode =
    trace.smtpResponse ??
    (isRejected
      ? '554 5.7.1 Relay access denied'
      : isQuarantined
        ? '250 2.0.0 Queued -> Held in S3 Quarantine Vault'
        : trace.released
          ? '250 2.0.0 OK (Admin Quarantine Release -> LMTP)'
          : isOutbound
            ? '250 2.0.0 OK (Accepted by remote MX via MTA-STS)'
            : '250 2.0.0 OK (Delivered via Dovecot LMTP)');

  // Split latency cleanly across hops
  const t1 = Math.max(4, Math.round(total * 0.14));
  const t2 = Math.max(3, Math.round(total * 0.16));
  const t3 = Math.max(4, Math.round(total * 0.34));
  const t4 = Math.max(2, Math.round(total * 0.18));
  const t5 = Math.max(2, total - (t1 + t2 + t3 + t4));

  const authAllPass = trace.spf === 'pass' && trace.dkim === 'pass' && trace.dmarc === 'pass';
  const journalingActive = tenant.journaling.enabled && Boolean(tenant.journaling.destinationEmail);

  if (isRejected) {
    const hops: MessageTraceHop[] = [
      {
        id: `${trace.id}-h1`,
        stage: 'SMTP Edge Gate',
        component: `mx1.alphanova-edge.net:25 (Postfix)`,
        offsetMs: 0,
        durationMs: total,
        status: 'blocked',
        summary: `Rejected at RCPT TO · ${smtpCode}`,
        details: [
          { label: 'Client IP', value: sourceIp },
          { label: 'Transport TLS', value: trace.tls },
          { label: 'Policy Hook', value: 'smtpd_relay_restrictions (Anti-Open-Relay)' },
          { label: 'SMTP Reply', value: smtpCode },
        ],
      },
      {
        id: `${trace.id}-h2`,
        stage: 'Auth & Alignment',
        component: 'SPF / DKIM / DMARC Milter',
        offsetMs: total,
        durationMs: 0,
        status: 'skipped',
        summary: 'Skipped — connection terminated at SMTP gate',
        details: [
          { label: 'SPF', value: trace.spf.toUpperCase() },
          { label: 'DKIM', value: trace.dkim.toUpperCase() },
          { label: 'DMARC', value: trace.dmarc.toUpperCase() },
        ],
      },
      {
        id: `${trace.id}-h3`,
        stage: 'Spam & AV Scan',
        component: 'Rspamd 3.9 + ClamAV',
        offsetMs: total,
        durationMs: 0,
        status: 'skipped',
        summary: 'Skipped — DATA payload never accepted',
        details: [
          { label: 'Scanner Status', value: 'Not invoked (pre-DATA rejection)' },
          { label: 'Threat Disposition', value: 'Edge IP rate-limit incremented' },
        ],
      },
      {
        id: `${trace.id}-h4`,
        stage: 'DLP & Journaling',
        component: 'Go Policy & WORM Fork',
        offsetMs: total,
        durationMs: 0,
        status: 'skipped',
        summary: 'Skipped — rejected envelope not journaled',
        details: [
          { label: 'Journaling Vault', value: journalingActive ? tenant.journaling.destinationEmail : 'Disabled' },
          { label: 'Action', value: 'None (Envelope rejected)' },
        ],
      },
      {
        id: `${trace.id}-h5`,
        stage: 'Final Disposition',
        component: 'SMTP Reject Sink',
        offsetMs: total,
        durationMs: 0,
        status: 'blocked',
        summary: '554 Rejected · Logged to Security Trace',
        details: [
          { label: 'Disposition', value: 'Rejected' },
          { label: 'Reason', value: trace.reason ?? smtpCode },
          { label: 'Total Latency', value: `${total} ms` },
        ],
      },
    ];

    return { hops, spamScore, spamThreshold, smtpCode, sourceIp };
  }

  if (isOutbound) {
    const hops: MessageTraceHop[] = [
      {
        id: `${trace.id}-h1`,
        stage: 'SMTP Submission',
        component: `submit.${primaryDomain}:587 (XOAUTH2)`,
        offsetMs: 0,
        durationMs: t1,
        status: 'passed',
        summary: `Authenticated submission · ${trace.tls}`,
        details: [
          { label: 'Sender', value: trace.sender },
          { label: 'Source IP', value: sourceIp },
          { label: 'Auth Method', value: 'OAuth2 XOAUTH2 (Passkey session)' },
          { label: 'Encryption', value: trace.tls },
        ],
      },
      {
        id: `${trace.id}-h2`,
        stage: 'Outbound DLP & Spam',
        component: 'Go DLP Engine + Rspamd Outbound',
        offsetMs: t1,
        durationMs: t2,
        status: 'passed',
        summary: `DLP clean · Outbound score ${spamScore.toFixed(1)} / ${spamThreshold.toFixed(1)}`,
        details: [
          { label: 'PII / PAN Scan', value: '0 policy violations' },
          { label: 'Outbound Score', value: `${spamScore.toFixed(1)} (Threshold ${spamThreshold.toFixed(1)})` },
          { label: 'Rate Quota', value: 'Within tenant egress window' },
        ],
      },
      {
        id: `${trace.id}-h3`,
        stage: 'DKIM Sign & Journal',
        component: 'KMS 2048-bit DKIM + WORM Fork',
        offsetMs: t1 + t2,
        durationMs: t3,
        status: 'passed',
        summary: journalingActive
          ? `DKIM signed · BCC forked to ${tenant.journaling.destinationEmail}`
          : 'DKIM 2048-bit RSA signature attached',
        details: [
          { label: 'DKIM Signing', value: `Pass (2048-bit RSA · KMS wrapped)` },
          { label: 'WORM Journaling', value: journalingActive ? `Forked -> ${tenant.journaling.destinationEmail}` : 'Disabled for tenant' },
          { label: 'Envelope Format', value: tenant.journaling.envelopeFormat },
        ],
      },
      {
        id: `${trace.id}-h4`,
        stage: 'MTA-STS Egress Gate',
        component: 'Postfix Outbound Relay',
        offsetMs: t1 + t2 + t3,
        durationMs: t4,
        status: 'passed',
        summary: `Remote MX verified · ${trace.tls}`,
        details: [
          { label: 'Recipient Domain', value: trace.recipient.split('@')[1] ?? trace.recipient },
          { label: 'TLS Policy', value: trace.tls },
          { label: 'Egress IP Pool', value: 'Dedicated Sovereign Pool #1' },
        ],
      },
      {
        id: `${trace.id}-h5`,
        stage: 'Final Disposition',
        component: 'Remote MX Delivery',
        offsetMs: t1 + t2 + t3 + t4,
        durationMs: t5,
        status: 'passed',
        summary: smtpCode,
        details: [
          { label: 'Disposition', value: trace.status },
          { label: 'Message-ID', value: trace.messageId },
          { label: 'Total Latency', value: `${total} ms` },
        ],
      },
    ];

    return { hops, spamScore, spamThreshold, smtpCode, sourceIp };
  }

  // Inbound & Internal pipeline
  const hops: MessageTraceHop[] = [
    {
      id: `${trace.id}-h1`,
      stage: 'SMTP Edge Gate',
      component: isInternal ? `lmtp-internal.${primaryDomain}` : `mx1.alphanova-edge.net:25 (Postfix)`,
      offsetMs: 0,
      durationMs: t1,
      status: 'passed',
      summary: `Tenant recipient verified · ${trace.tls}`,
      details: [
        { label: 'Source IP', value: sourceIp },
        { label: 'Transport TLS', value: trace.tls },
        { label: 'Recipient Check', value: `Active mailbox (${trace.recipient})` },
        { label: 'Open-Relay Gate', value: 'Passed' },
      ],
    },
    {
      id: `${trace.id}-h2`,
      stage: 'Auth & Alignment',
      component: 'SPF / DKIM / DMARC Milter',
      offsetMs: t1,
      durationMs: t2,
      status: authAllPass ? 'passed' : 'warning',
      summary: `SPF ${trace.spf.toUpperCase()} · DKIM ${trace.dkim.toUpperCase()} · DMARC ${trace.dmarc.toUpperCase()}`,
      details: [
        { label: 'SPF Result', value: trace.spf.toUpperCase() },
        { label: 'DKIM Signature', value: trace.dkim.toUpperCase() },
        { label: 'DMARC Alignment', value: trace.dmarc.toUpperCase() },
        { label: 'Header From', value: trace.sender },
      ],
    },
    {
      id: `${trace.id}-h3`,
      stage: 'Spam & AV Scan',
      component: 'Rspamd 3.9 + ClamAV + Sandbox',
      offsetMs: t1 + t2,
      durationMs: t3,
      status: isQuarantined ? 'blocked' : spamScore >= 4.0 ? 'warning' : 'passed',
      summary: isQuarantined
        ? `Flagged · Score ${spamScore.toFixed(1)} / ${spamThreshold.toFixed(1)} · Held by policy`
        : `Clean · Rspamd score ${spamScore.toFixed(1)} / ${spamThreshold.toFixed(1)}`,
      details: [
        { label: 'Rspamd Score', value: `${spamScore.toFixed(1)} (Quarantine >= ${spamThreshold.toFixed(1)})` },
        { label: 'ClamAV / MicroVM', value: isQuarantined ? 'Quarantine trigger matched' : 'No malware signatures' },
        { label: 'Rule Note', value: trace.reason ?? 'Standard Bayesian + URL reputation pass' },
      ],
    },
    {
      id: `${trace.id}-h4`,
      stage: 'Policy & Journaling',
      component: 'Sieve Engine + WORM Vault',
      offsetMs: t1 + t2 + t3,
      durationMs: t4,
      status: isQuarantined ? 'warning' : 'passed',
      summary: isQuarantined
        ? 'Routed to encrypted S3 Quarantine prefix'
        : journalingActive
          ? `S3 MIME stored · BCC journaled`
          : 'Encrypted S3 MIME written · Sieve applied',
      details: [
        { label: 'S3 Object Key', value: isQuarantined ? `s3://alphanova/quarantine/${trace.id}.eml` : `s3://alphanova/${tenant.slug}/${trace.id}.eml` },
        { label: 'Compliance BCC', value: journalingActive && !isQuarantined ? tenant.journaling.destinationEmail : isQuarantined ? 'Deferred until release' : 'Disabled' },
        { label: 'KMS Encryption', value: `Per-tenant CMK (${tenant.slug})` },
      ],
    },
    {
      id: `${trace.id}-h5`,
      stage: 'Final Disposition',
      component: isQuarantined ? 'Admin Quarantine Queue' : 'Dovecot LMTP / IMAP IDLE',
      offsetMs: t1 + t2 + t3 + t4,
      durationMs: t5,
      status: isQuarantined ? 'warning' : 'passed',
      summary: isQuarantined
        ? 'Quarantined · Awaiting Admin Release or Purge'
        : trace.released
          ? 'Delivered to Inbox (Released by Admin)'
          : 'Delivered to Inbox · OpenSearch Indexed',
      details: [
        { label: 'Disposition', value: trace.status },
        { label: 'SMTP / LMTP Reply', value: smtpCode },
        { label: 'Message-ID', value: trace.messageId },
        { label: 'Total Latency', value: `${total} ms` },
      ],
    },
  ];

  return { hops, spamScore, spamThreshold, smtpCode, sourceIp };
}

export function formatRetentionDays(days: number): string {
  if (days >= 365 && days % 365 === 0) {
    const yrs = days / 365;
    return `${yrs} ${yrs === 1 ? 'year' : 'years'} (${days.toLocaleString()}d)`;
  }
  return `${days.toLocaleString()} days`;
}
