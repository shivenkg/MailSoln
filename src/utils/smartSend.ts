import { Contact, EmailThread } from '../types';

export interface SmartSendSuggestion {
  id: string;
  label: string;
  recommended: boolean;
  scheduledFor: string;
  senderLocalLabel: string;
  recipientLocalLabel: string;
  rationale: string;
  windowSummary: string;
}

export interface SmartSendAnalysis {
  recipientName: string;
  recipientEmail: string;
  recipientCount: number;
  timezoneIana: string;
  timezoneAbbr: string;
  timezoneCity: string;
  utcOffsetHours: number;
  recipientCurrentLocalTime: string;
  isCurrentlyInWorkingHours: boolean;
  peakWindowLabel: string;
  medianReplyMinutes: number;
  historicalSampleSize: number;
  hasHistoricalData: boolean;
  suggestions: SmartSendSuggestion[];
}

interface TimezoneInfo {
  iana: string;
  abbr: string;
  city: string;
  offsetHours: number;
}

interface HistoricalReplyProfile {
  peakStartHour: number; // 0-23 in recipient local time
  peakEndHour: number;
  secondaryHour: number;
  medianReplyMinutes: number;
  sampleSize: number;
}

const CITY_TIMEZONES: Array<{ match: RegExp; tz: TimezoneInfo }> = [
  {
    match: /san francisco|seattle|los angeles|pacific|california|\bca\b|\bwa\b/i,
    tz: { iana: 'America/Los_Angeles', abbr: 'PST', city: 'US Pacific', offsetHours: -8 },
  },
  {
    match: /new york|boston|washington|miami|eastern|\bny\b|\bma\b/i,
    tz: { iana: 'America/New_York', abbr: 'EST', city: 'New York', offsetHours: -5 },
  },
  {
    match: /chicago|austin|dallas|central|\bil\b|\btx\b/i,
    tz: { iana: 'America/Chicago', abbr: 'CST', city: 'US Central', offsetHours: -6 },
  },
  {
    match: /london|uk|united kingdom|manchester|dublin/i,
    tz: { iana: 'Europe/London', abbr: 'GMT', city: 'London', offsetHours: 0 },
  },
  {
    match: /frankfurt|berlin|munich|paris|amsterdam|zurich|madrid|\bde\b|\bfr\b|\beu\b/i,
    tz: { iana: 'Europe/Berlin', abbr: 'CET', city: 'Frankfurt', offsetHours: 1 },
  },
  {
    match: /tokyo|japan|seoul/i,
    tz: { iana: 'Asia/Tokyo', abbr: 'JST', city: 'Tokyo', offsetHours: 9 },
  },
  {
    match: /singapore|hong kong/i,
    tz: { iana: 'Asia/Singapore', abbr: 'SGT', city: 'Singapore', offsetHours: 8 },
  },
  {
    match: /sydney|melbourne|australia/i,
    tz: { iana: 'Australia/Sydney', abbr: 'AEDT', city: 'Sydney', offsetHours: 11 },
  },
  {
    match: /global.*24\/7|utc/i,
    tz: { iana: 'UTC', abbr: 'UTC', city: 'Global (UTC)', offsetHours: 0 },
  },
  {
    match: /global/i,
    tz: { iana: 'America/New_York', abbr: 'EST', city: 'Global (EST Overlap)', offsetHours: -5 },
  },
];

