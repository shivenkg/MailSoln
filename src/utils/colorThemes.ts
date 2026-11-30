import { AccentColorId, UserMailSettings } from '../types';

export interface ThemePreviewClasses {
  bgClass: string;
  surfaceClass: string;
  sidebarClass: string;
  borderClass: string;
  accentBgClass: string;
  accentSoftClass: string;
  accentBorderClass: string;
  textClass: string;
  mutedBgClass: string;
  textBarClass: string;
}

export interface ColorThemeDefinition {
  id: AccentColorId;
  label: string;
  shortLabel: string;
  description: string;
  category: 'accent' | 'surface';
  swatchClass: string;
  darkSwatchClass: string;
  lightPreview: ThemePreviewClasses;
  darkPreview: ThemePreviewClasses;
}

const DEFAULT_LIGHT_NEUTRALS = {
  bgClass: 'bg-white',
  surfaceClass: 'bg-slate-50',
  sidebarClass: 'bg-slate-100',
  borderClass: 'border-slate-200',
  textClass: 'text-slate-900',
  mutedBgClass: 'bg-slate-400',
  textBarClass: 'bg-slate-800',
};

const DEFAULT_DARK_NEUTRALS = {
  bgClass: 'bg-slate-950',
  surfaceClass: 'bg-slate-900',
  sidebarClass: 'bg-slate-800',
  borderClass: 'border-slate-700',
  textClass: 'text-slate-100',
  mutedBgClass: 'bg-slate-400',
  textBarClass: 'bg-slate-100',
};

