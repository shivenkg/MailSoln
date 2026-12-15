import { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bold,
  Check,
  Copy,
  Download,
  FileCode2,
  Italic,
  Link2,
  LogOut,
  Maximize2,
  Minus,
  Monitor,
  Moon,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Underline,
  User,
  X,
} from 'lucide-react';
import {
  AuthenticatedMailboxUser,
  AutoArchiveRule,
  AutoArchiveSourceFolder,
  DeviceWipeScope,
  EmailSignature,
  EmailThread,
  MailboxExportFormat,
  MailboxExportJob,
  MailboxExportScope,
  MailSyncState,
  MobileDevice,
  ThemeMode,
  UserMailSettings,
} from '../types';
import { CURRENT_USER } from '../data/seedData';
import { Avatar } from './Avatar';
import { MobileDevicesPanel } from './MobileDevicesPanel';
import { MailboxExportPanel } from './MailboxExportPanel';
import { MailSettingsPanel } from './MailSettingsPanel';
import { useAdaptiveWindowSize } from '../hooks/useAdaptiveWindowSize';
import { SafeHtmlSignature, htmlToPlainText } from '../utils/safeHtmlSignature';
import {
  countMatchingThreadsForRule,
  describeAutoArchiveRule,
} from '../utils/autoArchiveEngine';

interface ProfileSettingsModalProps {
  currentUser?: AuthenticatedMailboxUser;
  onLogout?: () => void;
  initialTab: 'profile' | 'mail' | 'signatures' | 'autoArchive' | 'devices' | 'export';
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  mailSettings: UserMailSettings;
  onUpdateMailSettings: (patch: Partial<UserMailSettings>) => void;
  onResetMailSettings: () => void;
  signatures: EmailSignature[];
  threads: EmailThread[];
  labels: string[];
  autoArchiveRules: AutoArchiveRule[];
  syncState: MailSyncState;
  mobileDevices: MobileDevice[];
  exportJobs: MailboxExportJob[];
  onAddSignature: (sig: Omit<EmailSignature, 'id' | 'updatedAt'>) => void;
  onUpdateSignature: (sig: EmailSignature) => void;
  onSetDefaultSignature: (id: string) => void;
  onDeleteSignature: (id: string) => void;
  onAddAutoArchiveRule: (
    rule: Omit<AutoArchiveRule, 'id' | 'archivedCount' | 'lastRunAt' | 'createdAt'>
  ) => void;
  onUpdateAutoArchiveRule: (rule: AutoArchiveRule) => void;
  onToggleAutoArchiveRule: (ruleId: string) => void;
  onDeleteAutoArchiveRule: (ruleId: string) => void;
  onUpdateSyncConfig: (patch: Partial<Pick<MailSyncState, 'enabled' | 'intervalSeconds'>>) => void;
  onRunSyncNow: () => void;
  onRevokeDevice: (deviceId: string) => void;
  onRequestDeviceWipe: (deviceId: string, scope: DeviceWipeScope) => void;
  onCancelDeviceWipe: (deviceId: string) => void;
  onCompleteDeviceWipe: (deviceId: string) => void;
  onRestoreDevice: (deviceId: string) => void;
  onRemoveDevice: (deviceId: string) => void;
  onStartMailboxExport: (options: {
    format: MailboxExportFormat;
    scope: MailboxExportScope;
    includeAttachmentsMeta: boolean;
  }) => void;
  onDeleteExportJob: (jobId: string) => void;
  onClose: () => void;
}

const SIGNATURE_STARTER_PRESETS: Array<{ label: string; html: string }> = [
  {
    label: 'Executive Block',
    html: `<div><strong>${CURRENT_USER.name}</strong><br/><span>${CURRENT_USER.title} · ${CURRENT_USER.tenantName}</span><br/><a href="mailto:${CURRENT_USER.email}">${CURRENT_USER.email}</a> · <a href="https://acme-corp.com">acme-corp.com</a></div>`,
  },
  {
    label: 'Compact',
    html: `<div><strong>— ${CURRENT_USER.name.split(' ')[0]}</strong><br/><em>${CURRENT_USER.department} · ${CURRENT_USER.tenantName}</em></div>`,
  },
  {
    label: 'Legal Footer',
    html: `<div><strong>${CURRENT_USER.name}</strong><br/><span>${CURRENT_USER.title}</span><hr/><small>Confidentiality Notice: This message and any attachments are intended solely for the named recipients and may contain privileged information.</small></div>`,
  },
];