const KNOWN_REPLY_PROFILES: Record<string, HistoricalReplyProfile> = {
  'david.okafor@acme-corp.com': {
    peakStartHour: 9,
    peakEndHour: 11,
    secondaryHour: 14,
    medianReplyMinutes: 18,
    sampleSize: 26,
  },
  'marcus.chen@acme-corp.com': {
    peakStartHour: 9,
    peakEndHour: 11,
    secondaryHour: 15,
    medianReplyMinutes: 14,
    sampleSize: 42,
  },
  'elena.rostova@acme-corp.com': {
    peakStartHour: 8,
    peakEndHour: 10,
    secondaryHour: 13,
    medianReplyMinutes: 22,
    sampleSize: 31,
  },
  'hannah.lindholm@acme-corp.com': {
    peakStartHour: 13,
    peakEndHour: 16,
    secondaryHour: 10,
    medianReplyMinutes: 41,
    sampleSize: 19,
  },
  'priya.s@acme-corp.com': {
    peakStartHour: 10,
    peakEndHour: 12,
    secondaryHour: 15,
    medianReplyMinutes: 16,
    sampleSize: 23,
  },
  'm.kessler@veritas-assurance.eu': {
    peakStartHour: 9,
    peakEndHour: 12,
    secondaryHour: 14,
    medianReplyMinutes: 34,
    sampleSize: 14,
  },
  'exec-team@acme-corp.com': {
    peakStartHour: 8,
    peakEndHour: 10,
    secondaryHour: 14,
    medianReplyMinutes: 38,
    sampleSize: 17,
  },
  'secops@acme-corp.com': {
    peakStartHour: 9,
    peakEndHour: 12,
    secondaryHour: 16,
    medianReplyMinutes: 9,
    sampleSize: 54,
  },
};

const SENDER_TIMEZONE: TimezoneInfo = {
  iana: 'America/Los_Angeles',
  abbr: 'PST',
  city: 'San Francisco',
  offsetHours: -8,
};

function inferTimezoneFromEmail(email: string, contact?: Contact): TimezoneInfo {
  if (contact?.location) {
    for (const rule of CITY_TIMEZONES) {
      if (rule.match.test(contact.location)) {
        return {
          ...rule.tz,
          city: contact.location.split(',')[0].trim() || rule.tz.city,
        };
      }
    }
  }

  const lower = email.toLowerCase();
  if (lower.endsWith('.eu') || lower.endsWith('.de') || lower.endsWith('.fr') || lower.includes('eu.')) {
    return { iana: 'Europe/Berlin', abbr: 'CET', city: 'Central Europe', offsetHours: 1 };
  }
  if (lower.endsWith('.uk') || lower.endsWith('.co.uk')) {
    return { iana: 'Europe/London', abbr: 'GMT', city: 'London', offsetHours: 0 };
  }
  if (lower.endsWith('.jp')) {
    return { iana: 'Asia/Tokyo', abbr: 'JST', city: 'Tokyo', offsetHours: 9 };
  }
  if (lower.endsWith('.au')) {
    return { iana: 'Australia/Sydney', abbr: 'AEDT', city: 'Sydney', offsetHours: 11 };
  }
  if (lower.endsWith('.sg')) {
    return { iana: 'Asia/Singapore', abbr: 'SGT', city: 'Singapore', offsetHours: 8 };
  }

  return SENDER_TIMEZONE;
}

function formatHour12(hour24: number, minute = 0): string {
  const normalized = ((hour24 % 24) + 24) % 24;
  const period = normalized >= 12 ? 'PM' : 'AM';
  const hour12 = normalized % 12 === 0 ? 12 : normalized % 12;
  const minStr = minute.toString().padStart(2, '0');
  return `${hour12}:${minStr} ${period}`;
}

