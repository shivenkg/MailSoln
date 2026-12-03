export type ThemeMode = 'light' | 'dark' | 'system';

export type ReadingPanePosition = 'right' | 'bottom' | 'off';

export type AccentColorId =
  | 'blue'
  | 'indigo'
  | 'violet'
  | 'fuchsia'
  | 'rose'
  | 'crimson'
  | 'orange'
  | 'amber'
  | 'lime'
  | 'emerald'
  | 'teal'
  | 'cyan'
  | 'sky'
  | 'slate'
  | 'midnight'
  | 'nord'
  | 'sandstone'
  | 'forest';

export type MailDensity = 'comfortable' | 'cozy' | 'compact';

export type MailTextSize = 'small' | 'medium' | 'large';

export type ComposeFormat = 'html' | 'plain';

export type ComposeFontFamily = 'sans' | 'serif' | 'mono' | 'system';

export type ComposeFontSize = '13px' | '14px' | '16px';

export type AfterDeleteAction = 'next' | 'previous' | 'list';

export type ReadReceiptResponsePolicy = 'ask' | 'always' | 'never';

export type AutoMarkReadMode = 'immediate' | 'after_2s' | 'manual';

export interface AutoReplySettings {
  enabled: boolean;
  scheduled: boolean;
  startDate: string;
  endDate: string;
  blockCalendar: boolean;
  declineNewInvites: boolean;
  internalMessage: string;
  sendExternal: boolean;
  externalScope: 'contacts' | 'everyone';
  externalMessage: string;
}

export interface JunkMailSettings {
  safeSenders: string[];
  blockedSenders: string[];
  trustContacts: boolean;
  strictExternalBlocking: boolean;
  warnUnauthenticatedSenders: boolean;
}

export interface ForwardingSettings {
  enabled: boolean;
  forwardTo: string;
  keepCopy: boolean;
}

export interface SyncAccessSettings {
  imapEnabled: boolean;
  popEnabled: boolean;
  popDeleteAfterDownload: boolean;
}

export interface MailNotificationSettings {
  desktopAlerts: boolean;
  playSound: boolean;
  focusedOnly: boolean;
  showUnreadBadge: boolean;
}

export interface QuickActionsSettings {
  archive: boolean;
  delete: boolean;
  markRead: boolean;
  flag: boolean;
  pin: boolean;
}

export interface UserMailSettings {
  // Layout & Appearance
  readingPanePosition: ReadingPanePosition;
  accentColor: AccentColorId;
  lightAccentColor?: AccentColorId;
  darkAccentColor?: AccentColorId;
  density: MailDensity;
  textSize: MailTextSize;
  focusedInboxEnabled: boolean;
  conversationView: boolean;
  showSenderImages: boolean;
  showSnippets: boolean;
  showQuickViewHover: boolean;
  newestMessagesFirst: boolean;
  afterDeleteAction: AfterDeleteAction;
  // Compose & Reply
  composeFormat: ComposeFormat;
  composeFontFamily: ComposeFontFamily;
  composeFontSize: ComposeFontSize;
  defaultReplyMode: 'reply' | 'replyAll';
  alwaysShowBcc: boolean;
  alwaysRequestReadReceipt: boolean;
  autoIncludeSignature: boolean;
  includeSignatureOnReplies: boolean;
  undoSendSeconds: 0 | 5 | 10 | 20;
  showLinkPreviews: boolean;
  showSmartSuggestions: boolean;
  // Message Handling
  autoMarkReadMode: AutoMarkReadMode;
  readReceiptResponsePolicy: ReadReceiptResponsePolicy;
  blockExternalImages: boolean;
  emptyTrashOnSignOut: boolean;
  includeBookmarkInPrintExport: boolean;
  quickActions: QuickActionsSettings;
  // Automatic Replies (Out of Office)
  autoReply: AutoReplySettings;
  // Junk Email
  junk: JunkMailSettings;
  // Forwarding & IMAP/POP
  forwarding: ForwardingSettings;
  syncAccess: SyncAccessSettings;
  // Notifications
  notifications: MailNotificationSettings;
}

