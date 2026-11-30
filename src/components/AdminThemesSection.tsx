import { useMemo, useState } from 'react';
import {
  Check,
  CopyCheck,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  AccentColorId,
  MailboxUserRole,
  Tenant,
  TenantThemeConfig,
  ThemeMode,
} from '../types';
import {
  COLOR_THEMES,
  ColorThemeDefinition,
  ThemePreviewClasses,
  getColorThemeById,
} from '../utils/colorThemes';

interface AdminThemesSectionProps {
  tenant: Tenant;
  currentUserRole: MailboxUserRole;
  themeMode: ThemeMode;
  activeLightTheme: AccentColorId;
  activeDarkTheme: AccentColorId;
  onChangeThemeMode: (mode: ThemeMode) => void;
  onApplyColorTheme: (target: 'light' | 'dark' | 'both', themeId: AccentColorId) => void;
  onSaveTenantThemeConfig: (tenantId: string, config: TenantThemeConfig) => void;
  onNotify: (message: string) => void;
}

function MiniWorkspacePreview({
  palette,
  modeLabel,
}: {
  palette: ThemePreviewClasses;
  modeLabel: 'Light' | 'Dark';
}) {
  return (
    <div
      className={`rounded-md overflow-hidden border text-[10px] leading-tight select-none ${palette.bgClass} ${palette.borderClass} ${palette.textClass}`}
    >
      {/* Top Bar */}
      <div
        className={`flex items-center justify-between px-2 py-1 border-b ${palette.surfaceClass} ${palette.borderClass}`}
      >
        <div className="flex items-center gap-1">
          <span className={`w-2 h-2 rounded-full ${palette.accentBgClass}`} />
          <span className={`font-semibold tracking-tight ${palette.textClass}`}>
            {modeLabel}
          </span>
        </div>
        <span
          className={`px-1.5 py-0.5 rounded text-[8px] font-semibold text-white ${palette.accentBgClass}`}
        >
          Action
        </span>
      </div>

      {/* Body Split */}
      <div className="grid grid-cols-12 h-14">
        <div
          className={`col-span-4 p-1.5 space-y-1 border-r ${palette.sidebarClass} ${palette.borderClass}`}
        >
          <div
            className={`h-2 rounded-sm border-l-2 ${palette.accentSoftClass} ${palette.accentBorderClass}`}
          />
          <div className={`h-1.5 w-4/5 rounded-sm opacity-60 ${palette.mutedBgClass}`} />
          <div className={`h-1.5 w-3/5 rounded-sm opacity-40 ${palette.mutedBgClass}`} />
        </div>
        <div className="col-span-8 p-1.5 space-y-1.5">
          <div className={`h-2 w-3/4 rounded-sm opacity-85 ${palette.textBarClass}`} />
          <div className={`h-1.5 w-full rounded-sm opacity-45 ${palette.mutedBgClass}`} />
          <div className="flex items-center gap-1 pt-0.5">
            <span className={`h-2 w-7 rounded-sm ${palette.accentBgClass}`} />
            <span
              className={`h-2 w-9 rounded-sm border ${palette.borderClass} ${palette.surfaceClass}`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminThemesSection({
  tenant,
  currentUserRole,
  themeMode,
  activeLightTheme,
  activeDarkTheme,
  onChangeThemeMode,
  onApplyColorTheme,
  onSaveTenantThemeConfig,
  onNotify,
}: AdminThemesSectionProps) {
  const [editingModeTab, setEditingModeTab] = useState<'light' | 'dark'>(() =>
    themeMode === 'dark' ? 'dark' : 'light'
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'accent' | 'surface'>('all');
  const [allowUserOverride, setAllowUserOverride] = useState<boolean>(
    tenant.themeConfig?.allowUserOverride ?? true
  );

  const canManageTenantTheme =
    currentUserRole === 'Super Admin' || currentUserRole === 'Tenant Admin';

  const filteredThemes = useMemo(() => {
    if (categoryFilter === 'all') return COLOR_THEMES;
    return COLOR_THEMES.filter((t) => t.category === categoryFilter);
  }, [categoryFilter]);

  const lightThemeDef = getColorThemeById(activeLightTheme);
  const darkThemeDef = getColorThemeById(activeDarkTheme);

  const handleSelectThemeCard = (theme: ColorThemeDefinition) => {
    onApplyColorTheme(editingModeTab, theme.id);
    if (editingModeTab === 'light' && themeMode === 'dark') {
      onChangeThemeMode('light');
    } else if (editingModeTab === 'dark' && themeMode === 'light') {
      onChangeThemeMode('dark');
    }
    onNotify(
      `Applied "${theme.label}" for ${editingModeTab === 'light' ? 'Light Mode' : 'Dark Mode'}.`
    );
  };

  const handleApplyToBoth = (theme: ColorThemeDefinition) => {
    onApplyColorTheme('both', theme.id);
    onNotify(`Applied "${theme.label}" across both Light and Dark modes.`);
  };

  const handleResetDefaults = () => {
    onApplyColorTheme('both', 'blue');
    onChangeThemeMode('system');
    onNotify('Reset Light and Dark color themes to Ocean Blue (Default).');
  };

  const handleSaveTenantBranding = () => {
    if (!canManageTenantTheme) {
      onNotify('Only Super Admins and Tenant Admins can publish tenant theme defaults.');
      return;
    }
    onSaveTenantThemeConfig(tenant.id, {
      defaultMode: themeMode,
      lightTheme: activeLightTheme,
      darkTheme: activeDarkTheme,
      allowUserOverride,
    });
  };

  const accentCount = COLOR_THEMES.filter((t) => t.category === 'accent').length;
  const surfaceCount = COLOR_THEMES.filter((t) => t.category === 'surface').length;

  return (
    <div className="space-y-6">
      {/* Top Overview & Active Pairing Bar */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <Palette className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                Color Themes &amp; Mode Appearance
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
              Configure independent Light Mode and Dark Mode color palettes for{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {tenant.name}
              </span>
              . Choose from {accentCount} calibrated accent themes and {surfaceCount} full-surface
              studio themes with live preview.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
            <button
              type="button"
              onClick={handleSaveTenantBranding}
              disabled={!canManageTenantTheme}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save Tenant Theme Policy
            </button>
          </div>
        </div>

        {/* Mode Switcher + Active Light/Dark Pairing Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          {/* Live Workspace Mode */}
          <div className="lg:col-span-4 space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Active Workspace Color Mode
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                  { id: 'system', label: 'System', icon: Monitor },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = themeMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onChangeThemeMode(m.id);
                      if (m.id === 'light' || m.id === 'dark') {
                        setEditingModeTab(m.id);
                      }
                    }}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-700 bg-blue-50 text-blue-800 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 pt-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={allowUserOverride}
                onChange={(e) => setAllowUserOverride(e.target.checked)}
                disabled={!canManageTenantTheme}
                className="rounded border-slate-300 dark:border-slate-700 text-blue-700 focus:ring-blue-600"
              />
              <span>Allow mailbox users to customize personal accent in Settings</span>
            </label>
          </div>

          {/* Active Light Mode Theme Card */}
          <button
            type="button"
            onClick={() => {
              setEditingModeTab('light');
              if (themeMode === 'dark') onChangeThemeMode('light');
            }}
            className={`lg:col-span-4 text-left rounded-lg border p-3 transition-colors cursor-pointer ${
              editingModeTab === 'light'
                ? 'border-blue-700 dark:border-blue-400 bg-blue-50/40 dark:bg-blue-950/30 ring-1 ring-blue-700/20'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                Light Mode Theme
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                <span
                  className={`w-2.5 h-2.5 rounded-full border border-black/10 ${lightThemeDef.swatchClass}`}
                />
                {lightThemeDef.label}
              </span>
            </div>
            <MiniWorkspacePreview palette={lightThemeDef.lightPreview} modeLabel="Light" />
          </button>

          {/* Active Dark Mode Theme Card */}
          <button
            type="button"
            onClick={() => {
              setEditingModeTab('dark');
              if (themeMode === 'light') onChangeThemeMode('dark');
            }}
            className={`lg:col-span-4 text-left rounded-lg border p-3 transition-colors cursor-pointer ${
              editingModeTab === 'dark'
                ? 'border-blue-700 dark:border-blue-400 bg-blue-50/40 dark:bg-blue-950/30 ring-1 ring-blue-700/20'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <Moon className="w-3.5 h-3.5 text-indigo-400" />
                Dark Mode Theme
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                <span
                  className={`w-2.5 h-2.5 rounded-full border border-white/15 ${darkThemeDef.darkSwatchClass}`}
                />
                {darkThemeDef.label}
              </span>
            </div>
            <MiniWorkspacePreview palette={darkThemeDef.darkPreview} modeLabel="Dark" />
          </button>
        </div>

        {tenant.themeConfig?.updatedAt && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              Published tenant policy: Light ={' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {getColorThemeById(tenant.themeConfig.lightTheme).label}
              </strong>
              , Dark ={' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {getColorThemeById(tenant.themeConfig.darkTheme).label}
              </strong>{' '}
              (Default mode: <span className="capitalize">{tenant.themeConfig.defaultMode}</span>) ·
              Last updated {tenant.themeConfig.updatedAt}
              {tenant.themeConfig.updatedBy ? ` by ${tenant.themeConfig.updatedBy}` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Mode Target Selector + Category Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => {
              setEditingModeTab('light');
              if (themeMode === 'dark') onChangeThemeMode('light');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              editingModeTab === 'light'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Configure Light Mode ({lightThemeDef.shortLabel})
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingModeTab('dark');
              if (themeMode === 'light') onChangeThemeMode('dark');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              editingModeTab === 'dark'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Configure Dark Mode ({darkThemeDef.shortLabel})
          </button>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-1 text-xs">
          {(
            [
              { id: 'all', label: `All Themes (${COLOR_THEMES.length})` },
              { id: 'accent', label: `Accent Palettes (${accentCount})` },
              { id: 'surface', label: `Full Surface Themes (${surfaceCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id)}
              className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer ${
                categoryFilter === f.id
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Theme Gallery Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredThemes.map((theme) => {
          const isSelectedForEditingMode =
            editingModeTab === 'light'
              ? activeLightTheme === theme.id
              : activeDarkTheme === theme.id;
          const isLightSelected = activeLightTheme === theme.id;
          const isDarkSelected = activeDarkTheme === theme.id;
          const previewPalette =
            editingModeTab === 'light' ? theme.lightPreview : theme.darkPreview;

          return (
            <div
              key={theme.id}
              className={`rounded-lg border p-4 flex flex-col justify-between gap-3 transition-all bg-white dark:bg-slate-950 ${
                isSelectedForEditingMode
                  ? 'border-blue-700 dark:border-blue-400 ring-2 ring-blue-700/15 dark:ring-blue-400/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="space-y-3">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative flex items-center shrink-0">
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border border-black/10 dark:border-white/15 ${
                          editingModeTab === 'light' ? theme.swatchClass : theme.darkSwatchClass
                        }`}
                      >
                        {isSelectedForEditingMode && (
                          <Check className="w-3 h-3 text-white stroke-[3] drop-shadow" />
                        )}
                      </span>
                      <span
                        className={`-ml-1.5 w-3 h-3 rounded-full border border-white dark:border-slate-950 ${
                          editingModeTab === 'light' ? theme.darkSwatchClass : theme.swatchClass
                        }`}
                        title={
                          editingModeTab === 'light'
                            ? 'Dark mode companion tone'
                            : 'Light mode companion tone'
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-950 dark:text-white truncate">
                        {theme.label}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-0.5 uppercase tracking-wide font-semibold">
                          {theme.category === 'surface' ? (
                            <>
                              <Sparkles className="w-2.5 h-2.5 text-blue-600 dark:text-blue-400" />
                              Full Surface
                            </>
                          ) : (
                            'Accent Theme'
                          )}
                        </span>
                        {(isLightSelected || isDarkSelected) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-blue-700 dark:text-blue-400">
                              {isLightSelected && isDarkSelected
                                ? 'Active (Light & Dark)'
                                : isLightSelected
                                  ? 'Active (Light)'
                                  : 'Active (Dark)'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Mini Preview for selected mode */}
                <MiniWorkspacePreview
                  palette={previewPalette}
                  modeLabel={editingModeTab === 'light' ? 'Light' : 'Dark'}
                />

                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {theme.description}
                </p>
              </div>

              {/* Action Footer */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => handleSelectThemeCard(theme)}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    isSelectedForEditingMode
                      ? 'bg-blue-700 text-white'
                      : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {editingModeTab === 'light' ? (
                    <Sun className="w-3.5 h-3.5" />
                  ) : (
                    <Moon className="w-3.5 h-3.5" />
                  )}
                  {isSelectedForEditingMode
                    ? `Selected (${editingModeTab === 'light' ? 'Light' : 'Dark'})`
                    : `Use for ${editingModeTab === 'light' ? 'Light' : 'Dark'}`}
                </button>

                <button
                  type="button"
                  onClick={() => handleApplyToBoth(theme)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap cursor-pointer"
                  title={`Apply ${theme.label} to both Light and Dark modes`}
                >
                  <CopyCheck className="w-3.5 h-3.5" />
                  Both
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