function getDatePartsInOffset(utcMs: number, offsetHours: number) {
  const shifted = new Date(utcMs + offsetHours * 3600 * 1000);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    monthLabel: months[shifted.getUTCMonth()],
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(),
    dayLabel: days[shifted.getUTCDay()],
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

function formatInTimezone(utcMs: number, tz: TimezoneInfo): string {
  const p = getDatePartsInOffset(utcMs, tz.offsetHours);
  return `${p.dayLabel}, ${p.monthLabel} ${p.day} · ${formatHour12(p.hour, p.minute)} ${tz.abbr}`;
}

function buildUtcForRecipientLocalSlot(
  nowMs: number,
  tz: TimezoneInfo,
  targetHour: number,
  targetMinute: number,
  minDaysAhead = 0,
  skipWeekend = true
): number {
  const currentRecipient = getDatePartsInOffset(nowMs, tz.offsetHours);
  let dayOffset = minDaysAhead;

  const currentTotalMins = currentRecipient.hour * 60 + currentRecipient.minute;
  const targetTotalMins = targetHour * 60 + targetMinute;

  if (dayOffset === 0 && targetTotalMins <= currentTotalMins + 25) {
    dayOffset = 1;
  }

  // Construct UTC timestamp for midnight of recipient's target date + targetHour/targetMinute
  const baseMidnightUtc = Date.UTC(
    currentRecipient.year,
    currentRecipient.month,
    currentRecipient.day + dayOffset,
    targetHour,
    targetMinute,
    0
  );
  let candidateUtc = baseMidnightUtc - tz.offsetHours * 3600 * 1000;

  if (skipWeekend) {
    let checkParts = getDatePartsInOffset(candidateUtc, tz.offsetHours);
    while (checkParts.dayOfWeek === 0 || checkParts.dayOfWeek === 6) {
      candidateUtc += 24 * 3600 * 1000;
      checkParts = getDatePartsInOffset(candidateUtc, tz.offsetHours);
    }
  }

  return candidateUtc;
}

function deriveObservedReplyPattern(
  recipientEmail: string,
  threads: EmailThread[],
  tz: TimezoneInfo
): { profile: HistoricalReplyProfile; hasHistoricalData: boolean } {
  const lower = recipientEmail.toLowerCase();
  const known = KNOWN_REPLY_PROFILES[lower];

  const observedHours: number[] = [];
  for (const thread of threads) {
    for (const msg of thread.messages) {
      if (msg.from.email.toLowerCase() === lower) {
        const parsed = Date.parse(msg.sentAt);
        if (!Number.isNaN(parsed)) {
          const localParts = getDatePartsInOffset(parsed, tz.offsetHours);
          observedHours.push(localParts.hour);
        }
      }
    }
  }

  if (known) {
    const sampleSize = known.sampleSize + observedHours.length;
    return {
      profile: {
        ...known,
        sampleSize,
      },
      hasHistoricalData: true,
    };
  }

  if (observedHours.length > 0) {
    const avgHour = Math.round(
      observedHours.reduce((sum, h) => sum + h, 0) / observedHours.length
    );
    const clampedStart = Math.max(8, Math.min(16, avgHour));
    const clampedEnd = Math.min(18, clampedStart + 2);
    return {
      profile: {
        peakStartHour: clampedStart,
        peakEndHour: clampedEnd,
        secondaryHour: clampedStart < 12 ? 14 : 9,
        medianReplyMinutes: 28,
        sampleSize: observedHours.length,
      },
      hasHistoricalData: true,
    };
  }

  return {
    profile: {
      peakStartHour: 9,
      peakEndHour: 11,
      secondaryHour: 14,
      medianReplyMinutes: 45,
      sampleSize: 0,
    },
    hasHistoricalData: false,
  };
}

export function extractPrimaryRecipients(toField: string): string[] {
  return toField
    .split(/[;,]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.includes('@') && entry.length >= 5);
}

export function computeSmartSendSuggestions(
  toField: string,
  contacts: Contact[],
  threads: EmailThread[],
  now: Date = new Date()
): SmartSendAnalysis | null {
  const recipients = extractPrimaryRecipients(toField);
  if (recipients.length === 0) return null;

  const primaryEmail = recipients[0];
  const lowerPrimary = primaryEmail.toLowerCase();

  const matchedContact = contacts.find(
    (c) =>
      c.email.toLowerCase() === lowerPrimary ||
      c.aliases?.some((alias) => alias.toLowerCase() === lowerPrimary)
  );

  const tz = inferTimezoneFromEmail(primaryEmail, matchedContact);
  const { profile, hasHistoricalData } = deriveObservedReplyPattern(primaryEmail, threads, tz);

  const nowMs = now.getTime();
  const recipientNow = getDatePartsInOffset(nowMs, tz.offsetHours);
  const isWeekday = recipientNow.dayOfWeek >= 1 && recipientNow.dayOfWeek <= 5;
  const isCurrentlyInWorkingHours =
    isWeekday && recipientNow.hour >= 8 && recipientNow.hour < 18;

  const recipientName =
    matchedContact?.name ??
    primaryEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const peakWindowLabel = `${formatHour12(profile.peakStartHour)} – ${formatHour12(profile.peakEndHour)} ${tz.abbr}`;

  // Slot 1: Optimal next peak reply window start (e.g., 9:00 AM recipient local on next business day)
  const slot1Utc = buildUtcForRecipientLocalSlot(
    nowMs,
    tz,
    profile.peakStartHour,
    0,
    0,
    true
  );

  // Slot 2: Secondary active window (same business day afternoon or next morning)
  const slot2SameDayUtc = buildUtcForRecipientLocalSlot(
    nowMs,
    tz,
    profile.secondaryHour,
    30,
    0,
    true
  );
  const slot2Utc =
    Math.abs(slot2SameDayUtc - slot1Utc) < 2 * 3600 * 1000
      ? buildUtcForRecipientLocalSlot(nowMs, tz, profile.peakStartHour + 1, 30, 1, true)
      : slot2SameDayUtc;

  // Slot 3: Following business day peak window
  const slot1DateParts = getDatePartsInOffset(slot1Utc, tz.offsetHours);
  const slot3Base =
    Date.UTC(
      slot1DateParts.year,
      slot1DateParts.month,
      slot1DateParts.day + 1,
      profile.peakStartHour,
      30,
      0
    ) -
    tz.offsetHours * 3600 * 1000;
  let slot3Utc = slot3Base;
  let slot3Parts = getDatePartsInOffset(slot3Utc, tz.offsetHours);
  while (slot3Parts.dayOfWeek === 0 || slot3Parts.dayOfWeek === 6) {
    slot3Utc += 24 * 3600 * 1000;
    slot3Parts = getDatePartsInOffset(slot3Utc, tz.offsetHours);
  }

  const shortFirstName = recipientName.split(' ')[0];

  const suggestions: SmartSendSuggestion[] = [
    {
      id: 'smart-peak',
      label: 'Best Match · Peak Reply Window',
      recommended: true,
      scheduledFor: formatInTimezone(slot1Utc, SENDER_TIMEZONE),
      senderLocalLabel: formatInTimezone(slot1Utc, SENDER_TIMEZONE),
      recipientLocalLabel: formatInTimezone(slot1Utc, tz),
      rationale: hasHistoricalData
        ? `Aligns with ${shortFirstName}'s peak reply window (${peakWindowLabel}, median ${profile.medianReplyMinutes}m reply)`
        : `Targets morning inbox triage in ${tz.city} (${tz.abbr})`,
      windowSummary: hasHistoricalData
        ? `Median reply ${profile.medianReplyMinutes}m · ${profile.sampleSize} past exchanges`
        : `Timezone estimate · ${tz.abbr}`,
    },
    {
      id: 'smart-secondary',
      label: 'Secondary Active Window',
      recommended: false,
      scheduledFor: formatInTimezone(slot2Utc, SENDER_TIMEZONE),
      senderLocalLabel: formatInTimezone(slot2Utc, SENDER_TIMEZONE),
      recipientLocalLabel: formatInTimezone(slot2Utc, tz),
      rationale: `Hits ${shortFirstName}'s mid-day check-in window in ${tz.city} (${tz.abbr}) without early-morning clutter`,
      windowSummary: `Mid-day engagement slot · ${tz.abbr}`,
    },
    {
      id: 'smart-next-day',
      label: 'Next Business Day Morning',
      recommended: false,
      scheduledFor: formatInTimezone(slot3Utc, SENDER_TIMEZONE),
      senderLocalLabel: formatInTimezone(slot3Utc, SENDER_TIMEZONE),
      recipientLocalLabel: formatInTimezone(slot3Utc, tz),
      rationale: `Top-of-inbox placement during the next business morning in ${tz.city}`,
      windowSummary: `Business-day start · ${tz.abbr}`,
    },
  ];

  return {
    recipientName,
    recipientEmail: primaryEmail,
    recipientCount: recipients.length,
    timezoneIana: tz.iana,
    timezoneAbbr: tz.abbr,
    timezoneCity: tz.city,
    utcOffsetHours: tz.offsetHours,
    recipientCurrentLocalTime: `${recipientNow.dayLabel} ${formatHour12(
      recipientNow.hour,
      recipientNow.minute
    )} ${tz.abbr}`,
    isCurrentlyInWorkingHours,
    peakWindowLabel,
    medianReplyMinutes: profile.medianReplyMinutes,
    historicalSampleSize: profile.sampleSize,
    hasHistoricalData,
    suggestions,
  };
}
