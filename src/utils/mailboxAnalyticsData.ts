import { MailVolumePoint, Tenant } from '../types';

export interface StorageTrendPoint {
  period: string;
  activeMailboxTb: number;
  attachmentsTb: number;
  coldArchiveTb: number;
  totalTb: number;
  quotaTb: number;
}

export type DomainTrafficCategory = 'Internal' | 'Partner' | 'Cloud SaaS' | 'External';

export interface DomainTrafficEntry {
  domain: string;
  messages: number;
  tlsPct: number;
  authPassPct: number;
  avgSizeKb: number;
  category: DomainTrafficCategory;
}

export interface TenantMailboxAnalytics {
  volume30d: MailVolumePoint[];
  storageTrends12m: StorageTrendPoint[];
  topSenderDomains: DomainTrafficEntry[];
  topRecipientDomains: DomainTrafficEntry[];
  monthlyGrowthTb: number;
  projected90dTb: number;
}

const MONTH_LABELS = [
  'Dec 25',
  'Jan 26',
  'Feb 26',
  'Mar 26',
  'Apr 26',
  'May 26',
  'Jun 26',
  'Jul 26',
  'Aug 26',
  'Sep 26',
  'Oct 26',
  'Nov 26',
];

function buildDateLabel(daysAgoFromNov27: number): string {
  const base = new Date(Date.UTC(2026, 10, 27)); // Nov 27, 2026
  base.setUTCDate(base.getUTCDate() - daysAgoFromNov27);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[base.getUTCMonth()]} ${base.getUTCDate()}`;
}

function build30DayVolume(tenant: Tenant): MailVolumePoint[] {
  const recent7 = tenant.mailVolume;
  const avgInbound =
    recent7.reduce((sum, p) => sum + p.inbound, 0) / Math.max(1, recent7.length);
  const avgOutbound =
    recent7.reduce((sum, p) => sum + p.outbound, 0) / Math.max(1, recent7.length);
  const avgBlocked =
    recent7.reduce((sum, p) => sum + p.blocked, 0) / Math.max(1, recent7.length);

  const prior23: MailVolumePoint[] = [];
  for (let daysAgo = 29; daysAgo >= 7; daysAgo -= 1) {
    const dt = new Date(Date.UTC(2026, 10, 27));
    dt.setUTCDate(dt.getUTCDate() - daysAgo);
    const dow = dt.getUTCDay();
    const isWeekend = dow === 0 || dow === 6;
    const wave = Math.sin(daysAgo * 0.65) * 0.08 + Math.cos(daysAgo * 0.31) * 0.05;
    const factor = (isWeekend ? 0.46 : 1.04) * (1 + wave);
    const blockedWave = (isWeekend ? 0.68 : 1.03) * (1 + Math.sin(daysAgo * 1.1) * 0.14);

    prior23.push({
      day: buildDateLabel(daysAgo),
      inbound: Math.round(avgInbound * factor),
      outbound: Math.round(avgOutbound * factor),
      blocked: Math.round(avgBlocked * blockedWave),
    });
  }

  return [...prior23, ...recent7];
}

function buildStorageTrends(tenant: Tenant): {
  trends12m: StorageTrendPoint[];
  monthlyGrowthTb: number;
  projected90dTb: number;
} {
  const currentTotal = tenant.storageUsedTb;
  const startTotal = Number((currentTotal * 0.68).toFixed(2));
  const step = (currentTotal - startTotal) / (MONTH_LABELS.length - 1);

  const trends12m: StorageTrendPoint[] = MONTH_LABELS.map((period, idx) => {
    const seasonal = idx === MONTH_LABELS.length - 1 ? 0 : Math.sin(idx * 0.8) * step * 0.25;
    const total =
      idx === MONTH_LABELS.length - 1
        ? currentTotal
        : Number(Math.max(0.5, startTotal + step * idx + seasonal).toFixed(2));
    // Cold archive ratio grows gradually as retention rules move aged mail to S3
    const coldShare = 0.22 + (idx / (MONTH_LABELS.length - 1)) * 0.08;
    const attachShare = 0.34;
    const activeShare = 1 - coldShare - attachShare;

    const activeMailboxTb = Number((total * activeShare).toFixed(2));
    const attachmentsTb = Number((total * attachShare).toFixed(2));
    const coldArchiveTb = Number(
      Math.max(0.1, total - activeMailboxTb - attachmentsTb).toFixed(2)
    );

    return {
      period,
      activeMailboxTb,
      attachmentsTb,
      coldArchiveTb,
      totalTb: Number((activeMailboxTb + attachmentsTb + coldArchiveTb).toFixed(2)),
      quotaTb: tenant.storageQuotaTb,
    };
  });

  const last = trends12m[trends12m.length - 1].totalTb;
  const prev = trends12m[trends12m.length - 2].totalTb;
  const monthlyGrowthTb = Number(Math.max(0.1, last - prev).toFixed(2));
  const projected90dTb = Number((last + monthlyGrowthTb * 3).toFixed(1));

  return { trends12m, monthlyGrowthTb, projected90dTb };
}

function buildDomainDistributions(tenant: Tenant): {
  topSenderDomains: DomainTrafficEntry[];
  topRecipientDomains: DomainTrafficEntry[];
} {
  const primaryDomain =
    tenant.domains.find((d) => d.isPrimary)?.domain ??
    tenant.domains[0]?.domain ??
    'acme-corp.com';

  if (tenant.id === 'ten-northstar') {
    return {
      topSenderDomains: [
        { domain: 'northstarfin.com', messages: 148200, tlsPct: 100, authPassPct: 100, avgSizeKb: 142, category: 'Internal' },
        { domain: 'bloomberg.net', messages: 64100, tlsPct: 100, authPassPct: 99.8, avgSizeKb: 218, category: 'Partner' },
        { domain: 'clearinghouse.org', messages: 51900, tlsPct: 100, authPassPct: 99.9, avgSizeKb: 312, category: 'Partner' },
        { domain: 'dtcc.com', messages: 38400, tlsPct: 99.9, authPassPct: 99.7, avgSizeKb: 264, category: 'Partner' },
        { domain: 'finra-alerts.org', messages: 27800, tlsPct: 100, authPassPct: 100, avgSizeKb: 96, category: 'External' },
        { domain: 'salesforce.com', messages: 22600, tlsPct: 99.6, authPassPct: 98.9, avgSizeKb: 118, category: 'Cloud SaaS' },
        { domain: 'docusign.net', messages: 16400, tlsPct: 100, authPassPct: 99.5, avgSizeKb: 420, category: 'Cloud SaaS' },
      ],
      topRecipientDomains: [
        { domain: 'northstarfin.com', messages: 152400, tlsPct: 100, authPassPct: 100, avgSizeKb: 138, category: 'Internal' },
        { domain: 'clearinghouse.org', messages: 46800, tlsPct: 100, authPassPct: 100, avgSizeKb: 284, category: 'Partner' },
        { domain: 'globalbank.example', messages: 34200, tlsPct: 99.8, authPassPct: 99.6, avgSizeKb: 390, category: 'Partner' },
        { domain: 'bloomberg.net', messages: 29100, tlsPct: 100, authPassPct: 99.9, avgSizeKb: 176, category: 'Partner' },
        { domain: 'archive.northstarfin.com', messages: 26500, tlsPct: 100, authPassPct: 100, avgSizeKb: 340, category: 'Internal' },
        { domain: 'custody-trust.com', messages: 19300, tlsPct: 99.4, authPassPct: 99.2, avgSizeKb: 512, category: 'External' },
        { domain: 'sec-filings.gov', messages: 11800, tlsPct: 100, authPassPct: 100, avgSizeKb: 640, category: 'External' },
      ],
    };
  }

  if (tenant.id === 'ten-kestrel') {
    return {
      topSenderDomains: [
        { domain: 'kestrelbio.eu', messages: 74900, tlsPct: 100, authPassPct: 100, avgSizeKb: 248, category: 'Internal' },
        { domain: 'ema-review.eu', messages: 26400, tlsPct: 100, authPassPct: 99.9, avgSizeKb: 580, category: 'Partner' },
        { domain: 'basel-clinical.ch', messages: 21800, tlsPct: 99.8, authPassPct: 99.6, avgSizeKb: 615, category: 'Partner' },
        { domain: 'medidata-trials.eu', messages: 17900, tlsPct: 99.9, authPassPct: 99.4, avgSizeKb: 340, category: 'Cloud SaaS' },
        { domain: 'github.com', messages: 13200, tlsPct: 100, authPassPct: 99.8, avgSizeKb: 64, category: 'Cloud SaaS' },
        { domain: 'veritas-assurance.eu', messages: 9600, tlsPct: 100, authPassPct: 99.7, avgSizeKb: 490, category: 'Partner' },
        { domain: 'lab-supply.de', messages: 7400, tlsPct: 96.4, authPassPct: 94.2, avgSizeKb: 188, category: 'External' },
      ],
      topRecipientDomains: [
        { domain: 'kestrelbio.eu', messages: 76200, tlsPct: 100, authPassPct: 100, avgSizeKb: 242, category: 'Internal' },
        { domain: 'ema-review.eu', messages: 22900, tlsPct: 100, authPassPct: 100, avgSizeKb: 720, category: 'Partner' },
        { domain: 'basel-clinical.ch', messages: 18400, tlsPct: 100, authPassPct: 99.8, avgSizeKb: 540, category: 'Partner' },
        { domain: 'munich-diagnostics.de', messages: 14100, tlsPct: 99.5, authPassPct: 99.1, avgSizeKb: 430, category: 'Partner' },
        { domain: 'medidata-trials.eu', messages: 11600, tlsPct: 100, authPassPct: 99.8, avgSizeKb: 290, category: 'Cloud SaaS' },
        { domain: 'eu-cro-network.org', messages: 8900, tlsPct: 98.7, authPassPct: 97.9, avgSizeKb: 380, category: 'External' },
        { domain: 'swissmedic.ch', messages: 6200, tlsPct: 100, authPassPct: 100, avgSizeKb: 610, category: 'External' },
      ],
    };
  }

  return {
    topSenderDomains: [
      { domain: primaryDomain, messages: 418600, tlsPct: 100, authPassPct: 100, avgSizeKb: 186, category: 'Internal' },
      { domain: 'github.com', messages: 164200, tlsPct: 100, authPassPct: 99.9, avgSizeKb: 52, category: 'Cloud SaaS' },
      { domain: 'veritas-assurance.eu', messages: 112800, tlsPct: 100, authPassPct: 99.8, avgSizeKb: 468, category: 'Partner' },
      { domain: 'globalbank.example', messages: 94300, tlsPct: 99.7, authPassPct: 99.5, avgSizeKb: 312, category: 'Partner' },
      { domain: 'okta.com', messages: 81400, tlsPct: 100, authPassPct: 100, avgSizeKb: 44, category: 'Cloud SaaS' },
      { domain: 'partner-logistics.de', messages: 68900, tlsPct: 97.8, authPassPct: 95.4, avgSizeKb: 290, category: 'External' },
      { domain: 'eu.acme-corp.com', messages: 61200, tlsPct: 100, authPassPct: 99.2, avgSizeKb: 204, category: 'Internal' },
    ],
    topRecipientDomains: [
      { domain: primaryDomain, messages: 432100, tlsPct: 100, authPassPct: 100, avgSizeKb: 192, category: 'Internal' },
      { domain: 'globalbank.example', messages: 124600, tlsPct: 100, authPassPct: 100, avgSizeKb: 344, category: 'Partner' },
      { domain: 'veritas-assurance.eu', messages: 98700, tlsPct: 100, authPassPct: 100, avgSizeKb: 524, category: 'Partner' },
      { domain: 'northstarfin.com', messages: 86400, tlsPct: 100, authPassPct: 100, avgSizeKb: 278, category: 'Partner' },
      { domain: 'kestrelbio.eu', messages: 71900, tlsPct: 100, authPassPct: 99.9, avgSizeKb: 318, category: 'Partner' },
      { domain: 'partner-logistics.de', messages: 58400, tlsPct: 98.9, authPassPct: 98.6, avgSizeKb: 245, category: 'External' },
      { domain: 'gmail.com', messages: 49200, tlsPct: 99.9, authPassPct: 99.7, avgSizeKb: 164, category: 'External' },
    ],
  };
}

export function buildTenantMailboxAnalytics(tenant: Tenant): TenantMailboxAnalytics {
  const volume30d = build30DayVolume(tenant);
  const { trends12m, monthlyGrowthTb, projected90dTb } = buildStorageTrends(tenant);
  const { topSenderDomains, topRecipientDomains } = buildDomainDistributions(tenant);

  return {
    volume30d,
    storageTrends12m: trends12m,
    topSenderDomains,
    topRecipientDomains,
    monthlyGrowthTb,
    projected90dTb,
  };
}

export function buildAnalyticsCsv(
  tenant: Tenant,
  analytics: TenantMailboxAnalytics,
  rangeDays: 7 | 14 | 30
): string {
  const volumeSlice = analytics.volume30d.slice(-rangeDays);
  const lines: string[] = [
    `# AlphaNova Mailbox Analytics Export — ${tenant.name} (${tenant.slug})`,
    `# Range: Last ${rangeDays} days · Storage Used: ${tenant.storageUsedTb} TB / ${tenant.storageQuotaTb} TB`,
    '',
    'Section,Label,MetricA,MetricB,MetricC',
  ];

  for (const pt of volumeSlice) {
    lines.push(`MessageVolume,${pt.day},${pt.inbound},${pt.outbound},${pt.blocked}`);
  }
  for (const st of analytics.storageTrends12m) {
    lines.push(
      `StorageTrendTB,${st.period},${st.activeMailboxTb},${st.attachmentsTb},${st.coldArchiveTb}`
    );
  }
  for (const dom of analytics.topSenderDomains) {
    lines.push(`TopSenderDomain,${dom.domain},${dom.messages},${dom.tlsPct}%,${dom.authPassPct}%`);
  }
  for (const dom of analytics.topRecipientDomains) {
    lines.push(
      `TopRecipientDomain,${dom.domain},${dom.messages},${dom.tlsPct}%,${dom.authPassPct}%`
    );
  }

  return lines.join('\n');
}
