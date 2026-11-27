export type WorkspaceSection =
  | 'mail'
  | 'calendar'
  | 'contacts'
  | 'tasks'
  | 'admin'
  | 'blueprint';

export type SystemFolderId =
  | 'inbox'
  | 'starred'
  | 'scheduled'
  | 'sent'
  | 'drafts'
  | 'archive'
  | 'spam'
  | 'trash';

export type FolderId = SystemFolderId | string;

export interface EmailAttachment {
  id: string;
  filename: string;
  sizeBytes: number;
  mimeType: string;
  sha256: string;
}

export interface AuthVerification {
  spf: 'pass' | 'fail' | 'softfail' | 'none';
  dkim: 'pass' | 'fail' | 'none';
  dkimSelector: string;
  dmarc: 'pass' | 'fail' | 'none';
  dmarcPolicy: 'reject' | 'quarantine' | 'none';
  tlsVersion: string;
  mtaSts: 'enforced' | 'testing' | 'none';
  messageId: string;
  returnPath: string;
  sourceIp: string;
}

export interface EmailParticipant {
  name: string;
  email: string;
  avatar?: string;
  title?: string;
}

export interface EmailMessage {
  id: string;
  from: EmailParticipant;
  to: EmailParticipant[];
  cc?: EmailParticipant[];
  bcc?: EmailParticipant[];
  sentAt: string; // ISO or formatted display timestamp
  displayTime: string;
  bodyParagraphs: string[];
  attachments: EmailAttachment[];
  auth: AuthVerification;
}

export interface EmailThread {
  id: string;
  subject: string;
  folder: FolderId;
  labels: string[];
  isUnread: boolean;
  isStarred: boolean;
  isEncrypted?: boolean;
  scheduledFor?: string;
  snippet: string;
  updatedAt: string;
  messages: EmailMessage[];
}

export interface MailRule {
  id: string;
  name: string;
  conditionField: 'from' | 'subject' | 'to';
  conditionValue: string;
  actionType: 'move' | 'label' | 'star' | 'archive';
  actionTarget: string;
  enabled: boolean;
}

export interface EmailSignature {
  id: string;
  name: string;
  isDefault: boolean;
  content: string;
}

export interface CalendarSource {
  id: string;
  name: string;
  type: 'personal' | 'shared' | 'resource';
  owner: string;
  colorClass: string;
  borderClass: string;
  enabled: boolean;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location: string;
  organizer: EmailParticipant;
  attendees: Array<EmailParticipant & { rsvp: 'accepted' | 'tentative' | 'declined' | 'pending' }>;
  description: string;
  myRsvp: 'accepted' | 'tentative' | 'declined';
  resourceId?: string;
}

export interface ResourceMailbox {
  id: string;
  name: string;
  email: string;
  resourceType: 'Room' | 'Equipment';
  capacity: number;
  location: string;
  bookingPolicy: 'Auto-Accept' | 'Moderated';
  features: string[];
  status: 'Available' | 'Maintenance';
  calendarSourceId: string;
}

export interface SearchIndexDocument {
  threadId: string;
  folder: FolderId;
  labels: string[];
  subject: string;
  subjectLower: string;
  sendersText: string;
  sendersLower: string;
  bodyText: string;
  bodyLower: string;
  attachmentsText: string;
  attachmentsLower: string;
  tokenCount: number;
  indexedAt: string;
}

export interface SearchIndexState {
  documents: Record<string, SearchIndexDocument>;
  totalMessagesIndexed: number;
  totalTokens: number;
  lastIndexedAt: string;
  version: number;
}

export interface SearchMatchResult {
  threadId: string;
  matchedFields: Array<'subject' | 'sender' | 'body' | 'attachment'>;
  bodyExcerpt?: string;
}

export interface Contact {
  id: string;
  name: string;
  email: string;
  title: string;
  department: string;
  organization: string;
  phone: string;
  location: string;
  directory: 'gal' | 'personal' | 'distribution';
  avatar?: string;
  membersCount?: number;
  aliases?: string[];
}

export interface TaskItem {
  id: string;
  title: string;
  notes: string;
  dueDate: string;
  priority: 'high' | 'normal' | 'low';
  completed: boolean;
  linkedThreadId?: string;
  linkedSubject?: string;
  assignee: string;
}

export interface DnsRecord {
  id: string;
  type: 'MX' | 'TXT' | 'CNAME';
  purpose: 'MX' | 'SPF' | 'DKIM' | 'DMARC' | 'MTA-STS' | 'TLS-RPT';
  host: string;
  value: string;
  priority?: number;
  status: 'verified' | 'pending' | 'warning';
}

export interface CustomDomain {
  id: string;
  domain: string;
  isPrimary: boolean;
  status: 'verified' | 'pending' | 'degraded';
  mailboxesCount: number;
  dkimRotationDays: number;
  addedAt: string;
  records: DnsRecord[];
}

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  role: 'Super Admin' | 'Tenant Admin' | 'Security Auditor' | 'Member';
  department: string;
  mfaMethod: 'Passkey / FIDO2' | 'TOTP App' | 'Enrolling';
  quotaUsedGb: number;
  quotaLimitGb: number;
  status: 'Active' | 'Suspended' | 'Legal Hold';
  lastLogin: string;
  aliases: string[];
  avatar?: string;
}

export interface MessageTraceEntry {
  id: string;
  messageId: string;
  timestamp: string;
  sender: string;
  recipient: string;
  subject: string;
  direction: 'Inbound' | 'Outbound' | 'Internal';
  status: 'Delivered' | 'Quarantined' | 'Deferred' | 'Rejected';
  tls: string;
  latencyMs: number;
  spf: 'pass' | 'fail' | 'softfail';
  dkim: 'pass' | 'fail';
  dmarc: 'pass' | 'fail';
  reason?: string;
  released?: boolean;
}

export interface SecurityPolicy {
  id: string;
  title: string;
  category: 'Identity' | 'Transport' | 'Threat Protection' | 'Compliance';
  description: string;
  scope: string;
  enabled: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  ipAddress: string;
  outcome: 'Success' | 'Denied';
}

export interface MailVolumePoint {
  day: string;
  inbound: number;
  outbound: number;
  blocked: number;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  plan: 'Enterprise Sovereign' | 'Enterprise Business' | 'Growth';
  region: string;
  seatsAllocated: number;
  seatsUsed: number;
  storageUsedTb: number;
  storageQuotaTb: number;
  deliverabilityRate: number;
  monthlySpendUsd: number;
  domains: CustomDomain[];
  users: ManagedUser[];
  resources: ResourceMailbox[];
  traces: MessageTraceEntry[];
  policies: SecurityPolicy[];
  auditLogs: AuditLogEntry[];
  mailVolume: MailVolumePoint[];
}

export interface ComposeDraft {
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  signatureId: string;
  attachments: EmailAttachment[];
  scheduledFor?: string;
  replyToThreadId?: string;
}