const AGE_PRESET_DAYS = [7, 14, 30, 60, 90];

export function ProfileSettingsModal({
  currentUser,
  onLogout,
  initialTab,
  themeMode,
  onChangeThemeMode,
  mailSettings,
  onUpdateMailSettings,
  onResetMailSettings,
  signatures,
  threads,
  labels,
  autoArchiveRules,
  syncState,
  mobileDevices,
  exportJobs,
  onAddSignature,
  onUpdateSignature,
  onSetDefaultSignature,
  onDeleteSignature,
  onAddAutoArchiveRule,
  onUpdateAutoArchiveRule,
  onToggleAutoArchiveRule,
  onDeleteAutoArchiveRule,
  onUpdateSyncConfig,
  onRunSyncNow,
  onRevokeDevice,
  onRequestDeviceWipe,
  onCancelDeviceWipe,
  onCompleteDeviceWipe,
  onRestoreDevice,
  onRemoveDevice,
  onStartMailboxExport,
  onDeleteExportJob,
  onClose,
}: ProfileSettingsModalProps) {
  const activeRole = currentUser?.role ?? 'Super Admin';
  const isSuperAdmin = activeRole === 'Super Admin';
  const canManageArchiveAndExport =
    activeRole === 'Super Admin' || activeRole === 'Tenant Admin';
  const safeInitialTab =
    !canManageArchiveAndExport && (initialTab === 'autoArchive' || initialTab === 'export')
      ? 'profile'
      : initialTab;
  const [activeTab, setActiveTab] = useState<
    'profile' | 'mail' | 'signatures' | 'autoArchive' | 'devices' | 'export'
  >(safeInitialTab);
  const [isMinimized, setIsMinimized] = useState(false);
  const { viewport, getMinimizedFloatingWidth } = useAdaptiveWindowSize();
  const minimizedWidth = getMinimizedFloatingWidth();
  const restoredMaxHeight = Math.max(480, Math.round(viewport.height * 0.88));
  const [selectedId, setSelectedId] = useState<string | 'new'>(
    signatures[0]?.id ?? 'new'
  );

  const initialSig = signatures[0];
  const [draftName, setDraftName] = useState(initialSig?.name ?? '');
  const [draftHtml, setDraftHtml] = useState(
    initialSig?.htmlContent ?? SIGNATURE_STARTER_PRESETS[0].html
  );
  const [draftIsDefault, setDraftIsDefault] = useState(initialSig?.isDefault ?? false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkLabel, setLinkLabel] = useState('');
  const [linkUrl, setLinkUrl] = useState('https://');
  const [formError, setFormError] = useState('');

  // Auto-Archive Rule Editor State
  const initialRule = autoArchiveRules[0];
  const [selectedRuleId, setSelectedRuleId] = useState<string | 'new'>(
    initialRule?.id ?? 'new'
  );
  const [ruleName, setRuleName] = useState(initialRule?.name ?? '');
  const [ruleSourceFolder, setRuleSourceFolder] = useState<AutoArchiveSourceFolder>(
    initialRule?.sourceFolder ?? 'inbox'
  );
  const [ruleOlderThanDays, setRuleOlderThanDays] = useState<number>(
    initialRule?.olderThanDays ?? 30
  );
  const [ruleExcludeStarred, setRuleExcludeStarred] = useState<boolean>(
    initialRule?.excludeStarred ?? true
  );
  const [ruleExcludeFlagged, setRuleExcludeFlagged] = useState<boolean>(
    initialRule?.excludeFlagged ?? true
  );
  const [ruleOnlyRead, setRuleOnlyRead] = useState<boolean>(
    initialRule?.onlyRead ?? true
  );
  const [ruleSenderContains, setRuleSenderContains] = useState(
    initialRule?.senderContains ?? ''
  );
  const [ruleSubjectContains, setRuleSubjectContains] = useState(
    initialRule?.subjectContains ?? ''
  );
  const [ruleLabelFilter, setRuleLabelFilter] = useState(
    initialRule?.labelFilter ?? ''
  );
  const [ruleEnabled, setRuleEnabled] = useState<boolean>(
    initialRule?.enabled ?? true
  );
  const [ruleError, setRuleError] = useState('');

  const htmlInputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeUser = currentUser ?? {
    ...CURRENT_USER,
    tenantId: 'ten-acme',
    role: 'Super Admin' as const,
    authMethod: 'Password' as const,
    sessionStartedAt: '',
  };

  const quotaPct = Math.min(
    100,
    Math.round((activeUser.quotaUsedGb / activeUser.quotaLimitGb) * 100)
  );

  const selectSignature = (sig: EmailSignature) => {
    setSelectedId(sig.id);
    setDraftName(sig.name);
    setDraftHtml(sig.htmlContent);
    setDraftIsDefault(sig.isDefault);
    setFormError('');
    setShowLinkInput(false);
  };

  const startNewSignature = () => {
    setSelectedId('new');
    setDraftName('');
    setDraftHtml(SIGNATURE_STARTER_PRESETS[0].html);
    setDraftIsDefault(signatures.length === 0);
    setFormError('');
    setShowLinkInput(false);
  };

  const insertHtmlSnippet = (before: string, after = '', fallbackText = 'text') => {
    const el = htmlInputRef.current;
    if (!el) {
      setDraftHtml((prev) => `${prev}${before}${fallbackText}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = draftHtml.slice(start, end);
    const middle = after ? selected || fallbackText : '';
    const updated =
      draftHtml.slice(0, start) + before + middle + after + draftHtml.slice(end);
    setDraftHtml(updated);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + middle.length + after.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleInsertLink = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = linkUrl.trim();
    const cleanedLabel = linkLabel.trim() || cleanedUrl;
    if (!cleanedUrl) return;
    if (!/^(https?:\/\/|mailto:)/i.test(cleanedUrl)) {
      setFormError('Links must start with https://, http://, or mailto:.');
      return;
    }
    setFormError('');
    const safeUrl = cleanedUrl.replace(/"/g, '%22');
    const safeLabel = cleanedLabel.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    insertHtmlSnippet(`<a href="${safeUrl}">${safeLabel}</a>`, '', '');
    setLinkLabel('');
    setLinkUrl('https://');
    setShowLinkInput(false);
  };

  const handleSaveSignature = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = draftName.trim();
    const cleanedHtml = draftHtml.trim();
    if (!cleanedName) {
      setFormError('Provide a name for this email signature.');
      return;
    }
    if (!cleanedHtml) {
      setFormError('Signature HTML content cannot be empty.');
      return;
    }
    setFormError('');
    const plainContent = htmlToPlainText(cleanedHtml);

    if (selectedId === 'new') {
      onAddSignature({
        name: cleanedName,
        htmlContent: cleanedHtml,
        content: plainContent,
        isDefault: draftIsDefault,
      });
      setDraftName('');
      setDraftHtml(SIGNATURE_STARTER_PRESETS[0].html);
      setDraftIsDefault(false);
    } else {
      const existing = signatures.find((s) => s.id === selectedId);
      if (!existing) return;
      onUpdateSignature({
        ...existing,
        name: cleanedName,
        htmlContent: cleanedHtml,
        content: plainContent,
        isDefault: draftIsDefault,
        updatedAt: new Date().toISOString().slice(0, 10),
      });
    }
  };

  const handleDuplicateSelected = () => {
    if (selectedId === 'new') return;
    const existing = signatures.find((s) => s.id === selectedId);
    if (!existing) return;
    onAddSignature({
      name: `${existing.name} (Copy)`,
      htmlContent: existing.htmlContent,
      content: existing.content,
      isDefault: false,
    });
  };

  const handleDeleteSelected = () => {
    if (selectedId === 'new') return;
    const remaining = signatures.filter((s) => s.id !== selectedId);
    onDeleteSignature(selectedId);
    if (remaining.length > 0) {
      selectSignature(remaining[0]);
    } else {
      startNewSignature();
    }
  };

  const activeSigObject =
    selectedId === 'new' ? null : signatures.find((s) => s.id === selectedId) ?? null;

  const activeRuleObject =
    selectedRuleId === 'new'
      ? null
      : autoArchiveRules.find((r) => r.id === selectedRuleId) ?? null;

  const selectRuleForEdit = (rule: AutoArchiveRule) => {
    setSelectedRuleId(rule.id);
    setRuleName(rule.name);
    setRuleSourceFolder(rule.sourceFolder);
    setRuleOlderThanDays(rule.olderThanDays);
    setRuleExcludeStarred(rule.excludeStarred);
    setRuleExcludeFlagged(rule.excludeFlagged);
    setRuleOnlyRead(rule.onlyRead);
    setRuleSenderContains(rule.senderContains ?? '');
    setRuleSubjectContains(rule.subjectContains ?? '');
    setRuleLabelFilter(rule.labelFilter ?? '');
    setRuleEnabled(rule.enabled);
    setRuleError('');
  };

  const startNewRule = () => {
    setSelectedRuleId('new');
    setRuleName('');
    setRuleSourceFolder('inbox');
    setRuleOlderThanDays(30);
    setRuleExcludeStarred(true);
    setRuleExcludeFlagged(true);
    setRuleOnlyRead(true);
    setRuleSenderContains('');
    setRuleSubjectContains('');
    setRuleLabelFilter('');
    setRuleEnabled(true);
    setRuleError('');
  };

  const draftRulePreviewCount = useMemo(() => {
    const previewRule: AutoArchiveRule = {
      id: 'preview',
      name: ruleName.trim() || 'Draft Rule',
      enabled: true,
      sourceFolder: ruleSourceFolder,
      olderThanDays: Number.isFinite(ruleOlderThanDays) ? Math.max(0, ruleOlderThanDays) : 0,
      excludeStarred: ruleExcludeStarred,
      excludeFlagged: ruleExcludeFlagged,
      onlyRead: ruleOnlyRead,
      senderContains: ruleSenderContains.trim() || undefined,
      subjectContains: ruleSubjectContains.trim() || undefined,
      labelFilter: ruleLabelFilter.trim() || undefined,
      archivedCount: 0,
      lastRunAt: '',
      createdAt: '',
    };
    return countMatchingThreadsForRule(threads, previewRule);
  }, [
    threads,
    ruleName,
    ruleSourceFolder,
    ruleOlderThanDays,
    ruleExcludeStarred,
    ruleExcludeFlagged,
    ruleOnlyRead,
    ruleSenderContains,
    ruleSubjectContains,
    ruleLabelFilter,
  ]);

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = ruleName.trim();
    if (!cleanedName) {
      setRuleError('Provide a descriptive name for this auto-archive rule.');
      return;
    }
    const parsedDays = Math.max(0, Math.floor(Number(ruleOlderThanDays) || 0));
    setRuleError('');

    if (selectedRuleId === 'new' || !activeRuleObject) {
      onAddAutoArchiveRule({
        name: cleanedName,
        enabled: ruleEnabled,
        sourceFolder: ruleSourceFolder,
        olderThanDays: parsedDays,
        excludeStarred: ruleExcludeStarred,
        excludeFlagged: ruleExcludeFlagged,
        onlyRead: ruleOnlyRead,
        senderContains: ruleSenderContains.trim() || undefined,
        subjectContains: ruleSubjectContains.trim() || undefined,
        labelFilter: ruleLabelFilter.trim() || undefined,
      });
      startNewRule();
    } else {
      onUpdateAutoArchiveRule({
        ...activeRuleObject,
        name: cleanedName,
        enabled: ruleEnabled,
        sourceFolder: ruleSourceFolder,
        olderThanDays: parsedDays,
        excludeStarred: ruleExcludeStarred,
        excludeFlagged: ruleExcludeFlagged,
        onlyRead: ruleOnlyRead,
        senderContains: ruleSenderContains.trim() || undefined,
        subjectContains: ruleSubjectContains.trim() || undefined,
        labelFilter: ruleLabelFilter.trim() || undefined,
      });
    }
  };

  const handleDeleteSelectedRule = () => {
    if (selectedRuleId === 'new') return;
    const remaining = autoArchiveRules.filter((r) => r.id !== selectedRuleId);
    onDeleteAutoArchiveRule(selectedRuleId);
    if (remaining.length > 0) {
      selectRuleForEdit(remaining[0]);
    } else {
      startNewRule();
    }
  };

  const activeAutoArchiveRulesCount = autoArchiveRules.filter((r) => r.enabled).length;
  const activeDevicesCount = mobileDevices.filter((d) => d.status === 'Active').length;

  if (isMinimized) {
    return (
      <div
        className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 pointer-events-auto"
        style={{ width: minimizedWidth }}
        role="dialog"
        aria-modal="false"
        aria-label="User Profile Settings (minimized)"
      >
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="min-w-0 flex-1 text-left cursor-pointer"
            title="Restore Profile & Mail Settings"
          >
            <div className="text-xs font-semibold text-slate-950 dark:text-white truncate">
              Mail &amp; Profile Settings
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate mt-0.5">
              Pane: {mailSettings.readingPanePosition} · Accent: {mailSettings.accentColor}
            </div>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Restore settings window"
              aria-label="Restore settings window"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close profile settings"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="User Profile Settings"
    >
      <div
        className="w-full max-w-5xl flex flex-col rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden transition-[width,height] duration-150"
        style={{ maxHeight: restoredMaxHeight }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              User Profile &amp; Mail Settings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Layout, compose defaults, message handling, automatic replies, junk mail, forwarding, signatures, and devices
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Minimize settings to screen-fitted dock to preview live mailbox changes"
              aria-label="Minimize profile settings"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close profile settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-6 text-sm shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`pb-2.5 inline-flex items-center gap-2 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'profile'
                ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Profile &amp; Preferences
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mail')}
            className={`pb-2.5 inline-flex items-center gap-2 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'mail'
                ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Mail &amp; Display
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('signatures')}
            className={`pb-2.5 inline-flex items-center gap-2 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'signatures'
                ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Email Signatures</span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              ({signatures.length})
            </span>
          </button>
          {canManageArchiveAndExport && (
            <button
              type="button"
              onClick={() => setActiveTab('autoArchive')}
              className={`pb-2.5 inline-flex items-center gap-2 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'autoArchive'
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Auto-Archive</span>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                ({activeAutoArchiveRulesCount}/{autoArchiveRules.length})
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('devices')}
            className={`pb-2.5 inline-flex items-center gap-2 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'devices'
                ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Mobile Devices</span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              ({activeDevicesCount}/{mobileDevices.length})
            </span>
          </button>
          {canManageArchiveAndExport && (
            <button
              type="button"
              onClick={() => setActiveTab('export')}
              className={`pb-2.5 inline-flex items-center gap-2 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'export'
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Mailbox</span>
              {exportJobs.length > 0 && (
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  ({exportJobs.length})
                </span>
              )}
            </button>
          )}
        </div>

        {/* Tab 1: Profile & Preferences */}
        {activeTab === 'profile' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-4">
                <Avatar name={activeUser.name} src={activeUser.avatar} size="lg" />
                <div>
                  <div className="text-base font-semibold text-slate-950 dark:text-white">
                    {activeUser.name}
                  </div>
                  <div className="text-xs font-mono text-slate-600 dark:text-slate-300 mt-0.5">
                    {activeUser.email}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {activeUser.title} · {activeUser.department}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-xs text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  Signed In · {activeUser.role}
                </div>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLogout();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-xs font-medium text-rose-700 dark:text-rose-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Organization & Quota */}
              <div className="p-4 rounded-md border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tenant &amp; Mailbox Storage
                </h3>
                <dl className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Organization</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100">
                      {activeUser.tenantName}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Primary SMTP</dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-100">
                      {activeUser.email}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Default Signature</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100">
                      {signatures.find((s) => s.isDefault)?.name ?? 'None'}
                    </dd>
                  </div>
                </dl>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400">Quota Allocated</span>
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {activeUser.quotaUsedGb.toFixed(1)} / {activeUser.quotaLimitGb} GB (
                      {quotaPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                      style={{ width: `${quotaPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Appearance & Signature Shortcut */}
              <div className="p-4 rounded-md border border-slate-200 dark:border-slate-800 space-y-4">
                {isSuperAdmin && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Workspace Appearance
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Choose Light, Dark, or follow your operating system automatically.
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'light', label: 'Light', icon: Sun },
                          { id: 'dark', label: 'Dark', icon: Moon },
                          { id: 'system', label: 'System', icon: Monitor },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = themeMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onChangeThemeMode(opt.id)}
                            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div
                  className={`${
                    isSuperAdmin ? 'pt-3 border-t border-slate-100 dark:border-slate-800' : ''
                  } flex items-center justify-between gap-3`}
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      HTML Email Signatures
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {signatures.length}{' '}
                      {signatures.length === 1 ? 'signature configured' : 'signatures configured'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('signatures')}
                    className="px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Manage Signatures
                  </button>
                </div>

                {canManageArchiveAndExport && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Automated Archiving Engine
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {activeAutoArchiveRulesCount} active{' '}
                        {activeAutoArchiveRulesCount === 1 ? 'rule' : 'rules'} ·{' '}
                        {syncState.enabled
                          ? `Syncs every ${syncState.intervalSeconds}s`
                          : 'Periodic sync paused'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('autoArchive')}
                      className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Configure Rules
                    </button>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Connected Mobile Devices
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {activeDevicesCount} active{' '}
                      {activeDevicesCount === 1 ? 'client' : 'clients'} (ActiveSync &amp;
                      IMAP/CalDAV)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('devices')}
                    className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Manage Devices
                  </button>
                </div>

                {canManageArchiveAndExport && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Export Mailbox Archive
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        Download all messages in JSON or RFC 4155 MBOX format
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('export')}
                      className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Export Data
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: HTML Signature Manager */}
        {activeTab === 'signatures' && (
          <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
            {/* Left Signature List */}
            <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col max-h-48 md:max-h-none">
              <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Saved Signatures
                </span>
                <button
                  type="button"
                  onClick={startNewSignature}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  New
                </button>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {signatures.map((sig) => {
                  const isSelected = selectedId === sig.id;
                  return (
                    <button
                      key={sig.id}
                      type="button"
                      onClick={() => selectSignature(sig)}
                      className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60'
                          : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs truncate ${
                            isSelected
                              ? 'font-semibold text-blue-900 dark:text-blue-200'
                              : 'font-medium text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {sig.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {sig.isDefault && (
                          <span className="font-medium text-blue-700 dark:text-blue-400">
                            Default
                          </span>
                        )}
                        {sig.isDefault && <span>·</span>}
                        <span className="font-mono tabular-nums">Updated {sig.updatedAt}</span>
                      </div>
                    </button>
                  );
                })}
                {signatures.length === 0 && (
                  <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                    No signatures yet. Create your first HTML signature on the right.
                  </div>
                )}
              </div>
            </aside>

            {/* Right HTML Editor & Live Preview */}
            <form
              onSubmit={handleSaveSignature}
              className="flex-1 overflow-y-auto p-5 space-y-4 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {selectedId === 'new' ? 'Create HTML Signature' : 'Edit HTML Signature'}
                </h3>
                {activeSigObject && (
                  <div className="flex items-center gap-2">
                    {!activeSigObject.isDefault && (
                      <button
                        type="button"
                        onClick={() => {
                          onSetDefaultSignature(activeSigObject.id);
                          setDraftIsDefault(true);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleDuplicateSelected}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>
                )}
              </div>

              {formError && (
                <div className="text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded px-3 py-2">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label
                    htmlFor="sig-name-input"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Signature Name
                  </label>
                  <input
                    id="sig-name-input"
                    type="text"
                    required
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="e.g. External Sales, Board Executive"
                    className="w-full px-3 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 sm:mt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftIsDefault}
                    onChange={(e) => setDraftIsDefault(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Use as default signature for new messages
                </label>
              </div>

              {/* HTML Formatting Controls */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    HTML Source
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {SIGNATURE_STARTER_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setDraftHtml(preset.html)}
                        className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      >
                        Preset: {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden">
                  <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70">
                    <button
                      type="button"
                      onClick={() => insertHtmlSnippet('<strong>', '</strong>', 'Bold text')}
                      className="p-1.5 rounded text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Bold (<strong>)"
                      aria-label="Insert bold HTML"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertHtmlSnippet('<em>', '</em>', 'Italic text')}
                      className="p-1.5 rounded text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Italic (<em>)"
                      aria-label="Insert italic HTML"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertHtmlSnippet('<u>', '</u>', 'Underlined text')}
                      className="p-1.5 rounded text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Underline (<u>)"
                      aria-label="Insert underline HTML"
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLinkInput((prev) => !prev)}
                      className={`p-1.5 rounded transition-colors cursor-pointer ${
                        showLinkInput
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          : 'text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
                      }`}
                      title="Insert link (<a>)"
                      aria-label="Insert HTML link"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertHtmlSnippet('<br/>')}
                      className="px-2 py-1 rounded text-[11px] font-mono text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Line break (<br/>)"
                    >
                      &lt;br/&gt;
                    </button>
                    <button
                      type="button"
                      onClick={() => insertHtmlSnippet('<hr/>')}
                      className="p-1.5 rounded text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Horizontal divider (<hr/>)"
                      aria-label="Insert horizontal divider"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        insertHtmlSnippet(
                          '<small>',
                          '</small>',
                          'Confidentiality notice text'
                        )
                      }
                      className="px-2 py-1 rounded text-[11px] font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      title="Small disclaimer text (<small>)"
                    >
                      Disclaimer
                    </button>
                  </div>

                  {showLinkInput && (
                    <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900">
                      <input
                        type="text"
                        value={linkLabel}
                        onChange={(e) => setLinkLabel(e.target.value)}
                        placeholder="Link text (e.g. acme-corp.com)"
                        className="flex-1 min-w-[140px] px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="https:// or mailto:"
                        className="flex-1 min-w-[160px] px-2.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={handleInsertLink}
                        className="px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        Insert
                      </button>
                    </div>
                  )}

                  <textarea
                    ref={htmlInputRef}
                    rows={5}
                    value={draftHtml}
                    onChange={(e) => setDraftHtml(e.target.value)}
                    placeholder="<div><strong>Your Name</strong><br/><span>Title · Company</span></div>"
                    className="w-full p-3 text-xs font-mono leading-relaxed bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none resize-y"
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Supports safe formatting tags (&lt;strong&gt;, &lt;em&gt;, &lt;u&gt;, &lt;a&gt;,
                  &lt;br/&gt;, &lt;hr/&gt;, &lt;small&gt;, lists) with https/mailto links only.
                </p>
              </div>

              {/* Live Rendered Preview */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Live Rendered Preview
                </span>
                <div className="p-4 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 min-h-[84px]">
                  {draftHtml.trim() ? (
                    <SafeHtmlSignature html={draftHtml} />
                  ) : (
                    <span className="text-xs text-slate-400">
                      Enter HTML markup above to preview your formatted signature.
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                >
                  {selectedId === 'new' ? 'Create Signature' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tab 3: Automated Archiving Engine (Super Admin & Tenant Admin) */}
        {canManageArchiveAndExport && activeTab === 'autoArchive' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Periodic Data Sync Control Bar */}
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncState.enabled}
                    onChange={(e) => onUpdateSyncConfig({ enabled: e.target.checked })}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Periodic Data Sync
                </label>
                <div className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <label htmlFor="sync-interval-select">Interval:</label>
                  <select
                    id="sync-interval-select"
                    value={syncState.intervalSeconds}
                    onChange={(e) =>
                      onUpdateSyncConfig({ intervalSeconds: Number(e.target.value) })
                    }
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs"
                  >
                    <option value={15}>15s</option>
                    <option value={30}>30s</option>
                    <option value={60}>60s</option>
                    <option value={300}>5m</option>
                  </select>
                </div>
                <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Last sync: {syncState.lastSyncAt} · {syncState.totalAutoArchived} archived
                </span>
              </div>
              <button
                type="button"
                onClick={onRunSyncNow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync &amp; Run Rules Now
              </button>
            </div>

            <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
              {/* Left Rules List */}
              <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col max-h-48 md:max-h-none">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Auto-Archive Rules
                  </span>
                  <button
                    type="button"
                    onClick={startNewRule}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    New
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {autoArchiveRules.map((rule) => {
                    const isSelected = selectedRuleId === rule.id;
                    const eligibleNow = countMatchingThreadsForRule(threads, rule);
                    return (
                      <button
                        key={rule.id}
                        type="button"
                        onClick={() => selectRuleForEdit(rule)}
                        className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50 dark:bg-blue-950/60'
                            : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs truncate ${
                              isSelected
                                ? 'font-semibold text-blue-900 dark:text-blue-200'
                                : 'font-medium text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {rule.name}
                          </span>
                          <span
                            className={`text-[11px] font-medium shrink-0 ${
                              rule.enabled
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {rule.enabled ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {describeAutoArchiveRule(rule)}
                        </div>
                        <div className="flex items-center gap-2 mt-1.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          <span>{eligibleNow} ready</span>
                          <span>·</span>
                          <span>{rule.archivedCount} total</span>
                        </div>
                      </button>
                    );
                  })}
                  {autoArchiveRules.length === 0 && (
                    <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                      No auto-archive rules configured. Create your first rule on the right.
                    </div>
                  )}
                </div>
              </aside>

              {/* Right Auto-Archive Rule Form */}
              <form
                onSubmit={handleSaveRule}
                className="flex-1 overflow-y-auto p-5 space-y-4 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {selectedRuleId === 'new'
                        ? 'Create Auto-Archive Rule'
                        : 'Edit Auto-Archive Rule'}
                    </h3>
                    {activeRuleObject && (
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        Last evaluated: {activeRuleObject.lastRunAt} ·{' '}
                        {activeRuleObject.archivedCount} conversations archived
                      </div>
                    )}
                  </div>
                  {activeRuleObject && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onToggleAutoArchiveRule(activeRuleObject.id);
                          setRuleEnabled((prev) => !prev);
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      >
                        {activeRuleObject.enabled ? 'Pause Rule' : 'Enable Rule'}
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteSelectedRule}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {ruleError && (
                  <div className="text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded px-3 py-2">
                    {ruleError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="aa-rule-name"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Rule Name
                    </label>
                    <input
                      id="aa-rule-name"
                      type="text"
                      required
                      value={ruleName}
                      onChange={(e) => setRuleName(e.target.value)}
                      placeholder="e.g. Inbox 30-Day Cleanout"
                      className="w-full px-3 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="aa-source-folder"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Source Scope
                    </label>
                    <select
                      id="aa-source-folder"
                      value={ruleSourceFolder}
                      onChange={(e) =>
                        setRuleSourceFolder(e.target.value as AutoArchiveSourceFolder)
                      }
                      className="w-full px-3 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    >
                      <option value="inbox">Inbox only</option>
                      <option value="sent">Sent only</option>
                      <option value="all_active">All active folders (Inbox, Sent, Custom)</option>
                    </select>
                  </div>
                </div>

                {/* Age Threshold */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="aa-age-days"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Archive conversations older than (days)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="aa-age-days"
                      type="number"
                      min={0}
                      max={3650}
                      value={ruleOlderThanDays}
                      onChange={(e) =>
                        setRuleOlderThanDays(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="w-28 px-3 py-1.5 text-sm font-mono tabular-nums rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                    <div className="flex flex-wrap items-center gap-1">
                      {AGE_PRESET_DAYS.map((days) => (
                        <button
                          key={days}
                          type="button"
                          onClick={() => setRuleOlderThanDays(days)}
                          className={`px-2 py-1 text-xs font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                            ruleOlderThanDays === days
                              ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {days}d
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Protection & Status Guards */}
                <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Protection Exclusions
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ruleExcludeStarred}
                        onChange={(e) => setRuleExcludeStarred(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      Skip starred messages
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ruleExcludeFlagged}
                        onChange={(e) => setRuleExcludeFlagged(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      Skip flagged &amp; Legal Hold messages
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ruleOnlyRead}
                        onChange={(e) => setRuleOnlyRead(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      Archive read messages only
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ruleEnabled}
                        onChange={(e) => setRuleEnabled(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-700"
                      />
                      Enable rule during periodic sync
                    </label>
                  </div>
                </div>

                {/* Optional Additional Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="aa-sender-filter"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Sender Contains (optional)
                    </label>
                    <input
                      id="aa-sender-filter"
                      type="text"
                      value={ruleSenderContains}
                      onChange={(e) => setRuleSenderContains(e.target.value)}
                      placeholder="e.g. noreply@"
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="aa-subject-filter"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Subject Contains (optional)
                    </label>
                    <input
                      id="aa-subject-filter"
                      type="text"
                      value={ruleSubjectContains}
                      onChange={(e) => setRuleSubjectContains(e.target.value)}
                      placeholder="e.g. Digest"
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="aa-label-filter"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Label Filter (optional)
                    </label>
                    <select
                      id="aa-label-filter"
                      value={ruleLabelFilter}
                      onChange={(e) => setRuleLabelFilter(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    >
                      <option value="">Any label</option>
                      {labels.map((lbl) => (
                        <option key={lbl} value={lbl}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Rule Evaluation Preview */}
                <div className="px-3.5 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">
                    Live mailbox evaluation preview
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                    Matches {draftRulePreviewCount}{' '}
                    {draftRulePreviewCount === 1 ? 'conversation' : 'conversations'} right now
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {selectedRuleId === 'new' ? 'Create Auto-Archive Rule' : 'Save Rule'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Tab 4: Mobile Devices Management */}
        {activeTab === 'devices' && (
          <MobileDevicesPanel
            devices={mobileDevices}
            onRevokeDevice={onRevokeDevice}
            onRequestDeviceWipe={onRequestDeviceWipe}
            onCancelDeviceWipe={onCancelDeviceWipe}
            onCompleteDeviceWipe={onCompleteDeviceWipe}
            onRestoreDevice={onRestoreDevice}
            onRemoveDevice={onRemoveDevice}
            onClose={onClose}
          />
        )}

        {/* Tab 1b: Mail & Display Settings */}
        {activeTab === 'mail' && (
          <MailSettingsPanel
            settings={mailSettings}
            themeMode={themeMode}
            allowThemeModeChange={isSuperAdmin}
            onChangeThemeMode={onChangeThemeMode}
            onUpdateSettings={onUpdateMailSettings}
            onResetSettings={onResetMailSettings}
          />
        )}

        {/* Tab 5: Export Mailbox Archive (Super Admin & Tenant Admin) */}
        {canManageArchiveAndExport && activeTab === 'export' && (
          <MailboxExportPanel
            userEmail={activeUser.email}
            threads={threads}
            exportJobs={exportJobs}
            onStartExport={onStartMailboxExport}
            onDeleteExportJob={onDeleteExportJob}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}
