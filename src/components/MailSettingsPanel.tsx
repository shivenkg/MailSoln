import { useState } from 'react';
import {
  Bell,
  Bookmark,
  CalendarOff,
  Check,
  Forward,
  Layout,
  MailCheck,
  Monitor,
  Moon,
  Palette,
  PanelBottom,
  PanelRight,
  PenLine,
  Plus,
  RotateCcw,
  Rows3,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {
  AfterDeleteAction,
  AutoMarkReadMode,
  ComposeFontFamily,
  ComposeFontSize,
  ComposeFormat,
  MailDensity,
  MailTextSize,
  ReadingPanePosition,
  ReadReceiptResponsePolicy,
  ThemeMode,
  UserMailSettings,
} from '../types';
import { COLOR_THEMES } from '../utils/colorThemes';

export const DEFAULT_USER_MAIL_SETTINGS: UserMailSettings = {
  // Layout & Appearance
  readingPanePosition: 'right',
  accentColor: 'blue',
  lightAccentColor: 'blue',
  darkAccentColor: 'blue',
  density: 'comfortable',
  textSize: 'medium',
  focusedInboxEnabled: true,
  conversationView: true,
  showSenderImages: true,
  showSnippets: true,
  showQuickViewHover: true,
  newestMessagesFirst: false,
  afterDeleteAction: 'next',
  // Compose & Reply
  composeFormat: 'html',
  composeFontFamily: 'sans',
  composeFontSize: '14px',
  defaultReplyMode: 'reply',
  alwaysShowBcc: false,
  alwaysRequestReadReceipt: false,
  autoIncludeSignature: true,
  includeSignatureOnReplies: true,
  undoSendSeconds: 5,
  showLinkPreviews: true,
  showSmartSuggestions: true,
  // Message Handling
  autoMarkReadMode: 'immediate',
  readReceiptResponsePolicy: 'ask',
  blockExternalImages: true,
  emptyTrashOnSignOut: false,
  includeBookmarkInPrintExport: true,
  quickActions: {
    archive: true,
    delete: true,
    markRead: true,
    flag: true,
    pin: false,
  },
  // Automatic Replies (Out of Office)
  autoReply: {
    enabled: false,
    scheduled: false,
    startDate: '2026-11-30T08:00',
    endDate: '2026-12-04T17:00',
    blockCalendar: true,
    declineNewInvites: false,
    internalMessage:
      'Thank you for your message. I am currently out of the office with limited access to email and will respond upon my return. For urgent infrastructure requests, please contact Platform Engineering on-call.',
    sendExternal: false,
    externalScope: 'contacts',
    externalMessage:
      'Thank you for reaching out. I am currently away from the office and will reply as soon as I return.',
  },
  // Junk Email
  junk: {
    safeSenders: ['acme-corp.com', 'veritas-assurance.eu'],
    blockedSenders: ['acme-c0rp-billing.net', 'unknown-relay.xyz'],
    trustContacts: true,
    strictExternalBlocking: false,
    warnUnauthenticatedSenders: true,
  },
  // Forwarding & IMAP/POP
  forwarding: {
    enabled: false,
    forwardTo: '',
    keepCopy: true,
  },
  syncAccess: {
    imapEnabled: true,
    popEnabled: false,
    popDeleteAfterDownload: false,
  },
  // Notifications
  notifications: {
    desktopAlerts: true,
    playSound: false,
    focusedOnly: false,
    showUnreadBadge: true,
  },
};

export function mergeUserMailSettings(
  saved?: Partial<UserMailSettings> | null
): UserMailSettings {
  if (!saved) return { ...DEFAULT_USER_MAIL_SETTINGS };
  return {
    ...DEFAULT_USER_MAIL_SETTINGS,
    ...saved,
    quickActions: {
      ...DEFAULT_USER_MAIL_SETTINGS.quickActions,
      ...(saved.quickActions ?? {}),
    },
    autoReply: {
      ...DEFAULT_USER_MAIL_SETTINGS.autoReply,
      ...(saved.autoReply ?? {}),
    },
    junk: {
      ...DEFAULT_USER_MAIL_SETTINGS.junk,
      ...(saved.junk ?? {}),
      safeSenders: Array.isArray(saved.junk?.safeSenders)
        ? saved.junk.safeSenders
        : DEFAULT_USER_MAIL_SETTINGS.junk.safeSenders,
      blockedSenders: Array.isArray(saved.junk?.blockedSenders)
        ? saved.junk.blockedSenders
        : DEFAULT_USER_MAIL_SETTINGS.junk.blockedSenders,
    },
    forwarding: {
      ...DEFAULT_USER_MAIL_SETTINGS.forwarding,
      ...(saved.forwarding ?? {}),
    },
    syncAccess: {
      ...DEFAULT_USER_MAIL_SETTINGS.syncAccess,
      ...(saved.syncAccess ?? {}),
    },
    notifications: {
      ...DEFAULT_USER_MAIL_SETTINGS.notifications,
      ...(saved.notifications ?? {}),
    },
  };
}

type OutlookSettingsCategory =
  | 'layout'
  | 'compose'
  | 'handling'
  | 'autoReply'
  | 'junk'
  | 'forwarding'
  | 'notifications';

const OUTLOOK_CATEGORIES: Array<{
  id: OutlookSettingsCategory;
  label: string;
  description: string;
  icon: typeof Layout;
}> = [
  {
    id: 'layout',
    label: 'Layout & Theme',
    description: 'Focused inbox, reading pane, density & colors',
    icon: Layout,
  },
  {
    id: 'compose',
    label: 'Compose & Reply',
    description: 'Fonts, format, reply defaults & undo send',
    icon: PenLine,
  },
  {
    id: 'handling',
    label: 'Message Handling',
    description: 'Read status, receipts, print/PDF bookmarks & actions',
    icon: SlidersHorizontal,
  },
  {
    id: 'autoReply',
    label: 'Automatic Replies',
    description: 'Out of office schedule & auto-responses',
    icon: CalendarOff,
  },
  {
    id: 'junk',
    label: 'Junk Email',
    description: 'Safe senders, blocked domains & filtering',
    icon: ShieldAlert,
  },
  {
    id: 'forwarding',
    label: 'Forwarding & IMAP',
    description: 'Auto-forwarding rules & client protocols',
    icon: Forward,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    description: 'Alerts, sounds & unread badge preferences',
    icon: Bell,
  },
];

const READING_PANE_OPTIONS: Array<{
  id: ReadingPanePosition;
  label: string;
  description: string;
  icon: typeof PanelRight;
}> = [
  {
    id: 'right',
    label: 'Right of list',
    description: 'Three-column split with thread list on the left and reading pane on the right',
    icon: PanelRight,
  },
  {
    id: 'bottom',
    label: 'Below list',
    description: 'Horizontal split with message list above and full-width conversation below',
    icon: PanelBottom,
  },
  {
    id: 'off',
    label: 'Off (Full-width)',
    description: 'Single-column inbox list; selecting a thread opens the conversation full-width',
    icon: Rows3,
  },
];

interface MailSettingsPanelProps {
  settings: UserMailSettings;
  themeMode: ThemeMode;
  allowThemeModeChange?: boolean;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onUpdateSettings: (patch: Partial<UserMailSettings>) => void;
  onResetSettings: () => void;
}

export function MailSettingsPanel({
  settings,
  themeMode,
  allowThemeModeChange = true,
  onChangeThemeMode,
  onUpdateSettings,
  onResetSettings,
}: MailSettingsPanelProps) {
  const [activeCategory, setActiveCategory] = useState<OutlookSettingsCategory>('layout');
  const [safeSenderInput, setSafeSenderInput] = useState('');
  const [blockedSenderInput, setBlockedSenderInput] = useState('');
  const [forwardingError, setForwardingError] = useState<string | null>(null);

  const handleAddSafeSender = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = safeSenderInput.trim().toLowerCase();
    if (!cleaned) return;
    if (!settings.junk.safeSenders.includes(cleaned)) {
      onUpdateSettings({
        junk: {
          ...settings.junk,
          safeSenders: [cleaned, ...settings.junk.safeSenders],
          blockedSenders: settings.junk.blockedSenders.filter((s) => s !== cleaned),
        },
      });
    }
    setSafeSenderInput('');
  };

  const handleAddBlockedSender = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = blockedSenderInput.trim().toLowerCase();
    if (!cleaned) return;
    if (!settings.junk.blockedSenders.includes(cleaned)) {
      onUpdateSettings({
        junk: {
          ...settings.junk,
          blockedSenders: [cleaned, ...settings.junk.blockedSenders],
          safeSenders: settings.junk.safeSenders.filter((s) => s !== cleaned),
        },
      });
    }
    setBlockedSenderInput('');
  };

  const handleForwardAddressChange = (value: string) => {
    setForwardingError(null);
    onUpdateSettings({
      forwarding: {
        ...settings.forwarding,
        forwardTo: value,
      },
    });
  };

  const handleToggleForwarding = (enabled: boolean) => {
    if (enabled && settings.forwarding.forwardTo.trim()) {
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(settings.forwarding.forwardTo.trim());
      if (!valid) {
        setForwardingError('Enter a valid destination email address before enabling forwarding.');
        return;
      }
    }
    setForwardingError(null);
    onUpdateSettings({
      forwarding: {
        ...settings.forwarding,
        enabled,
      },
    });
  };

  const composePreviewFontClass =
    settings.composeFontFamily === 'serif'
      ? 'font-serif'
      : settings.composeFontFamily === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const composePreviewSizeClass =
    settings.composeFontSize === '13px'
      ? 'text-[13px]'
      : settings.composeFontSize === '16px'
        ? 'text-base'
        : 'text-sm';

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
      {/* Outlook-Style Left Settings Category Rail */}
      <nav
        aria-label="Mail setting categories"
        className="md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto"
      >
        {OUTLOOK_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const active = activeCategory === cat.id;
          const statusNote =
            cat.id === 'autoReply' && settings.autoReply.enabled
              ? 'On'
              : cat.id === 'forwarding' && settings.forwarding.enabled
                ? 'On'
                : null;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md text-left transition-colors whitespace-nowrap md:whitespace-normal shrink-0 cursor-pointer ${
                active
                  ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200 font-semibold'
                  : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/80 font-medium'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0 text-xs">
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{cat.label}</span>
              </span>
              {statusNote && (
                <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                  {statusNote}
                </span>
              )}
            </button>
          );
        })}

        <div className="hidden md:block mt-auto pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onResetSettings}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset All Defaults
          </button>
        </div>
      </nav>

      {/* Right Settings Content Area */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* 1. LAYOUT & APPEARANCE */}
        {activeCategory === 'layout' && (
          <>
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                    Focused Inbox &amp; Message Organization
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Separate high-signal direct messages from automated digests and bulk alerts.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Focused Inbox (Sort into Focused &amp; Other)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Show Focused and Other tabs at the top of your Inbox to surface direct &amp; high-priority mail first.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.focusedInboxEnabled}
                    onChange={(e) =>
                      onUpdateSettings({ focusedInboxEnabled: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Group messages into conversations
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Organize related replies together into threaded discussions.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.conversationView}
                    onChange={(e) => onUpdateSettings({ conversationView: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                </label>
              </div>
            </section>

            <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                    Reading Pane Layout
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Choose how conversations open alongside your mailbox thread list.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 capitalize">
                  Active: {settings.readingPanePosition}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {READING_PANE_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = settings.readingPanePosition === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onUpdateSettings({ readingPanePosition: option.id })}
                      className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-2 text-xs font-semibold ${
                            active
                              ? 'text-blue-800 dark:text-blue-200'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          {option.label}
                        </span>
                        {active && (
                          <Check className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                        )}
                      </div>

                      <div className="mt-2.5 h-10 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-1 flex gap-1 overflow-hidden">
                        <div className="w-3 rounded-xs bg-slate-200 dark:bg-slate-800 shrink-0" />
                        {option.id === 'right' && (
                          <>
                            <div className="w-7 rounded-xs bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 shrink-0" />
                            <div className="flex-1 rounded-xs bg-blue-100/80 dark:bg-blue-900/50 border border-blue-200 dark:border-blue-800" />
                          </>
                        )}
                        {option.id === 'bottom' && (
                          <div className="flex-1 flex flex-col gap-1">
                            <div className="h-3.5 rounded-xs bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700" />
                            <div className="flex-1 rounded-xs bg-blue-100/80 dark:bg-blue-900/50 border border-blue-200 dark:border-blue-800" />
                          </div>
                        )}
                        {option.id === 'off' && (
                          <div className="flex-1 rounded-xs bg-blue-100/60 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-800" />
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 leading-snug">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Theme & Accent Palette */}
            <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
                  <Palette className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  Theme &amp; Accent Color
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Personalize light/dark appearance and primary interactive highlights.
                </p>
              </div>

              <div
                className={`grid grid-cols-1 ${
                  allowThemeModeChange ? 'lg:grid-cols-2' : ''
                } gap-4`}
              >
                {allowThemeModeChange && (
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Color Mode
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'light', label: 'Light', icon: Sun },
                          { id: 'dark', label: 'Dark', icon: Moon },
                          { id: 'system', label: 'System', icon: Monitor },
                        ] as const
                      ).map((mode) => {
                        const Icon = mode.icon;
                        const active = themeMode === mode.id;
                        return (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => onChangeThemeMode(mode.id)}
                            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                                : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            {mode.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Color Theme Palette ({COLOR_THEMES.length} Light &amp; Dark Themes)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {COLOR_THEMES.map((palette) => {
                      const active = settings.accentColor === palette.id;
                      return (
                        <button
                          key={palette.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              accentColor: palette.id,
                              lightAccentColor: palette.id,
                              darkAccentColor: palette.id,
                            })
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-600 bg-blue-50/70 text-slate-950 dark:border-blue-400 dark:bg-blue-950/50 dark:text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                          title={`Use ${palette.label} (${palette.category === 'surface' ? 'Full Surface Theme' : 'Accent Theme'})`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${palette.swatchClass}`}
                            aria-hidden="true"
                          >
                            {active && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                          </span>
                          <span>{palette.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Density, Text Size, Ordering & Display Toggles */}
            <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Display Density, Text Size &amp; List Options
              </h3>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Display Density
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'comfortable', label: 'Roomy' },
                        { id: 'cozy', label: 'Cozy' },
                        { id: 'compact', label: 'Compact' },
                      ] as Array<{ id: MailDensity; label: string }>
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onUpdateSettings({ density: item.id })}
                        className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                          settings.density === item.id
                            ? 'border-blue-600 bg-blue-50/70 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Reading Text Size
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'small', label: 'Small' },
                        { id: 'medium', label: 'Medium' },
                        { id: 'large', label: 'Large' },
                      ] as Array<{ id: MailTextSize; label: string }>
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onUpdateSettings({ textSize: item.id })}
                        className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                          settings.textSize === item.id
                            ? 'border-blue-600 bg-blue-50/70 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="mail-setting-conv-order"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Conversation Message Order
                  </label>
                  <select
                    id="mail-setting-conv-order"
                    value={settings.newestMessagesFirst ? 'newest' : 'oldest'}
                    onChange={(e) =>
                      onUpdateSettings({ newestMessagesFirst: e.target.value === 'newest' })
                    }
                    className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="oldest">Oldest message on top (chronological)</option>
                    <option value="newest">Newest message on top</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="mail-setting-after-delete"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    After Moving or Deleting Current Item
                  </label>
                  <select
                    id="mail-setting-after-delete"
                    value={settings.afterDeleteAction}
                    onChange={(e) =>
                      onUpdateSettings({
                        afterDeleteAction: e.target.value as AfterDeleteAction,
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="next">Open next item</option>
                    <option value="previous">Open previous item</option>
                    <option value="list">Return to message list</option>
                  </select>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
                <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Show sender profile images
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Display sender avatars beside each message row in the thread list.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showSenderImages}
                    onChange={(e) => onUpdateSettings({ showSenderImages: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Show message preview snippets
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Display the opening line of the latest message under each subject.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showSnippets}
                    onChange={(e) => onUpdateSettings({ showSnippets: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Enable hover Quick-View popup
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Preview sender, subject, and opening lines when hovering over thread rows.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showQuickViewHover}
                    onChange={(e) => onUpdateSettings({ showQuickViewHover: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                </label>
              </div>
            </section>
          </>
        )}

        {/* 2. COMPOSE & REPLY */}
        {activeCategory === 'compose' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Compose &amp; Reply Defaults
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Configure message format, typography, signatures, read receipts, and Undo Send.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="mail-setting-compose-format"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Message Format
                </label>
                <select
                  id="mail-setting-compose-format"
                  value={settings.composeFormat}
                  onChange={(e) =>
                    onUpdateSettings({ composeFormat: e.target.value as ComposeFormat })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="html">HTML (Rich formatting)</option>
                  <option value="plain">Plain Text</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="mail-setting-compose-font"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Default Font
                </label>
                <select
                  id="mail-setting-compose-font"
                  value={settings.composeFontFamily}
                  onChange={(e) =>
                    onUpdateSettings({
                      composeFontFamily: e.target.value as ComposeFontFamily,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="sans">Plus Jakarta Sans</option>
                  <option value="serif">Editorial Serif</option>
                  <option value="mono">JetBrains Mono</option>
                  <option value="system">System UI</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="mail-setting-compose-size"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Font Size
                </label>
                <select
                  id="mail-setting-compose-size"
                  value={settings.composeFontSize}
                  onChange={(e) =>
                    onUpdateSettings({
                      composeFontSize: e.target.value as ComposeFontSize,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="13px">13 px (Compact)</option>
                  <option value="14px">14 px (Standard)</option>
                  <option value="16px">16 px (Large)</option>
                </select>
              </div>
            </div>

            {/* Live Compose Font Preview */}
            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                Compose Typography Preview ({settings.composeFormat.toUpperCase()} ·{' '}
                {settings.composeFontSize})
              </div>
              <p
                className={`${composePreviewFontClass} ${composePreviewSizeClass} text-slate-900 dark:text-slate-100 leading-relaxed`}
              >
                Hi Team — Sharing the Q4 AlphaNova relay cutover checklist for final sign-off before Friday&apos;s maintenance window.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="mail-setting-default-reply"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Default Reply Action
                </label>
                <select
                  id="mail-setting-default-reply"
                  value={settings.defaultReplyMode}
                  onChange={(e) =>
                    onUpdateSettings({
                      defaultReplyMode: e.target.value as 'reply' | 'replyAll',
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="reply">Reply to sender</option>
                  <option value="replyAll">Reply all participants</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="mail-setting-undo-send"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Undo Send Delay
                </label>
                <select
                  id="mail-setting-undo-send"
                  value={settings.undoSendSeconds}
                  onChange={(e) =>
                    onUpdateSettings({
                      undoSendSeconds: Number(e.target.value) as 0 | 5 | 10 | 20,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value={0}>0 seconds (Send immediately)</option>
                  <option value={5}>5 seconds</option>
                  <option value={10}>10 seconds</option>
                  <option value={20}>20 seconds</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Always show CC &amp; BCC fields
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Keep CC and BCC recipient inputs expanded whenever opening Compose.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.alwaysShowBcc}
                  onChange={(e) => onUpdateSettings({ alwaysShowBcc: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Request Read Receipt (RFC 3798) by default
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Pre-enable the Read Receipt switch on all newly composed messages.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.alwaysRequestReadReceipt}
                  onChange={(e) =>
                    onUpdateSettings({ alwaysRequestReadReceipt: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Automatically include signature on new messages
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Attach your default HTML signature when starting a fresh message.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoIncludeSignature}
                  onChange={(e) => onUpdateSettings({ autoIncludeSignature: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Include signature on replies and forwards
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Append your default signature automatically when replying to conversations.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.includeSignatureOnReplies}
                  onChange={(e) =>
                    onUpdateSettings({ includeSignatureOnReplies: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Show Smart Send &amp; Subject Line Assistant
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Display recipient timezone send-time guidance and subject suggestions in Compose.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showSmartSuggestions}
                  onChange={(e) => onUpdateSettings({ showSmartSuggestions: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Generate link previews in messages
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Show compact URL metadata previews when pasting links into compose drafts.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showLinkPreviews}
                  onChange={(e) => onUpdateSettings({ showLinkPreviews: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {/* 3. MESSAGE HANDLING */}
        {activeCategory === 'handling' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Message Handling &amp; Privacy
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Control mark-as-read timing, incoming read receipt responses, and quick hover actions.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="mail-setting-auto-read"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Mark Displayed Items as Read
                </label>
                <select
                  id="mail-setting-auto-read"
                  value={settings.autoMarkReadMode}
                  onChange={(e) =>
                    onUpdateSettings({ autoMarkReadMode: e.target.value as AutoMarkReadMode })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="immediate">Immediately when selected</option>
                  <option value="after_2s">After viewing for 2 seconds</option>
                  <option value="manual">Never automatically (mark manually)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="mail-setting-mdn-policy"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Incoming Read Receipt Requests (RFC 3798)
                </label>
                <select
                  id="mail-setting-mdn-policy"
                  value={settings.readReceiptResponsePolicy}
                  onChange={(e) =>
                    onUpdateSettings({
                      readReceiptResponsePolicy: e.target.value as ReadReceiptResponsePolicy,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="ask">Ask each time before sending response</option>
                  <option value="always">Always send a read receipt</option>
                  <option value="never">Never send a read receipt</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Block external images &amp; tracking pixels
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Prevent remote image beacons from loading automatically in external mail.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.blockExternalImages}
                  onChange={(e) => onUpdateSettings({ blockExternalImages: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Empty Deleted Items (Trash) on sign-out
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Automatically expunge messages in your Trash folder when signing out.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.emptyTrashOnSignOut}
                  onChange={(e) => onUpdateSettings({ emptyTrashOnSignOut: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Bookmark className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                    <span>User name bookmark in PDF export &amp; printout</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Add or remove the user name bookmark banner, page watermark, and PDF outline bookmarks when printing or exporting conversations. Date/Time and Machine UserID footer remain intact.
                  </div>
                </div>
                <div
                  className="inline-flex items-center p-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 shrink-0"
                  role="group"
                  aria-label="User name bookmark in PDF export and printout"
                >
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ includeBookmarkInPrintExport: true })}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      settings.includeBookmarkInPrintExport
                        ? 'bg-blue-700 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Add Bookmark
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ includeBookmarkInPrintExport: false })}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      !settings.includeBookmarkInPrintExport
                        ? 'bg-slate-800 dark:bg-slate-700 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Remove Bookmark
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Quick Hover Actions on Message Rows
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: 'archive', label: 'Archive' },
                    { key: 'delete', label: 'Delete' },
                    { key: 'markRead', label: 'Mark Read / Unread' },
                    { key: 'flag', label: 'Flag' },
                    { key: 'pin', label: 'Pin' },
                  ] as const
                ).map((item) => {
                  const enabled = settings.quickActions[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          quickActions: {
                            ...settings.quickActions,
                            [item.key]: !enabled,
                          },
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                        enabled
                          ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {enabled && <Check className="w-3 h-3" />}
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 4. AUTOMATIC REPLIES (OUT OF OFFICE) */}
        {activeCategory === 'autoReply' && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                  Automatic Replies (Out of Office)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Send automated out-of-office responses when you are unavailable.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={settings.autoReply.enabled}
                  onChange={(e) =>
                    onUpdateSettings({
                      autoReply: { ...settings.autoReply, enabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                />
                Turn on automatic replies
              </label>
            </div>

            <div
              className={`space-y-4 transition-opacity ${
                settings.autoReply.enabled ? 'opacity-100' : 'opacity-65'
              }`}
            >
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
                <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoReply.scheduled}
                    onChange={(e) =>
                      onUpdateSettings({
                        autoReply: { ...settings.autoReply, scheduled: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                  Send replies only during a specific time period
                </label>

                {settings.autoReply.scheduled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label
                        htmlFor="ooo-start"
                        className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                      >
                        Start Time
                      </label>
                      <input
                        id="ooo-start"
                        type="datetime-local"
                        value={settings.autoReply.startDate}
                        onChange={(e) =>
                          onUpdateSettings({
                            autoReply: { ...settings.autoReply, startDate: e.target.value },
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="ooo-end"
                        className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                      >
                        End Time
                      </label>
                      <input
                        id="ooo-end"
                        type="datetime-local"
                        value={settings.autoReply.endDate}
                        onChange={(e) =>
                          onUpdateSettings({
                            autoReply: { ...settings.autoReply, endDate: e.target.value },
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-4 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.autoReply.blockCalendar}
                      onChange={(e) =>
                        onUpdateSettings({
                          autoReply: {
                            ...settings.autoReply,
                            blockCalendar: e.target.checked,
                          },
                        })
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 cursor-pointer"
                    />
                    Block my calendar for this period
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.autoReply.declineNewInvites}
                      onChange={(e) =>
                        onUpdateSettings({
                          autoReply: {
                            ...settings.autoReply,
                            declineNewInvites: e.target.checked,
                          },
                        })
                      }
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 cursor-pointer"
                    />
                    Automatically decline new meeting invitations
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ooo-internal-msg"
                  className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
                >
                  Reply inside your organization
                </label>
                <textarea
                  id="ooo-internal-msg"
                  rows={3}
                  value={settings.autoReply.internalMessage}
                  onChange={(e) =>
                    onUpdateSettings({
                      autoReply: { ...settings.autoReply, internalMessage: e.target.value },
                    })
                  }
                  className="w-full p-3 text-xs leading-relaxed rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoReply.sendExternal}
                    onChange={(e) =>
                      onUpdateSettings({
                        autoReply: { ...settings.autoReply, sendExternal: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                  Send replies outside your organization
                </label>

                {settings.autoReply.sendExternal && (
                  <>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="ooo-external-scope"
                          checked={settings.autoReply.externalScope === 'contacts'}
                          onChange={() =>
                            onUpdateSettings({
                              autoReply: { ...settings.autoReply, externalScope: 'contacts' },
                            })
                          }
                        />
                        Send replies only to my Contacts
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="ooo-external-scope"
                          checked={settings.autoReply.externalScope === 'everyone'}
                          onChange={() =>
                            onUpdateSettings({
                              autoReply: { ...settings.autoReply, externalScope: 'everyone' },
                            })
                          }
                        />
                        Send replies to all external senders
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      aria-label="External automatic reply message"
                      value={settings.autoReply.externalMessage}
                      onChange={(e) =>
                        onUpdateSettings({
                          autoReply: { ...settings.autoReply, externalMessage: e.target.value },
                        })
                      }
                      className="w-full p-3 text-xs leading-relaxed rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5. JUNK EMAIL & SAFE / BLOCKED SENDERS */}
        {activeCategory === 'junk' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Junk Email, Safe Senders &amp; Blocked Domains
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Control which senders and domains bypass spam filtering or are automatically blocked.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Safe Senders */}
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Safe Senders &amp; Domains ({settings.junk.safeSenders.length})
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Never treated as junk mail.
                  </p>
                </div>
                <form onSubmit={handleAddSafeSender} className="flex gap-1.5">
                  <input
                    type="text"
                    value={safeSenderInput}
                    onChange={(e) => setSafeSenderInput(e.target.value)}
                    placeholder="partner.com or user@domain.com"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {settings.junk.safeSenders.length === 0 ? (
                    <div className="text-[11px] text-slate-400 py-2">No safe senders added.</div>
                  ) : (
                    settings.junk.safeSenders.map((entry) => (
                      <div
                        key={entry}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-xs font-mono"
                      >
                        <span className="truncate text-slate-800 dark:text-slate-200">{entry}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              junk: {
                                ...settings.junk,
                                safeSenders: settings.junk.safeSenders.filter((s) => s !== entry),
                              },
                            })
                          }
                          className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 shrink-0 cursor-pointer"
                          aria-label={`Remove ${entry} from safe senders`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Blocked Senders */}
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Blocked Senders &amp; Domains ({settings.junk.blockedSenders.length})
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Routed straight to Spam &amp; flagged as blocked.
                  </p>
                </div>
                <form onSubmit={handleAddBlockedSender} className="flex gap-1.5">
                  <input
                    type="text"
                    value={blockedSenderInput}
                    onChange={(e) => setBlockedSenderInput(e.target.value)}
                    placeholder="spoof-domain.net or sender@..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Block
                  </button>
                </form>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {settings.junk.blockedSenders.length === 0 ? (
                    <div className="text-[11px] text-slate-400 py-2">No blocked senders.</div>
                  ) : (
                    settings.junk.blockedSenders.map((entry) => (
                      <div
                        key={entry}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-rose-50/50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/60 text-xs font-mono"
                      >
                        <span className="truncate text-rose-900 dark:text-rose-200">{entry}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              junk: {
                                ...settings.junk,
                                blockedSenders: settings.junk.blockedSenders.filter(
                                  (s) => s !== entry
                                ),
                              },
                            })
                          }
                          className="text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 shrink-0 cursor-pointer"
                          aria-label={`Unblock ${entry}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Only trust email from my Contacts &amp; Safe Senders
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Always allow messages from addresses in your AlphaNova Contacts directory.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.junk.trustContacts}
                  onChange={(e) =>
                    onUpdateSettings({
                      junk: { ...settings.junk, trustContacts: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Strict attachment &amp; link blocking for unknown senders
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Disable inline links and external previews from senders outside your Safe Senders list.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.junk.strictExternalBlocking}
                  onChange={(e) =>
                    onUpdateSettings({
                      junk: { ...settings.junk, strictExternalBlocking: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Warn on unauthenticated SPF / DKIM / DMARC messages
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Highlight spoof warnings whenever cryptographic sender checks fail.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.junk.warnUnauthenticatedSenders}
                  onChange={(e) =>
                    onUpdateSettings({
                      junk: { ...settings.junk, warnUnauthenticatedSenders: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {/* 6. FORWARDING & IMAP/POP */}
        {activeCategory === 'forwarding' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Email Forwarding &amp; IMAP / POP Sync
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Forward incoming mail to another address and manage desktop IMAP/POP protocol access.
              </p>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-3">
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Enable automatic forwarding
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Automatically relay incoming mailbox messages to another verified email address.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.forwarding.enabled}
                  onChange={(e) => handleToggleForwarding(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>

              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label
                  htmlFor="mail-forward-to"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Forward my email to
                </label>
                <input
                  id="mail-forward-to"
                  type="email"
                  value={settings.forwarding.forwardTo}
                  onChange={(e) => handleForwardAddressChange(e.target.value)}
                  placeholder="delegate@acme-corp.com"
                  className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                />
                {forwardingError && (
                  <div className="text-[11px] text-red-600 dark:text-red-400">
                    {forwardingError}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.forwarding.keepCopy}
                  onChange={(e) =>
                    onUpdateSettings({
                      forwarding: { ...settings.forwarding, keepCopy: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
                Keep a copy of forwarded messages in my AlphaNova mailbox
              </label>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Allow IMAP4 / JMAP client connections
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Enable Apple Mail, Thunderbird, and Outlook desktop sync over TLS 1.3 (port 993).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.syncAccess.imapEnabled}
                  onChange={(e) =>
                    onUpdateSettings({
                      syncAccess: { ...settings.syncAccess, imapEnabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Allow legacy POP3 downloads
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Permit OAuth2-authenticated POP3 retrieval on port 995.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.syncAccess.popEnabled}
                  onChange={(e) =>
                    onUpdateSettings({
                      syncAccess: { ...settings.syncAccess, popEnabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>
            </div>

            <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2 inline-flex items-center gap-1.5">
                <MailCheck className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                Client Connection Parameters
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] font-mono">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">IMAP Server</dt>
                  <dd className="text-slate-900 dark:text-slate-100 mt-0.5">
                    imap.alphanova-mail.net:993 (TLS)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">SMTP Submission</dt>
                  <dd className="text-slate-900 dark:text-slate-100 mt-0.5">
                    smtp.alphanova-mail.net:587 (STARTTLS)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">POP3 Server</dt>
                  <dd className="text-slate-900 dark:text-slate-100 mt-0.5">
                    pop.alphanova-mail.net:995 (TLS)
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        )}

        {/* 7. NOTIFICATIONS */}
        {activeCategory === 'notifications' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Notifications &amp; Badges
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Choose how AlphaNova alerts you about new messages and unread activity.
              </p>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Show in-app &amp; desktop alerts for new mail
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Display toast alerts whenever new messages arrive in your Inbox.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifications.desktopAlerts}
                  onChange={(e) =>
                    onUpdateSettings({
                      notifications: {
                        ...settings.notifications,
                        desktopAlerts: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Play notification sound on incoming mail
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Play a subtle chime when unmuted inbox threads receive replies.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifications.playSound}
                  onChange={(e) =>
                    onUpdateSettings({
                      notifications: {
                        ...settings.notifications,
                        playSound: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Notify only for Focused &amp; High-Priority mail
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Suppress alerts for automated digests and Other-tab messages.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifications.focusedOnly}
                  onChange={(e) =>
                    onUpdateSettings({
                      notifications: {
                        ...settings.notifications,
                        focusedOnly: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Show unread mail count badge in navigation rail
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Display the live numeric unread inbox count on the Mail module icon.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notifications.showUnreadBadge}
                  onChange={(e) =>
                    onUpdateSettings({
                      notifications: {
                        ...settings.notifications,
                        showUnreadBadge: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {/* Mobile Reset Defaults Footer */}
        <div className="md:hidden pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Saved automatically to your mailbox profile.
          </span>
          <button
            type="button"
            onClick={onResetSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