export const COLOR_THEMES: ColorThemeDefinition[] = [
  {
    id: 'blue',
    label: 'Ocean Blue',
    shortLabel: 'Ocean Blue',
    description: 'Classic enterprise cobalt accent paired with crisp neutral slate surfaces.',
    category: 'accent',
    swatchClass: 'bg-blue-700',
    darkSwatchClass: 'bg-blue-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-blue-700',
      accentSoftClass: 'bg-blue-50',
      accentBorderClass: 'border-l-blue-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-blue-500',
      accentSoftClass: 'bg-blue-950',
      accentBorderClass: 'border-l-blue-400',
    },
  },
  {
    id: 'indigo',
    label: 'Royal Indigo',
    shortLabel: 'Indigo',
    description: 'Deep executive indigo highlights for high-focus technical workspaces.',
    category: 'accent',
    swatchClass: 'bg-indigo-700',
    darkSwatchClass: 'bg-indigo-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-indigo-700',
      accentSoftClass: 'bg-indigo-50',
      accentBorderClass: 'border-l-indigo-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-indigo-500',
      accentSoftClass: 'bg-indigo-950',
      accentBorderClass: 'border-l-indigo-400',
    },
  },
  {
    id: 'violet',
    label: 'Electric Violet',
    shortLabel: 'Violet',
    description: 'Modern luminous amethyst accent optimized for both light and dark UI.',
    category: 'accent',
    swatchClass: 'bg-violet-700',
    darkSwatchClass: 'bg-violet-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-violet-700',
      accentSoftClass: 'bg-violet-50',
      accentBorderClass: 'border-l-violet-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-violet-500',
      accentSoftClass: 'bg-violet-950',
      accentBorderClass: 'border-l-violet-400',
    },
  },
  {
    id: 'fuchsia',
    label: 'Orchid Fuchsia',
    shortLabel: 'Fuchsia',
    description: 'Expressive plum-magenta highlight for creative and product teams.',
    category: 'accent',
    swatchClass: 'bg-fuchsia-700',
    darkSwatchClass: 'bg-fuchsia-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-fuchsia-700',
      accentSoftClass: 'bg-fuchsia-50',
      accentBorderClass: 'border-l-fuchsia-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-fuchsia-500',
      accentSoftClass: 'bg-fuchsia-950',
      accentBorderClass: 'border-l-fuchsia-400',
    },
  },
  {
    id: 'rose',
    label: 'Crimson Rose',
    shortLabel: 'Rose',
    description: 'Refined rose-berry highlights with strong button contrast.',
    category: 'accent',
    swatchClass: 'bg-rose-700',
    darkSwatchClass: 'bg-rose-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-rose-700',
      accentSoftClass: 'bg-rose-50',
      accentBorderClass: 'border-l-rose-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-rose-500',
      accentSoftClass: 'bg-rose-950',
      accentBorderClass: 'border-l-rose-400',
    },
  },
  {
    id: 'crimson',
    label: 'Executive Crimson',
    shortLabel: 'Crimson',
    description: 'Bold security-operations crimson with luminous soft-red dark accents.',
    category: 'accent',
    swatchClass: 'bg-red-700',
    darkSwatchClass: 'bg-red-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-red-700',
      accentSoftClass: 'bg-red-50',
      accentBorderClass: 'border-l-red-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-red-500',
      accentSoftClass: 'bg-red-950',
      accentBorderClass: 'border-l-red-400',
    },
  },
  {
    id: 'orange',
    label: 'Sunset Tangerine',
    shortLabel: 'Tangerine',
    description: 'Energetic burnt-orange accent calibrated for readability in dark mode.',
    category: 'accent',
    swatchClass: 'bg-orange-700',
    darkSwatchClass: 'bg-orange-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-orange-700',
      accentSoftClass: 'bg-orange-50',
      accentBorderClass: 'border-l-orange-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-orange-500',
      accentSoftClass: 'bg-orange-950',
      accentBorderClass: 'border-l-orange-400',
    },
  },
  {
    id: 'amber',
    label: 'Warm Amber',
    shortLabel: 'Amber',
    description: 'Golden amber highlights ideal for high-contrast warm branding.',
    category: 'accent',
    swatchClass: 'bg-amber-700',
    darkSwatchClass: 'bg-amber-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-amber-700',
      accentSoftClass: 'bg-amber-50',
      accentBorderClass: 'border-l-amber-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-amber-500',
      accentSoftClass: 'bg-amber-950',
      accentBorderClass: 'border-l-amber-400',
    },
  },
  {
    id: 'lime',
    label: 'Botanical Lime',
    shortLabel: 'Lime',
    description: 'Fresh moss-lime accents on crisp light and deep dark slate canvases.',
    category: 'accent',
    swatchClass: 'bg-lime-700',
    darkSwatchClass: 'bg-lime-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-lime-700',
      accentSoftClass: 'bg-lime-50',
      accentBorderClass: 'border-l-lime-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-lime-500',
      accentSoftClass: 'bg-lime-950',
      accentBorderClass: 'border-l-lime-400',
    },
  },
  {
    id: 'emerald',
    label: 'Emerald',
    shortLabel: 'Emerald',
    description: 'Balanced enterprise emerald green for finance and governance teams.',
    category: 'accent',
    swatchClass: 'bg-emerald-700',
    darkSwatchClass: 'bg-emerald-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-emerald-700',
      accentSoftClass: 'bg-emerald-50',
      accentBorderClass: 'border-l-emerald-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-emerald-500',
      accentSoftClass: 'bg-emerald-950',
      accentBorderClass: 'border-l-emerald-400',
    },
  },
  {
    id: 'teal',
    label: 'Deep Teal',
    shortLabel: 'Teal',
    description: 'Calm ocean-teal accent engineered for long inbox triage sessions.',
    category: 'accent',
    swatchClass: 'bg-teal-700',
    darkSwatchClass: 'bg-teal-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-teal-700',
      accentSoftClass: 'bg-teal-50',
      accentBorderClass: 'border-l-teal-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-teal-500',
      accentSoftClass: 'bg-teal-950',
      accentBorderClass: 'border-l-teal-400',
    },
  },
  {
    id: 'cyan',
    label: 'Arctic Cyan',
    shortLabel: 'Cyan',
    description: 'Crisp glacier cyan highlights with high-clarity dark mode contrast.',
    category: 'accent',
    swatchClass: 'bg-cyan-700',
    darkSwatchClass: 'bg-cyan-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-cyan-700',
      accentSoftClass: 'bg-cyan-50',
      accentBorderClass: 'border-l-cyan-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-cyan-500',
      accentSoftClass: 'bg-cyan-950',
      accentBorderClass: 'border-l-cyan-400',
    },
  },
  {
    id: 'sky',
    label: 'Azure Sky',
    shortLabel: 'Sky',
    description: 'Airy cerulean accents for clean, modern day-to-night mail workflows.',
    category: 'accent',
    swatchClass: 'bg-sky-700',
    darkSwatchClass: 'bg-sky-400',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-sky-700',
      accentSoftClass: 'bg-sky-50',
      accentBorderClass: 'border-l-sky-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-sky-500',
      accentSoftClass: 'bg-sky-950',
      accentBorderClass: 'border-l-sky-400',
    },
  },
  {
    id: 'slate',
    label: 'Graphite Monochrome',
    shortLabel: 'Graphite',
    description: 'Minimalist neutral monochrome palette with distraction-free contrast.',
    category: 'accent',
    swatchClass: 'bg-slate-700',
    darkSwatchClass: 'bg-slate-300',
    lightPreview: {
      ...DEFAULT_LIGHT_NEUTRALS,
      accentBgClass: 'bg-slate-700',
      accentSoftClass: 'bg-slate-100',
      accentBorderClass: 'border-l-slate-700',
    },
    darkPreview: {
      ...DEFAULT_DARK_NEUTRALS,
      accentBgClass: 'bg-slate-400',
      accentSoftClass: 'bg-slate-800',
      accentBorderClass: 'border-l-slate-300',
    },
  },
  // Full Surface Themes (remap both accent AND light/dark neutral surfaces)
  {
    id: 'midnight',
    label: 'Midnight Sapphire',
    shortLabel: 'Midnight',
    description: 'Full-surface cool porcelain light mode & deep sapphire-obsidian dark mode.',
    category: 'surface',
    swatchClass: 'bg-[#1d39d8]',
    darkSwatchClass: 'bg-[#7da2ff]',
    lightPreview: {
      bgClass: 'bg-white',
      surfaceClass: 'bg-[#f4f6fc]',
      sidebarClass: 'bg-[#e9eef9]',
      borderClass: 'border-[#d5ddf0]',
      accentBgClass: 'bg-[#1d39d8]',
      accentSoftClass: 'bg-[#eff4ff]',
      accentBorderClass: 'border-l-[#1d39d8]',
      textClass: 'text-[#0f172a]',
      mutedBgClass: 'bg-[#64748b]',
      textBarClass: 'bg-[#0f172a]',
    },
    darkPreview: {
      bgClass: 'bg-[#090c18]',
      surfaceClass: 'bg-[#12172a]',
      sidebarClass: 'bg-[#1c233b]',
      borderClass: 'border-[#2a3352]',
      accentBgClass: 'bg-[#557eff]',
      accentSoftClass: 'bg-[#141c54]',
      accentBorderClass: 'border-l-[#7da2ff]',
      textClass: 'text-[#f1f5f9]',
      mutedBgClass: 'bg-[#94a3b8]',
      textBarClass: 'bg-[#f1f5f9]',
    },
  },
  {
    id: 'nord',
    label: 'Nordic Frost',
    shortLabel: 'Nordic Frost',
    description: 'Full-surface glacial snow light mode & authentic Nord polar-night dark mode.',
    category: 'surface',
    swatchClass: 'bg-[#3d7591]',
    darkSwatchClass: 'bg-[#88c0d0]',
    lightPreview: {
      bgClass: 'bg-white',
      surfaceClass: 'bg-[#f5f8fa]',
      sidebarClass: 'bg-[#eceff4]',
      borderClass: 'border-[#d8dee9]',
      accentBgClass: 'bg-[#335f77]',
      accentSoftClass: 'bg-[#eef7fa]',
      accentBorderClass: 'border-l-[#335f77]',
      textClass: 'text-[#2e3440]',
      mutedBgClass: 'bg-[#6c7a91]',
      textBarClass: 'bg-[#2e3440]',
    },
    darkPreview: {
      bgClass: 'bg-[#242933]',
      surfaceClass: 'bg-[#2e3440]',
      sidebarClass: 'bg-[#3b4252]',
      borderClass: 'border-[#434c5e]',
      accentBgClass: 'bg-[#5e81ac]',
      accentSoftClass: 'bg-[#162934]',
      accentBorderClass: 'border-l-[#88c0d0]',
      textClass: 'text-[#eceff4]',
      mutedBgClass: 'bg-[#aeb8c9]',
      textBarClass: 'bg-[#eceff4]',
    },
  },
  {
    id: 'sandstone',
    label: 'Warm Sandstone',
    shortLabel: 'Sandstone',
    description: 'Full-surface warm ivory paper light mode & rich espresso-charcoal dark mode.',
    category: 'surface',
    swatchClass: 'bg-[#ad5c16]',
    darkSwatchClass: 'bg-[#efb062]',
    lightPreview: {
      bgClass: 'bg-[#fffdfa]',
      surfaceClass: 'bg-[#faf8f5]',
      sidebarClass: 'bg-[#f4efe8]',
      borderClass: 'border-[#e7dfd4]',
      accentBgClass: 'bg-[#8e4614]',
      accentSoftClass: 'bg-[#fdf8ef]',
      accentBorderClass: 'border-l-[#8e4614]',
      textClass: 'text-[#29211a]',
      mutedBgClass: 'bg-[#8b7a68]',
      textBarClass: 'bg-[#29211a]',
    },
    darkPreview: {
      bgClass: 'bg-[#161310]',
      surfaceClass: 'bg-[#211d19]',
      sidebarClass: 'bg-[#322c26]',
      borderClass: 'border-[#443d36]',
      accentBgClass: 'bg-[#c87620]',
      accentSoftClass: 'bg-[#361708]',
      accentBorderClass: 'border-l-[#efb062]',
      textClass: 'text-[#f5efe8]',
      mutedBgClass: 'bg-[#b5a898]',
      textBarClass: 'bg-[#f5efe8]',
    },
  },
  {
    id: 'forest',
    label: 'Evergreen Pine',
    shortLabel: 'Evergreen',
    description: 'Full-surface botanical mist light mode & deep pine-charcoal dark mode.',
    category: 'surface',
    swatchClass: 'bg-[#1c7149]',
    darkSwatchClass: 'bg-[#5bc28f]',
    lightPreview: {
      bgClass: 'bg-white',
      surfaceClass: 'bg-[#f4f8f5]',
      sidebarClass: 'bg-[#e9f1ec]',
      borderClass: 'border-[#d4e2d9]',
      accentBgClass: 'bg-[#175a3c]',
      accentSoftClass: 'bg-[#eef8f2]',
      accentBorderClass: 'border-l-[#175a3c]',
      textClass: 'text-[#0f241a]',
      mutedBgClass: 'bg-[#5c786a]',
      textBarClass: 'bg-[#0f241a]',
    },
    darkPreview: {
      bgClass: 'bg-[#0a120e]',
      surfaceClass: 'bg-[#121e18]',
      sidebarClass: 'bg-[#1d2d25]',
      borderClass: 'border-[#293e34]',
      accentBgClass: 'bg-[#288d5d]',
      accentSoftClass: 'bg-[#092117]',
      accentBorderClass: 'border-l-[#5bc28f]',
      textClass: 'text-[#ebf5ef]',
      mutedBgClass: 'bg-[#8ea89a]',
      textBarClass: 'bg-[#ebf5ef]',
    },
  },
];

export const COLOR_THEME_MAP: Record<AccentColorId, ColorThemeDefinition> = COLOR_THEMES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AccentColorId, ColorThemeDefinition>
);

export function isValidColorThemeId(value: unknown): value is AccentColorId {
  return typeof value === 'string' && value in COLOR_THEME_MAP;
}

export function getColorThemeById(id: AccentColorId): ColorThemeDefinition {
  return COLOR_THEME_MAP[id] ?? COLOR_THEMES[0];
}

export function resolveActiveAccentTheme(
  settings: Pick<UserMailSettings, 'accentColor' | 'lightAccentColor' | 'darkAccentColor'>,
  isDarkActive: boolean
): AccentColorId {
  const candidate = isDarkActive
    ? settings.darkAccentColor ?? settings.accentColor
    : settings.lightAccentColor ?? settings.accentColor;
  return isValidColorThemeId(candidate) ? candidate : 'blue';
}