export type WorkspaceSection =
  | 'mail'
  | 'calendar'
  | 'contacts'
  | 'tasks'
  | 'native_apps'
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

export type ReadReceiptStatus = 'pending' | 'delivered' | 'read' | 'declined';

export interface RecipientReadReceipt {
  recipientEmail: string;
  recipientName: string;
  status: ReadReceiptStatus;
  deliveredAt?: string;
  readAt?: string;
  displayReadTime?: string;
  clientAgent?: string;
  method?: 'RFC 3798 MDN' | 'IMAP SEEN Sync' | 'Tracking Pixel';
}

export interface MessageReadReceipt {
  messageId: string;
  trackingId: string;
  requested: boolean;
  requestedAt: string;
  lastSyncedAt: string;
  recipients: RecipientReadReceipt[];
}

export interface MessageRecallRecord {
  recalledAt: string;
  displayRecalledTime: string;
  auditLogId: string;
  retractedFrom: string[];
  finalizedInLogs: true;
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
  readReceiptRequested?: boolean;
  readReceipt?: MessageReadReceipt;
  recallRecord?: MessageRecallRecord;
  documentClassification?: DocumentClassificationLevel;
}

export interface EmailThread {
  id: string;
  subject: string;
  folder: FolderId;
  labels: string[];
  isUnread: boolean;
  isStarred: boolean;
  isPinned?: boolean;
  isFlagged?: boolean;
  importance?: 'high' | 'normal';
  isEncrypted?: boolean;
  isMuted?: boolean;
  mutedAt?: string;
  scheduledFor?: string;
  archivedByRuleName?: string;
  archivedAt?: string;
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

export type AutoArchiveSourceFolder = 'inbox' | 'sent' | 'all_active';

export interface AutoArchiveRule {
  id: string;
  name: string;
  enabled: boolean;
  sourceFolder: AutoArchiveSourceFolder;
  olderThanDays: number;
  excludeStarred: boolean;
  excludeFlagged: boolean;
  onlyRead: boolean;
  senderContains?: string;
  subjectContains?: string;
  labelFilter?: string;
  archivedCount: number;
  lastRunAt: string;
  createdAt: string;
}

export interface MailSyncState {
  enabled: boolean;
  intervalSeconds: number;
  lastSyncAt: string;
  syncCount: number;
  lastRunArchivedCount: number;
  totalAutoArchived: number;
}

export type DeviceProtocol =
  | 'ActiveSync (EAS 16.1)'
  | 'IMAP / CalDAV / CardDAV'
  | 'IMAP / SMTP';

export type DevicePlatform = 'iOS' | 'iPadOS' | 'Android' | 'macOS';

export type DeviceAccessStatus = 'Active' | 'Wipe Pending' | 'Wiped' | 'Revoked';

export type DeviceWipeScope = 'account_only' | 'full_device';

export interface MobileDevice {
  id: string;
  name: string;
  model: string;
  platform: DevicePlatform;
  osVersion: string;
  clientApp: string;
  protocol: DeviceProtocol;
  deviceId: string;
  syncScopes: Array<'Mail' | 'Calendar' | 'Contacts' | 'Tasks'>;
  status: DeviceAccessStatus;
  supportsFullDeviceWipe: boolean;
  encrypted: boolean;
  lastSyncAt: string;
  firstPairedAt: string;
  lastIp: string;
  lastLocation: string;
  wipeScope?: DeviceWipeScope;
  wipeRequestedAt?: string;
  wipeCompletedAt?: string;
  revokedAt?: string;
}

export type MailboxExportFormat = 'json' | 'mbox';

export type MailboxExportScope = 'all' | 'exclude_spam_trash';

export type MailboxExportStatus = 'queued' | 'processing' | 'ready' | 'failed';

export interface MailboxExportJob {
  id: string;
  format: MailboxExportFormat;
  scope: MailboxExportScope;
  includeAttachmentsMeta: boolean;
  status: MailboxExportStatus;
  progressPct: number;
  stageLabel: string;
  threadsCount: number;
  messagesCount: number;
  sizeBytes: number;
  filename: string;
  sha256Preview?: string;
  createdAt: string;
  completedAt?: string;
  payload?: string;
}

export type SmartFolderField =
  | 'senderDomain'
  | 'hasAttachment'
  | 'bodyPattern'
  | 'from'
  | 'to'
  | 'subject'
  | 'body'
  | 'label'
  | 'isUnread'
  | 'authStatus';

export type SmartFolderOperator =
  | 'contains'
  | 'notContains'
  | 'equals'
  | 'matchesAny'
  | 'matchesAll'
  | 'matchesRegex';

export interface SmartFolderCondition {
  id: string;
  field: SmartFolderField;
  operator: SmartFolderOperator;
  value: string;
}

export interface SmartFolderAutoClassifyConfig {
  enabled: boolean;
  applyLabel?: string;
  markHighImportance?: boolean;
  flagMatched?: boolean;
  pinMatched?: boolean;
  lastRunAt?: string;
  classifiedCount?: number;
}

export interface SmartFolder {
  id: string;
  name: string;
  matchMode: 'all' | 'any';
  conditions: SmartFolderCondition[];
  includeSpamAndTrash?: boolean;
  autoClassify?: SmartFolderAutoClassifyConfig;
}

export interface EmailSignature {
  id: string;
  name: string;
  isDefault: boolean;
  content: string;
  htmlContent: string;
  updatedAt: string;
}

export type EmailTemplateCategory =
  | 'Operations'
  | 'Security'
  | 'Executive'
  | 'Vendor & Legal'
  | 'General';

export interface EmailTemplate {
  id: string;
  name: string;
  category: EmailTemplateCategory;
  subject: string;
  body: string;
  defaultTo?: string;
  defaultCc?: string;
  updatedAt: string;
  usageCount: number;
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
  isFuzzy?: boolean;
  matchedTerm?: string;
  score?: number;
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

export interface SubTaskItem {
  id: string;
  title: string;
  completed: boolean;
  startDate?: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  assignee?: string;
}

export interface TaskReminder {
  remindAt: string; // ISO 8601 timestamp
  status: 'scheduled' | 'triggered' | 'dismissed';
  triggeredAt?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  notes: string;
  startDate?: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  priority: 'high' | 'normal' | 'low';
  completed: boolean;
  linkedThreadId?: string;
  linkedSubject?: string;
  assignee: string;
  categories?: string[];
  subTasks?: SubTaskItem[];
  reminder?: TaskReminder;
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

export type DomainFeatureKey =
  | 'webmail_core_compose'
  | 'ai_thread_summarize'
  | 'ai_quick_category'
  | 'smart_folders_auto_classify'
  | 'scheduled_send_undo'
  | 'read_receipts_mdn'
  | 'html_signatures_autoreply'
  | 'offline_pwa_cache'
  | 'calendar_scheduling'
  | 'resource_booking'
  | 'contacts_directory_gal'
  | 'tasks_subtasks_reminders'
  | 'dlp_classification'
  | 'quarantine_spam_protection'
  | 'email_auth_spf_dkim_dmarc'
  | 'sso_oidc_auth'
  | 'rbac_domain_isolation'
  | 'compliance_journaling'
  | 'retention_auto_purge'
  | 'mailbox_export_pdf'
  | 'message_trace_audit'
  | 'mailbox_quota_analytics'
  | 'custom_color_themes'
  | 'mobile_mdm_activesync'
  | 'custom_smtp_relay'
  | 'architecture_blueprint_pdf';

export type SaasLicensePlan = 'Enterprise Sovereign' | 'Enterprise Business' | 'Growth';

export type SaasLicenseStatus = 'Active' | 'Trial' | 'Grace Period' | 'Suspended';

export type SaasBillingCycle = 'Annual' | 'Monthly';

export interface SaasLicenseConfig {
  licenseKey: string;
  plan: SaasLicensePlan;
  status: SaasLicenseStatus;
  billingCycle: SaasBillingCycle;
  seatsLicensed: number;
  maxDomains: number;
  storagePoolTb: number;
  pricePerSeatUsd: number;
  renewalDate: string;
  enforceSeatCap: boolean;
  showProductLandingPage?: boolean;
  primaryTenantAdminEmail?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface LandingPageCompanyConfig {
  companyName: string;
  productName: string;
  logoUrl: string;
  tagline: string;
  description: string;
  headquartersAddress: string;
  regionalOffices: string;
  salesEmail: string;
  supportEmail: string;
  phone: string;
  websiteUrl: string;
  registrationText: string;
  copyrightText: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DomainWhiteLabelConfig {
  enabled: boolean;
  brandName: string;
  companyName: string;
  logoUrl: string;
  tagline: string;
  supportEmail?: string;
  customerSuggestionNote?: string;
  updatedAt?: string;
  updatedBy?: string;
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
  enabledFeatures?: DomainFeatureKey[];
  assignedTenantAdminEmail?: string;
  whiteLabel?: DomainWhiteLabelConfig;
}

export type MailboxProtocolOption = 'Webmail' | 'IMAP' | 'ActiveSync' | 'SMTP Auth' | 'POP3';

export type MailboxStorageTier = 'Standard SSD' | 'Sovereign Encrypted' | 'Archive Cold';

export type MailboxUserRole = 'Super Admin' | 'Tenant Admin' | 'Security Auditor' | 'Member';

export type DnsAccessLevel = 'none' | 'read' | 'verify' | 'manage';

export type RbacModulePermission =
  | 'manage_domains_dns'
  | 'provision_mailboxes'
  | 'manage_dlp'
  | 'manage_rbac'
  | 'view_message_trace'
  | 'manage_quarantine'
  | 'manage_retention'
  | 'manage_auth_providers';

export interface UserRbacPolicy {
  allowedDomains: string[];
  allowAllTenantDomains?: boolean;
  dnsAccessLevel: DnsAccessLevel;
  permissions: RbacModulePermission[];
  strictDomainIsolation: boolean;
  updatedBy?: string;
  updatedByRole?: 'Super Admin' | 'Tenant Admin';
  updatedAt?: string;
}

export type DocumentClassificationLevel =
  | 'Public'
  | 'Internal'
  | 'Confidential'
  | 'Restricted';

export type DlpEnforcementMode =
  | 'Allow with Label'
  | 'Warn External'
  | 'Block External';

export interface MailboxDlpPolicy {
  maxAttachmentSizeMb: number;
  defaultClassification: DocumentClassificationLevel;
  allowedClassifications: DocumentClassificationLevel[];
  requireClassificationLabel: boolean;
  externalShareAction: DlpEnforcementMode;
  blockSensitiveKeywords: boolean;
  configuredByRole?: 'Super Admin' | 'Tenant Admin';
  updatedAt?: string;
}

export type UserGender = 'Female' | 'Male' | 'Non-Binary' | 'Prefer not to say';

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  gender?: UserGender;
  title?: string;
  role: MailboxUserRole;
  department: string;
  location?: string;
  mfaMethod: 'Passkey / FIDO2' | 'TOTP App' | 'Enrolling';
  quotaUsedGb: number;
  quotaLimitGb: number;
  status: 'Active' | 'Suspended' | 'Legal Hold';
  lastLogin: string;
  aliases: string[];
  avatar?: string;
  storageTier?: MailboxStorageTier;
  retentionLabel?: string;
  protocols?: MailboxProtocolOption[];
  dlpPolicy?: MailboxDlpPolicy;
  rbacPolicy?: UserRbacPolicy;
  welcomeInviteSent?: boolean;
  forcePasswordReset?: boolean;
  recoveryEmail?: string;
  managerEmail?: string;
}

export type TraceHopStatus = 'passed' | 'warning' | 'blocked' | 'skipped';

export interface MessageTraceHop {
  id: string;
  stage: string;
  component: string;
  offsetMs: number;
  durationMs: number;
  status: TraceHopStatus;
  summary: string;
  details: Array<{ label: string; value: string }>;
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
  spamScore?: number;
  sourceIp?: string;
  smtpResponse?: string;
}

export interface SecurityPolicy {
  id: string;
  title: string;
  category: 'Identity' | 'Transport' | 'Threat Protection' | 'Compliance';
  description: string;
  scope: string;
  enabled: boolean;
}

export type RetentionTargetFolder =
  | 'All Mailboxes'
  | 'Inbox'
  | 'Sent'
  | 'Archive'
  | 'Spam'
  | 'Trash'
  | 'Custom Folders';

export type RetentionAction =
  | 'Permanent Purge'
  | 'Soft Delete (Trash)'
  | 'Archive to Cold S3';

export type RetentionScope =
  | 'All Mailboxes'
  | 'Department / OU'
  | 'Specific Mailboxes';

export interface RetentionPolicy {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  targetFolder: RetentionTargetFolder;
  retentionDays: number;
  action: RetentionAction;
  scope: RetentionScope;
  scopeTarget: string;
  respectLegalHold: boolean;
  enabled: boolean;
  lastRunAt: string;
  messagesEvaluated: number;
  messagesPurgedCount: number;
  createdAt: string;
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

export interface JournalCopyEntry {
  id: string;
  timestamp: string;
  originalMessageId: string;
  direction: 'Inbound' | 'Outbound' | 'Internal';
  sender: string;
  recipient: string;
  subject: string;
  journaledTo: string;
  sha256: string;
}

export interface JournalingConfig {
  enabled: boolean;
  destinationEmail: string;
  scope: 'all' | 'inbound' | 'outbound' | 'external_only';
  includeAttachments: boolean;
  envelopeFormat: 'RFC 5322 + X-Envelope-BCC' | 'S/MIME Encrypted Envelope';
  wormRetentionYears: number;
  totalJournaledCount: number;
  recentCopies: JournalCopyEntry[];
}

export type AuthProviderVendor =
  | 'Microsoft Entra ID'
  | 'Okta'
  | 'Google Workspace'
  | 'Keycloak'
  | 'Auth0'
  | 'Custom OIDC'
  | 'Custom OAuth2';

export type AuthProviderProtocol = 'OIDC' | 'OAuth2';

export type AuthProviderStatus = 'Verified' | 'Pending Test' | 'Misconfigured';

export interface AuthProvider {
  id: string;
  tenantId: string;
  name: string;
  vendor: AuthProviderVendor;
  protocol: AuthProviderProtocol;
  enabled: boolean;
  isDefaultSso: boolean;
  enforceSsoOnly: boolean;
  issuerUrl: string;
  authorizationUrl: string;
  tokenUrl: string;
  jwksUri?: string;
  userInfoUrl?: string;
  clientId: string;
  clientSecretMasked: string;
  secretVaultRef?: string;
  scopes: string[];
  pkceRequired: boolean;
  jitProvisioning: boolean;
  allowedDomains: string[];
  emailClaim: string;
  groupsClaim: string;
  status: AuthProviderStatus;
  lastTestedAt: string;
  activeSsoUsers: number;
  createdAt: string;
}

export interface QuickCategorySuggestion {
  folder: string;
  isExisting: boolean;
  reason: string;
}

export type AiEngineProvider =
  | 'gemini'
  | 'claude'
  | 'chatgpt'
  | 'llama'
  | 'custom_openai';

export type AiEngineSecretSlot =
  | 'GEMINI_API_KEY'
  | 'ANTHROPIC_API_KEY'
  | 'OPENAI_API_KEY'
  | 'LLAMA_API_KEY'
  | 'CUSTOM_LLM_API_KEY'
  | 'NONE_LOCAL';

export interface AiEngineConfig {
  id: string;
  name: string;
  provider: AiEngineProvider;
  modelId: string;
  endpointUrl: string;
  secretSlot: AiEngineSecretSlot;
  secretConfigured?: boolean;
  enabled: boolean;
  isBuiltIn?: boolean;
  description: string;
  timeoutMs: number;
  lastTestedAt?: string;
  lastTestStatus?: 'ready' | 'untested' | 'error';
  lastTestMessage?: string;
  updatedAt?: string;
}

export interface AiEngineGatewayState {
  activeSummarizeEngineId: string;
  activeQuickCategoryEngineId: string;
  autoFailoverToGemini: boolean;
  engines: AiEngineConfig[];
  secretSlotsStatus: Record<AiEngineSecretSlot, boolean>;
}

export interface AiEngineTestResult {
  ok: boolean;
  engineId: string;
  engineName: string;
  provider: AiEngineProvider;
  modelId: string;
  endpointUrl: string;
  latencyMs: number;
  sampleOutput?: string;
  message: string;
  testedAt: string;
}

export interface QuickCategoryResult {
  model: string;
  engineId?: string;
  engineName?: string;
  provider?: AiEngineProvider;
  primaryFolder: string;
  rationale: string;
  suggestions: QuickCategorySuggestion[];
}

export interface ThreadSummaryResult {
  model: string;
  engineId?: string;
  engineName?: string;
  provider?: AiEngineProvider;
  summary: string;
  keyTakeaway?: string;
  messageCount: number;
  paragraphCount: number;
  generatedAt: string;
}

export interface TenantThemeConfig {
  defaultMode: ThemeMode;
  lightTheme: AccentColorId;
  darkTheme: AccentColorId;
  allowUserOverride: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export type QuotaThresholdLevel = 80 | 90 | 95;

export interface QuotaAlertRule {
  thresholdPct: QuotaThresholdLevel;
  severity: 'Warning' | 'High Usage' | 'Critical';
  enabled: boolean;
  subjectTemplate: string;
  bodyTemplate: string;
  ccTenantAdmins: boolean;
  includeCleanupGuide: boolean;
}

export interface QuotaAlertEvent {
  id: string;
  timestamp: string;
  recipientName: string;
  recipientEmail: string;
  thresholdPct: QuotaThresholdLevel;
  usagePct: number;
  usedGb: number;
  limitGb: number;
  ccAdmins: boolean;
  deliveryStatus: 'Sent' | 'Test Sent';
}

export interface QuotaAlertingConfig {
  enabled: boolean;
  senderAddress: string;
  adminCcAddress: string;
  cooldownHours: number;
  rules: QuotaAlertRule[];
  recentAlerts: QuotaAlertEvent[];
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  plan: SaasLicensePlan;
  region: string;
  seatsAllocated: number;
  seatsUsed: number;
  storageUsedTb: number;
  storageQuotaTb: number;
  deliverabilityRate: number;
  monthlySpendUsd: number;
  saasLicense?: SaasLicenseConfig;
  themeConfig?: TenantThemeConfig;
  domains: CustomDomain[];
  users: ManagedUser[];
  resources: ResourceMailbox[];
  journaling: JournalingConfig;
  retentionPolicies: RetentionPolicy[];
  authProviders: AuthProvider[];
  quotaAlerting: QuotaAlertingConfig;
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
  requestReadReceipt?: boolean;
  documentClassification?: DocumentClassificationLevel;
}

export interface AuthenticatedMailboxUser {
  name: string;
  email: string;
  gender?: UserGender;
  title: string;
  department: string;
  tenantId: string;
  tenantName: string;
  role: MailboxUserRole;
  avatar?: string;
  quotaUsedGb: number;
  quotaLimitGb: number;
  authMethod: 'Password' | 'Workspace Setup' | 'Registered Account' | 'Super Admin Switchover';
  sessionStartedAt: string;
  impersonatedBy?: string;
}

export interface DirectoryAccountPreview {
  name: string;
  email: string;
  gender?: UserGender;
  title: string;
  department: string;
  tenantName: string;
  role: MailboxUserRole;
  avatar?: string;
}

export interface AuthStatusResponse {
  requiresInitialSetup: boolean;
  envPasscodeConfigured: boolean;
  defaultPasswordConfigured?: boolean;
  directoryAccounts: DirectoryAccountPreview[];
}

export interface SimulatedRecoveryEmail {
  messageId: string;
  from: string;
  to: string;
  accountEmail: string;
  recipientName: string;
  subject: string;
  sentAt: string;
  expiresAt: string;
  tlsCipher: string;
  dkimStatus: string;
  resetToken: string;
}

export interface ForgotPasswordResponse {
  ok: boolean;
  message: string;
  maskedRecoveryEmail?: string;
  expiresInMinutes: number;
  simulatedEmail?: SimulatedRecoveryEmail;
}


