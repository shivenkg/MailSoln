import {
  Check,
  Monitor,
  Moon,
  Palette,
  PanelBottom,
  PanelRight,
  RotateCcw,
  Rows3,
  Sun,
} from 'lucide-react';
import {
  AccentColorId,
  AutoMarkReadMode,
  MailDensity,
  ReadingPanePosition,
  ThemeMode,
  UserMailSettings,
} from '../types';

export const DEFAULT_USER_MAIL_SETTINGS: UserMailSettings = {
  readingPanePosition: 'right',
  accentColor: 'blue',
  density: 'comfortable',
  showSnippets: true,
  showQuickViewHover: true,
  newestMessagesFirst: false,
  autoMarkReadMode: 'immediate',
  defaultReplyMode: 'reply',
  undoSendSeconds: 5,
  autoIncludeSignature: true,
};

const ACCENT_PALETTES: Array<{
  id: AccentColorId;
  label: string;
  swatchHex: string;
}> = [
  { id: 'blue', label: 'Ocean Blue', swatchHex: '#1d4ed8' },
  { id: 'indigo', label: 'Indigo', swatchHex: '#4338ca' },
  { id: 'emerald', label: 'Emerald', swatchHex: '#047857' },
  { id: 'teal', label: 'Teal', swatchHex: '#0f766e' },
  { id: 'amber', label: 'Amber', swatchHex: '#b45309' },
  { id: 'rose', label: 'Rose', swatchHex: '#be123c' },
  { id: 'slate', label: 'Graphite', swatchHex: '#334155' },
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
  onChangeThemeMode: (mode: ThemeMode) => void;
  onUpdateSettings: (patch: Partial<UserMailSettings>) => void;
  onResetSettings: () => void;
}

export function MailSettingsPanel({
  settings,
  themeMode,
  onChangeThemeMode,
  onUpdateSettings,
  onResetSettings,
}: MailSettingsPanelProps) {
  return (
    <div className="flex-1 overflow-y-auto p-5 space-y-6">
      {/* Reading Pane Layout */}
      <section className="space-y-3">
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

                {/* Crisp Wireframe Preview */}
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

      {/* Theme & Accent Colors */}
      <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-950 dark:text-white inline-flex items-center gap-2">
            <Palette className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            Theme &amp; Accent Color
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Personalize light/dark appearance and primary interactive highlights across AlphaNova.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Accent Palette
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PALETTES.map((palette) => {
                const active = settings.accentColor === palette.id;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => onUpdateSettings({ accentColor: palette.id })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 text-slate-950 dark:border-blue-400 dark:bg-blue-950/50 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                    title={`Use ${palette.label} accent color`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: palette.swatchHex }}
                      aria-hidden="true"
                    >
                      {active && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                    </span>
                    <span>{palette.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Message List & Conversation Display */}
      <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
            Message List &amp; Reading Display
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Adjust thread density, preview visibility, and message ordering.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5">
            <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
              Row Density
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'comfortable', label: 'Comfortable', note: 'Spacious 3-line rows' },
                  { id: 'compact', label: 'Compact', note: 'High-density scanning' },
                ] as Array<{ id: MailDensity; label: string; note: string }>
              ).map((item) => {
                const active = settings.density === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateSettings({ density: item.id })}
                    className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-semibold">{item.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5">
            <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
              Conversation Message Order
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ newestMessagesFirst: false })}
                className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                  !settings.newestMessagesFirst
                    ? 'border-blue-600 bg-blue-50/70 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-semibold">Oldest First</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Chronological top-to-bottom
                </div>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ newestMessagesFirst: true })}
                className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                  settings.newestMessagesFirst
                    ? 'border-blue-600 bg-blue-50/70 text-blue-800 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xs font-semibold">Newest First</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Latest reply pinned on top
                </div>
              </button>
            </div>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
          <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Show message preview snippets
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Display the first line of the latest message under each subject in the thread list.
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
                Preview sender, subject, and opening lines when hovering over rows in the thread list.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showQuickViewHover}
              onChange={(e) => onUpdateSettings({ showQuickViewHover: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 px-4 py-3 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Auto-append default HTML signature
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Automatically attach your default signature whenever opening a new compose window.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoIncludeSignature}
              onChange={(e) => onUpdateSettings({ autoIncludeSignature: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
            />
          </label>
        </div>
      </section>

      {/* Mailbox & Sending Behavior */}
      <section className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
            Mailbox &amp; Composing Behavior
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Configure read-state automation, reply defaults, and undo-send grace periods.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="mail-setting-auto-read"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Mark as Read
            </label>
            <select
              id="mail-setting-auto-read"
              value={settings.autoMarkReadMode}
              onChange={(e) =>
                onUpdateSettings({ autoMarkReadMode: e.target.value as AutoMarkReadMode })
              }
              className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value="immediate">Immediately on select</option>
              <option value="after_2s">After viewing for 2 seconds</option>
              <option value="manual">Manual only (keep unread)</option>
            </select>
          </div>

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
              className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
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
              Undo Send Window
            </label>
            <select
              id="mail-setting-undo-send"
              value={settings.undoSendSeconds}
              onChange={(e) =>
                onUpdateSettings({
                  undoSendSeconds: Number(e.target.value) as 0 | 5 | 10 | 20,
                })
              }
              className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
            >
              <option value={0}>Disabled (send immediately)</option>
              <option value={5}>5 seconds</option>
              <option value={10}>10 seconds</option>
              <option value={20}>20 seconds</option>
            </select>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Changes apply immediately and are saved to your mailbox profile.
          </p>
          <button
            type="button"
            onClick={onResetSettings}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>
      </section>
    </div>
  );
}
