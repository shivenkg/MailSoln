import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BellRing,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  Clock,
  Compass,
  Download,
  FileCode2,
  LogIn,
  LogOut,
  Mail,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Moon,
  Palette,
  PenSquare,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import {
  AuthenticatedMailboxUser,
  AuthProvider,
  AuthStatusResponse,
  AutoArchiveRule,
  CalendarEvent,
  CalendarSource,
  ComposeDraft,
  Contact,
  DeviceWipeScope,
  DnsAccessLevel,
  DomainFeatureKey,
  DomainWhiteLabelConfig,
  EmailSignature,
  EmailTemplate,
  EmailThread,
  FolderId,
  JournalCopyEntry,
  JournalingConfig,
  LandingPageCompanyConfig,
  MailboxDlpPolicy,
  MailboxExportFormat,
  MailboxExportJob,
  MailboxExportScope,
  MailboxUserRole,
  MailRule,
  AccentColorId,
  MailSyncState,
  ManagedUser,
  MessageReadReceipt,
  MessageTraceEntry,
  MobileDevice,
  QuotaAlertEvent,
  QuotaAlertingConfig,
  QuotaThresholdLevel,
  ResourceMailbox,
  RetentionPolicy,
  SaasLicenseConfig,
  SearchIndexState,
  SmartFolder,
  TaskItem,
  Tenant,
  TenantThemeConfig,
  ThemeMode,
  UserMailSettings,
  UserRbacPolicy,
  WorkspaceSection,
} from './types';
import {
  CURRENT_USER,
  INITIAL_AUTO_ARCHIVE_RULES,
  INITIAL_CALENDAR_EVENTS,
  INITIAL_CALENDAR_SOURCES,
  INITIAL_CONTACTS,
  INITIAL_CUSTOM_FOLDERS,
  INITIAL_LABELS,
  INITIAL_MOBILE_DEVICES,
  INITIAL_RULES,
  INITIAL_SIGNATURES,
  INITIAL_SMART_FOLDERS,
  INITIAL_TASK_CATEGORIES,
  INITIAL_TASKS,
  INITIAL_TEMPLATES,
  INITIAL_TENANTS,
  INITIAL_THREADS,
} from './data/seedData';
import { buildSearchIndex } from './utils/searchIndex';
import { runAutoArchiveSweep } from './utils/autoArchiveEngine';
import { runSmartFolderAutoClassification } from './utils/smartFolders';
import { buildMailboxExportArtifact, filterThreadsForExport } from './utils/mailboxExport';
import { getEffectiveMailboxDlpPolicy } from './utils/mailboxDlp';
import {
  calculateEstimatedMonthlySpend,
  getEffectiveSaasLicense,
} from './utils/saasEngine';
import {
  BRAND_LOGO_PRESETS,
  buildBrandLogoSvg,
  extractDomainFromEmail,
  getEffectiveDomainWhiteLabel,
  loadLandingCompanyConfig,
  resolveMailboxWhiteLabelByEmail,
  saveDomainWhiteLabelToStorage,
  saveLandingCompanyConfig,
} from './utils/whiteLabelEngine';
import { getDefaultPermissionsForRole } from './utils/userRbac';
import {
  cycleMessageReadReceiptStatus,
  getSeedReceipts,
  pollReadReceiptBackend,
  registerReadReceiptTracking,
  removeReadReceiptTracking,
  resetReadReceiptBackend,
  simulateRecipientReadReceipt,
} from './utils/readReceiptService';
import { validateExternalHttpsUrl } from './utils/authProviderValidation';
import {
  fetchAuthStatus,
  logoutFromMailbox,
  provisionDirectoryUser,
  resetUserDefaultPassword,
  switchMailboxAsSuperAdmin,
  updateDirectoryUserRbac,
  type AuthSessionResult,
} from './utils/authClient';
import { clearQuickCategoryCache } from './utils/quickCategoryClient';
import { clearThreadSummaryCache } from './utils/threadSummaryClient';
import { getColorThemeById, resolveActiveAccentTheme } from './utils/colorThemes';
import {
  HeaderSyncStatus,
  OfflineMailboxCacheStats,
  cacheMailboxThreadsOffline,
  loadCachedMailboxThreads,
  registerMailboxServiceWorker,
} from './utils/offlineMailboxSync';
import { Avatar } from './components/Avatar';
import { buildMailboxAvatar, inferGenderFromName } from './utils/userAvatar';
import { MailboxAuthScreen } from './components/MailboxAuthScreen';
import { ProductLandingPage } from './components/ProductLandingPage';
import { OnboardingTour } from './components/OnboardingTour';
import { MailView } from './components/MailView';
import { ComposeModal } from './components/ComposeModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner, SyncStatusIndicator } from './components/SyncStatusIndicator';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import {
  DEFAULT_USER_MAIL_SETTINGS,
  mergeUserMailSettings,
} from './components/MailSettingsPanel';
import { useAdaptiveWindowSize } from './hooks/useAdaptiveWindowSize';
import { CalendarView } from './components/CalendarView';
import { ContactsView } from './components/ContactsView';
import { TasksView } from './components/TasksView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { NewAuthProviderInput } from './components/AuthProvidersSection';
import { BlueprintView } from './components/BlueprintView';
import { NativeAppsStudioView } from './components/NativeAppsStudioView';

interface PendingUndoSend {
  threadId: string;
  draft: ComposeDraft;
  secondsLeft: number;
}

const SECTION_META: Record<
  WorkspaceSection,
  { label: string; breadcrumb: string; description: string; icon: typeof Mail }
> = {
  mail: {
    label: 'Mail',
    breadcrumb: 'Webmail',
    description: 'Inbox, Threads & AI Summary',
    icon: Mail,
  },
  calendar: {
    label: 'Calendar',
    breadcrumb: 'Calendar & Rooms',
    description: 'Schedules & Room Booking',
    icon: CalendarIcon,
  },
  contacts: {
    label: 'Contacts',
    breadcrumb: 'Directory & GAL',
    description: 'Global Address Directory',
    icon: Users,
  },
  tasks: {
    label: 'Tasks',
    breadcrumb: 'Tasks',
    description: 'Action Items & Sub-tasks',
    icon: CheckSquare,
  },
  native_apps: {
    label: 'Native Apps',
    breadcrumb: 'Windows Express & Android Native',
    description: 'Outlook Express & Android Mail',
    icon: Monitor,
  },
  admin: {
    label: 'Admin',
    breadcrumb: 'Enterprise Admin Console',
    description: 'SaaS Engine, RBAC & DLP',
    icon: Shield,
  },
  blueprint: {
    label: 'Blueprint',
    breadcrumb: 'Architecture & PRD',
    description: 'System Architecture Spec',
    icon: BookOpen,
  },
};

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatUtcTimestamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

let uniqueIdSeq = 0;
function createUniqueId(prefix: string): string {
  uniqueIdSeq = (uniqueIdSeq + 1) % 1_000_000;
  return `${prefix}-${Date.now()}-${uniqueIdSeq.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const THEME_STORAGE_KEY = 'alphanova.theme';
const MAIL_SETTINGS_STORAGE_KEY = 'alphanova.userMailSettings.v1';
const ONBOARDING_STORAGE_KEY = 'alphanova.onboardingCompleted.v1';

function hasCompletedOnboarding(email: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return Boolean(parsed && parsed[email.trim().toLowerCase()]);
  } catch {
    return false;
  }
}

function markOnboardingCompleted(email: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    parsed[email.trim().toLowerCase()] = true;
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function loadSavedThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    return 'system';
  } catch {
    return 'system';
  }
}

function loadSavedMailSettings(): UserMailSettings {
  if (typeof window === 'undefined') return mergeUserMailSettings();
  try {
    const raw = window.localStorage.getItem(MAIL_SETTINGS_STORAGE_KEY);
    if (!raw) return mergeUserMailSettings();
    const parsed = JSON.parse(raw) as Partial<UserMailSettings>;
    return mergeUserMailSettings(parsed);
  } catch {
    return mergeUserMailSettings();
  }
}

const PRODUCT_LANDING_STORAGE_KEY = 'alphanova.showProductLandingPage.v1';

function loadSavedShowProductLanding(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(PRODUCT_LANDING_STORAGE_KEY);
    if (saved === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

function saveShowProductLanding(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRODUCT_LANDING_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export default function App() {
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthenticatedMailboxUser | null>(null);
  const [superAdminOriginUser, setSuperAdminOriginUser] =
    useState<AuthenticatedMailboxUser | null>(null);
  const [showQuickMailboxSwitcher, setShowQuickMailboxSwitcher] = useState(false);
  const [mailboxSwitcherSearch, setMailboxSwitcherSearch] = useState('');
  const [switchingMailboxEmail, setSwitchingMailboxEmail] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingAuthStatus, setLoadingAuthStatus] = useState(true);
  const [authStatusError, setAuthStatusError] = useState<string | null>(null);
  const [signedOutNotice, setSignedOutNotice] = useState<string | null>(null);
  const [showOnboardingTour, setShowOnboardingTour] = useState(false);
  const [showProductLandingForCustomers, setShowProductLandingForCustomers] = useState<boolean>(
    loadSavedShowProductLanding
  );
  const [forceDirectLoginView, setForceDirectLoginView] = useState<boolean>(false);
  const [landingCompanyConfig, setLandingCompanyConfig] = useState<LandingPageCompanyConfig>(
    loadLandingCompanyConfig
  );
  const [showDomainWhiteLabelModal, setShowDomainWhiteLabelModal] = useState<boolean>(false);
  const [modalWlBrandName, setModalWlBrandName] = useState<string>('');
  const [modalWlCompanyName, setModalWlCompanyName] = useState<string>('');
  const [modalWlLogoUrl, setModalWlLogoUrl] = useState<string>('');
  const [modalWlTagline, setModalWlTagline] = useState<string>('');
  const [modalWlEnabled, setModalWlEnabled] = useState<boolean>(true);

  const activeUser: AuthenticatedMailboxUser = authenticatedUser ?? {
    ...CURRENT_USER,
    tenantId: INITIAL_TENANTS[0].id,
    role: 'Super Admin',
    authMethod: 'Password',
    sessionStartedAt: '',
  };

  const isCurrentUserSuperAdmin = activeUser.role === 'Super Admin';
  const canManageArchiveAndExport =
    activeUser.role === 'Super Admin' || activeUser.role === 'Tenant Admin';
  const canUseFloatingNavRail = canManageArchiveAndExport;
  const isSuperAdminSession =
    isCurrentUserSuperAdmin ||
    Boolean(superAdminOriginUser) ||
    Boolean(activeUser.impersonatedBy);

  const [section, setSection] = useState<WorkspaceSection>('mail');
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadSavedThemeMode);
  const [mailSettings, setMailSettings] = useState<UserMailSettings>(loadSavedMailSettings);
  const [isSideMenuOpen, setIsSideMenuOpen] = useState(true);
  const [isNavRailHovered, setIsNavRailHovered] = useState(false);
  const navRailCloseTimerRef = useRef<number | null>(null);
  const [workspaceMinimized, setWorkspaceMinimized] = useState(false);

  const openFloatingNavRail = () => {
    if (!canUseFloatingNavRail) return;
    if (navRailCloseTimerRef.current !== null) {
      window.clearTimeout(navRailCloseTimerRef.current);
      navRailCloseTimerRef.current = null;
    }
    setIsNavRailHovered(true);
  };

  const scheduleCloseFloatingNavRail = () => {
    if (navRailCloseTimerRef.current !== null) {
      window.clearTimeout(navRailCloseTimerRef.current);
    }
    navRailCloseTimerRef.current = window.setTimeout(() => {
      setIsNavRailHovered(false);
      navRailCloseTimerRef.current = null;
    }, 180);
  };

  useEffect(() => {
    return () => {
      if (navRailCloseTimerRef.current !== null) {
        window.clearTimeout(navRailCloseTimerRef.current);
      }
      if (profileMenuCloseTimerRef.current !== null) {
        window.clearTimeout(profileMenuCloseTimerRef.current);
      }
    };
  }, []);

  const isFloatingNavVisible =
    canUseFloatingNavRail && (isNavRailHovered || showOnboardingTour);
  const { getMinimizedWorkspaceFrame } = useAdaptiveWindowSize();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuCloseTimerRef = useRef<number | null>(null);

  const openProfileMenu = () => {
    if (profileMenuCloseTimerRef.current !== null) {
      window.clearTimeout(profileMenuCloseTimerRef.current);
      profileMenuCloseTimerRef.current = null;
    }
    setShowQuickMailboxSwitcher(false);
    setShowProfileMenu(true);
  };

  const scheduleCloseProfileMenu = () => {
    if (profileMenuCloseTimerRef.current !== null) {
      window.clearTimeout(profileMenuCloseTimerRef.current);
    }
    profileMenuCloseTimerRef.current = window.setTimeout(() => {
      setShowProfileMenu(false);
      profileMenuCloseTimerRef.current = null;
    }, 220);
  };

  const [profileModalTab, setProfileModalTab] = useState<
    'profile' | 'mail' | 'signatures' | 'autoArchive' | 'devices' | 'export' | null
  >(null);

  // Mail state + In-memory OpenSearch-style full-text search index
  const [threads, setThreads] = useState<EmailThread[]>(INITIAL_THREADS);
  const [searchIndex, setSearchIndex] = useState<SearchIndexState>(() =>
    buildSearchIndex(INITIAL_THREADS, 0)
  );
  const [customFolders, setCustomFolders] = useState<string[]>(INITIAL_CUSTOM_FOLDERS);
  const [smartFolders, setSmartFolders] = useState<SmartFolder[]>(INITIAL_SMART_FOLDERS);
  const [labels, setLabels] = useState<string[]>(INITIAL_LABELS);
  const [rules, setRules] = useState<MailRule[]>(INITIAL_RULES);
  const [autoArchiveRules, setAutoArchiveRules] = useState<AutoArchiveRule[]>(
    INITIAL_AUTO_ARCHIVE_RULES
  );
  const [mobileDevices, setMobileDevices] = useState<MobileDevice[]>(INITIAL_MOBILE_DEVICES);
  const [exportJobs, setExportJobs] = useState<MailboxExportJob[]>([]);
  const [readReceipts, setReadReceipts] = useState<Record<string, MessageReadReceipt>>(() =>
    getSeedReceipts()
  );
  const [syncingReceipts, setSyncingReceipts] = useState(false);
  const [syncState, setSyncState] = useState<MailSyncState>({
    enabled: true,
    intervalSeconds: 30,
    lastSyncAt: 'Not synced yet',
    syncCount: 0,
    lastRunArchivedCount: 0,
    totalAutoArchived: 42,
  });
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSimulatedOffline, setIsSimulatedOffline] = useState<boolean>(false);
  const [isSyncingMailbox, setIsSyncingMailbox] = useState<boolean>(false);
  const [offlineCacheStats, setOfflineCacheStats] = useState<OfflineMailboxCacheStats>({
    threadCount: INITIAL_THREADS.length,
    messageCount: INITIAL_THREADS.reduce((sum, t) => sum + t.messages.length, 0),
    sizeBytes: 0,
    cachedAt: null,
    swState: 'registering',
  });
  const syncInFlightRef = useRef(false);
  const wasOfflineRef = useRef(false);
  const [signatures, setSignatures] = useState<EmailSignature[]>(INITIAL_SIGNATURES);
  const [templates, setTemplates] = useState<EmailTemplate[]>(INITIAL_TEMPLATES);
  const [activeFolder, setActiveFolder] = useState<FolderId>('inbox');
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const [activeSmartFolderId, setActiveSmartFolderId] = useState<string | null>(null);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(
    INITIAL_THREADS[0]?.id ?? null
  );
  const [composeDraft, setComposeDraft] = useState<ComposeDraft | null>(null);

  // Collaboration state
  const [calendarSources, setCalendarSources] = useState<CalendarSource[]>(
    INITIAL_CALENDAR_SOURCES
  );
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(INITIAL_CALENDAR_EVENTS);
  const [contacts, setContacts] = useState<Contact[]>(INITIAL_CONTACTS);
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS);
  const [taskCategories, setTaskCategories] = useState<string[]>(INITIAL_TASK_CATEGORIES);
  const [activeReminderTaskIds, setActiveReminderTaskIds] = useState<string[]>([]);

  // Multi-Tenant Admin state
  const [tenants, setTenants] = useState<Tenant[]>(() => {
    const initialShowLanding = loadSavedShowProductLanding();
    return INITIAL_TENANTS.map((ten) => ({
      ...ten,
      domains: ten.domains.map((dom) => ({
        ...dom,
        whiteLabel: getEffectiveDomainWhiteLabel(dom, ten.name),
      })),
      saasLicense: {
        ...getEffectiveSaasLicense(ten),
        showProductLandingPage: initialShowLanding,
      },
    }));
  });
  const [activeTenantId, setActiveTenantId] = useState<string>(INITIAL_TENANTS[0].id);

  // Notifications & Undo Send
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pendingUndo, setPendingUndo] = useState<PendingUndoSend | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const markReadTimerRef = useRef<number | null>(null);
  const exportTimersRef = useRef<number[]>([]);
  const threadsRef = useRef<EmailThread[]>(threads);
  const autoArchiveRulesRef = useRef<AutoArchiveRule[]>(autoArchiveRules);
  const selectedThreadIdRef = useRef<string | null>(selectedThreadId);
  const activeFolderRef = useRef<FolderId>(activeFolder);

  threadsRef.current = threads;
  autoArchiveRulesRef.current = autoArchiveRules;
  selectedThreadIdRef.current = selectedThreadId;
  activeFolderRef.current = activeFolder;

  const tasksRef = useRef<TaskItem[]>(tasks);
  tasksRef.current = tasks;

  const hasScheduledTaskReminders = tasks.some(
    (t) => !t.completed && t.reminder?.status === 'scheduled'
  );

  useEffect(() => {
    if (!hasScheduledTaskReminders) return;
    const checkDueReminders = () => {
      const now = Date.now();
      const dueTasks = tasksRef.current.filter(
        (t) =>
          !t.completed &&
          t.reminder?.status === 'scheduled' &&
          new Date(t.reminder.remindAt).getTime() <= now
      );
      if (dueTasks.length === 0) return;

      const dueIds = new Set(dueTasks.map((t) => t.id));
      const triggeredIso = new Date(now).toISOString();

      setTasks((prev) =>
        prev.map((t) =>
          dueIds.has(t.id) && t.reminder
            ? {
                ...t,
                reminder: {
                  ...t.reminder,
                  status: 'triggered',
                  triggeredAt: triggeredIso,
                },
              }
            : t
        )
      );

      setActiveReminderTaskIds((prev) => {
        const next = [...prev];
        for (const task of dueTasks) {
          if (!next.includes(task.id)) {
            next.unshift(task.id);
          }
        }
        return next;
      });

      // Optionally trigger a native browser notification if permission is already granted
      try {
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          for (const task of dueTasks) {
            new Notification('AlphaNova Task Reminder', {
              body: task.title,
            });
          }
        }
      } catch {
        // Ignore browser notification restrictions inside iframes
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 1000);
    return () => window.clearInterval(timer);
  }, [hasScheduledTaskReminders]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const shouldUseDark =
        themeMode === 'dark' || (themeMode === 'system' && Boolean(media?.matches));
      document.documentElement.classList.toggle('dark', shouldUseDark);
      const resolvedTheme = resolveActiveAccentTheme(mailSettings, shouldUseDark);
      if (resolvedTheme === 'blue') {
        delete document.documentElement.dataset.accent;
      } else {
        document.documentElement.dataset.accent = resolvedTheme;
      }
    };
    applyTheme();
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
    if (themeMode === 'system' && media) {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [themeMode, mailSettings.accentColor, mailSettings.lightAccentColor, mailSettings.darkAccentColor]);

  const loadAuthStatus = async () => {
    setLoadingAuthStatus(true);
    setAuthStatusError(null);
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
    } catch (err) {
      setAuthStatusError(
        err instanceof Error ? err.message : 'Unable to reach mailbox authentication service.'
      );
    } finally {
      setLoadingAuthStatus(false);
    }
  };

  useEffect(() => {
    void loadAuthStatus();
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(MAIL_SETTINGS_STORAGE_KEY, JSON.stringify(mailSettings));
    } catch {
      // Ignore storage quota restrictions
    }
  }, [mailSettings]);

  useEffect(() => {
    return () => {
      exportTimersRef.current.forEach((id) => window.clearTimeout(id));
      if (markReadTimerRef.current) window.clearTimeout(markReadTimerRef.current);
    };
  }, []);

  // Incrementally keep full-text search index synchronized with message threads
  useEffect(() => {
    setSearchIndex((prev) => buildSearchIndex(threads, prev.version));
  }, [threads]);

  useEffect(() => {
    if (!pendingUndo) return;
    if (pendingUndo.secondsLeft <= 0) {
      setPendingUndo(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setPendingUndo((curr) =>
        curr ? { ...curr, secondsLeft: curr.secondsLeft - 1 } : null
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [pendingUndo]);

  const notify = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3500);
  };

  const isEffectivelyOffline = !browserOnline || isSimulatedOffline;
  const headerSyncStatus: HeaderSyncStatus = isEffectivelyOffline
    ? 'offline'
    : isSyncingMailbox
      ? 'syncing'
      : 'up-to-date';

  const syncMailboxWithServiceWorker = async (
    threadsToCache: EmailThread[],
    options: { syncServer?: boolean; minVisualMs?: number } = {}
  ) => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    const offlineNow = !browserOnline || isSimulatedOffline;
    if (!offlineNow) {
      setIsSyncingMailbox(true);
    }
    const startedAt = Date.now();
    try {
      const accountEmail = authenticatedUser?.email ?? CURRENT_USER.email;
      const { stats } = await cacheMailboxThreadsOffline(accountEmail, threadsToCache, {
        syncServer: options.syncServer ?? !offlineNow,
        isOffline: offlineNow,
      });
      if (!offlineNow && options.minVisualMs) {
        const elapsed = Date.now() - startedAt;
        if (elapsed < options.minVisualMs) {
          await new Promise((r) => window.setTimeout(r, options.minVisualMs! - elapsed));
        }
      }
      setOfflineCacheStats((prev) => ({
        ...stats,
        swState: prev.swState === 'active' ? 'active' : stats.swState,
      }));
    } finally {
      syncInFlightRef.current = false;
      setIsSyncingMailbox(false);
    }
  };

  // Register Service Worker for offline mailbox caching and listen to browser online/offline events
  useEffect(() => {
    let mounted = true;
    void registerMailboxServiceWorker((msg) => {
      if (!mounted) return;
      if (msg.type === 'SW_ACTIVATED') {
        setOfflineCacheStats((prev) => ({ ...prev, swState: 'active' }));
      } else if (msg.type === 'MAILBOX_CACHE_UPDATED' && msg.stats) {
        setOfflineCacheStats((prev) => ({
          ...prev,
          ...msg.stats,
          swState: 'active',
        }));
      }
    }).then((swState) => {
      if (!mounted) return;
      setOfflineCacheStats((prev) => ({ ...prev, swState }));
    });

    // If launching offline, hydrate mailbox threads directly from Service Worker Cache Storage
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const accountEmail = authenticatedUser?.email ?? CURRENT_USER.email;
      void loadCachedMailboxThreads(accountEmail).then((snapshot) => {
        if (!mounted || !snapshot || snapshot.threads.length === 0) return;
        setThreads(snapshot.threads);
        setOfflineCacheStats((prev) => ({
          ...prev,
          threadCount: snapshot.threadCount,
          messageCount: snapshot.messageCount,
          sizeBytes: snapshot.sizeBytes,
          cachedAt: snapshot.cachedAt,
        }));
      });
    }

    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Automatically cache updated mailbox threads into the Service Worker cache
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void syncMailboxWithServiceWorker(threads, {
        syncServer: Boolean(authenticatedUser) && !isEffectivelyOffline,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [threads, authenticatedUser?.email, isEffectivelyOffline]);

  // Re-sync automatically whenever connectivity transitions from Offline back to Online
  useEffect(() => {
    if (isEffectivelyOffline) {
      wasOfflineRef.current = true;
      return;
    }
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      void syncMailboxWithServiceWorker(threadsRef.current, {
        syncServer: Boolean(authenticatedUser),
        minVisualMs: 550,
      }).then(() => {
        const stamp = new Date().toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
        });
        setSyncState((prev) => ({
          ...prev,
          lastSyncAt: stamp,
          syncCount: prev.syncCount + 1,
        }));
        notify('Back online — mailbox threads synced and offline cache refreshed.');
      });
    }
  }, [isEffectivelyOffline, authenticatedUser]);

  const handleRunDataSync = (source: 'periodic' | 'manual') => {
    if (isEffectivelyOffline) {
      if (source === 'manual') {
        notify('Currently offline — displaying cached mailbox threads from Service Worker.');
      }
      return;
    }

    const now = new Date();
    const syncStamp = now.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    });

    const result = runAutoArchiveSweep(threadsRef.current, autoArchiveRulesRef.current, now);
    const nextThreadsForCache =
      result.archivedCount > 0 ? result.nextThreads : threadsRef.current;

    if (result.archivedCount > 0) {
      setThreads(result.nextThreads);
      if (
        selectedThreadIdRef.current &&
        result.archivedThreadIds.includes(selectedThreadIdRef.current) &&
        activeFolderRef.current !== 'archive'
      ) {
        setSelectedThreadId(null);
      }
    }

    setAutoArchiveRules(result.nextRules);
    setSyncState((prev) => ({
      ...prev,
      lastSyncAt: syncStamp,
      syncCount: prev.syncCount + 1,
      lastRunArchivedCount: result.archivedCount,
      totalAutoArchived: prev.totalAutoArchived + result.archivedCount,
    }));

    void syncMailboxWithServiceWorker(nextThreadsForCache, {
      syncServer: Boolean(authenticatedUser),
      minVisualMs: source === 'manual' ? 500 : 250,
    });

    if (result.archivedCount > 0) {
      const ruleSummary = result.ruleHits
        .map((h) => `${h.ruleName} (${h.count})`)
        .join(', ');
      notify(
        `Auto-archived ${result.archivedCount} ${
          result.archivedCount === 1 ? 'conversation' : 'conversations'
        }: ${ruleSummary}.`
      );
    } else if (source === 'manual') {
      notify('Mailbox synced and cached offline for viewing.');
    }
  };

  // Periodic background data sync that evaluates enabled auto-archive rules
  useEffect(() => {
    if (!syncState.enabled || isEffectivelyOffline) return;
    const intervalMs = Math.max(5, syncState.intervalSeconds) * 1000;
    const timerId = window.setInterval(() => {
      handleRunDataSync('periodic');
    }, intervalMs);
    return () => window.clearInterval(timerId);
  }, [syncState.enabled, syncState.intervalSeconds, isEffectivelyOffline]);

  // Keep a ref synced with readReceipts for deterministic polling diffing
  const readReceiptsRef = useRef<Record<string, MessageReadReceipt>>(readReceipts);
  readReceiptsRef.current = readReceipts;

  // Periodic mock backend polling for RFC 3798 read receipt confirmations
  useEffect(() => {
    let active = true;
    const poll = async () => {
      const updated = await pollReadReceiptBackend();
      if (!active) return;
      const prev = readReceiptsRef.current;
      let newlyReadRecipient: string | null = null;
      for (const [msgId, nextRec] of Object.entries(updated)) {
        const prevRec = prev[msgId];
        if (!prevRec) continue;
        for (const rec of nextRec.recipients) {
          const oldRec = prevRec.recipients.find(
            (r) => r.recipientEmail.toLowerCase() === rec.recipientEmail.toLowerCase()
          );
          if (rec.status === 'read' && oldRec && oldRec.status !== 'read') {
            newlyReadRecipient = rec.recipientName || rec.recipientEmail;
            break;
          }
        }
        if (newlyReadRecipient) break;
      }
      setReadReceipts(updated);
      if (newlyReadRecipient) {
        notify(`Received RFC 3798 read confirmation from ${newlyReadRecipient}.`);
      }
    };
    const timerId = window.setInterval(() => {
      void poll();
    }, 8000);
    return () => {
      active = false;
      window.clearInterval(timerId);
    };
  }, []);

  const unreadInboxCount = threads.filter(
    (t) => t.folder === 'inbox' && t.isUnread && !t.isMuted
  ).length;
  const archivedCount = threads.filter((t) => t.folder === 'archive').length;
  const openTaskCount = tasks.filter((t) => !t.completed).length;

  // Mail Handlers
  const handleSelectThread = (threadId: string | null) => {
    if (markReadTimerRef.current) {
      window.clearTimeout(markReadTimerRef.current);
      markReadTimerRef.current = null;
    }
    setSelectedThreadId(threadId);
    if (!threadId) return;

    if (mailSettings.autoMarkReadMode === 'immediate') {
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, isUnread: false } : t))
      );
    } else if (mailSettings.autoMarkReadMode === 'after_2s') {
      markReadTimerRef.current = window.setTimeout(() => {
        if (selectedThreadIdRef.current === threadId) {
          setThreads((prev) =>
            prev.map((t) => (t.id === threadId ? { ...t, isUnread: false } : t))
          );
        }
        markReadTimerRef.current = null;
      }, 2000);
    }
  };

  const handleUpdateMailSettings = (patch: Partial<UserMailSettings>) => {
    setMailSettings((prev) => mergeUserMailSettings({ ...prev, ...patch }));
  };

  const handleResetMailSettings = () => {
    setMailSettings(mergeUserMailSettings(DEFAULT_USER_MAIL_SETTINGS));
    notify('All mail and display settings restored to Outlook defaults.');
  };

  const handleToggleStar = (threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, isStarred: !t.isStarred } : t))
    );
  };

  const handleTogglePin = (threadId: string) => {
    const target = threads.find((t) => t.id === threadId);
    const nextPinned = !target?.isPinned;
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, isPinned: nextPinned } : t))
    );
    notify(nextPinned ? 'Pinned conversation to top.' : 'Unpinned conversation.');
  };

  const handleToggleFlag = (threadId: string) => {
    const target = threads.find((t) => t.id === threadId);
    const nextFlagged = !target?.isFlagged;
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, isFlagged: nextFlagged } : t))
    );
    notify(
      nextFlagged
        ? 'Flagged conversation (exempt from auto-archive & elevated in Smart Sort).'
        : 'Removed conversation flag.'
    );
  };

  const handleToggleHighImportance = (threadId: string) => {
    const target = threads.find((t) => t.id === threadId);
    const nextImportance: 'high' | 'normal' =
      target?.importance === 'high' ? 'normal' : 'high';
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, importance: nextImportance } : t))
    );
    notify(
      nextImportance === 'high'
        ? 'Marked conversation as High Importance.'
        : 'Cleared High Importance priority flag.'
    );
  };

  const handleToggleMuteThread = (threadId: string) => {
    const target = threads.find((t) => t.id === threadId);
    if (!target) return;

    const nextMuted = !target.isMuted;
    const nowDisplay = formatNowTime();

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        if (nextMuted) {
          return {
            ...t,
            isMuted: true,
            mutedAt: nowDisplay,
            folder: 'archive',
            isUnread: false,
          };
        }
        return {
          ...t,
          isMuted: false,
          mutedAt: undefined,
          folder: t.folder === 'archive' ? 'inbox' : t.folder,
        };
      })
    );

    if (nextMuted && selectedThreadId === threadId && activeFolder !== 'archive') {
      setSelectedThreadId(null);
    } else if (!nextMuted && selectedThreadId === threadId && activeFolder === 'archive') {
      setSelectedThreadId(null);
    }

    notify(
      nextMuted
        ? 'Thread muted, moved to Archive, and silenced from future inbox notifications.'
        : 'Thread unmuted and restored to Inbox.'
    );
  };

  const handleSimulateIncomingReply = (threadId: string) => {
    const targetThread = threads.find((t) => t.id === threadId);
    if (!targetThread) return;

    const nowDisplay = formatNowTime();
    const nowTs = Date.now();
    const replyInternalId = `msg-in-${nowTs}`;
    const externalParticipant =
      targetThread.messages.find(
        (m) => m.from.email.toLowerCase() !== CURRENT_USER.email.toLowerCase()
      )?.from ??
      targetThread.messages[0]?.to.find(
        (r) => r.email.toLowerCase() !== CURRENT_USER.email.toLowerCase()
      ) ?? {
        name: 'Elena Rostova',
        email: 'elena.rostova@acme-corp.com',
        title: 'VP of Engineering',
      };

    const replyBody =
      'Quick follow-up on this thread — sharing the latest status update and revised timeline notes for everyone on the distribution list.';

    setThreads((prev) =>
      prev.map((thread) => {
        if (thread.id !== threadId) return thread;
        const stayMutedArchived = Boolean(thread.isMuted);
        return {
          ...thread,
          folder: stayMutedArchived ? 'archive' : 'inbox',
          isUnread: stayMutedArchived ? false : true,
          snippet: replyBody.slice(0, 120),
          updatedAt: nowDisplay,
          messages: [
            ...thread.messages,
            {
              id: replyInternalId,
              from: externalParticipant,
              to: [
                {
                  name: CURRENT_USER.name,
                  email: CURRENT_USER.email,
                  avatar: CURRENT_USER.avatar,
                  title: CURRENT_USER.title,
                },
              ],
              sentAt: new Date().toISOString(),
              displayTime: nowDisplay,
              bodyParagraphs: [replyBody],
              attachments: [],
              auth: {
                spf: 'pass',
                dkim: 'pass',
                dkimSelector: 'm2026q4',
                dmarc: 'pass',
                dmarcPolicy: 'reject',
                tlsVersion: 'TLSv1.3 (TLS_AES_256_GCM_SHA384)',
                mtaSts: 'enforced',
                messageId: `<${nowTs}.reply@mx1.acme-corp.com>`,
                returnPath: externalParticipant.email,
                sourceIp: '198.51.100.72',
              },
            },
          ],
        };
      })
    );

    // Muted threads strictly bypass inbox notifications and stay archived
    if (!targetThread.isMuted) {
      notify(`New reply from ${externalParticipant.name} in "${targetThread.subject}".`);
    }
  };

  const handleRecallMessage = (threadId: string, messageId: string) => {
    const targetThread = threads.find((t) => t.id === threadId);
    const targetMsg = targetThread?.messages.find((m) => m.id === messageId);
    if (!targetThread || !targetMsg || targetMsg.recallRecord) return;

    const receipt = readReceipts[messageId] ?? targetMsg.readReceipt;
    const readBy = receipt?.recipients.find((r) => r.status === 'read');
    if (readBy) {
      notify(
        `Recall failed: ${readBy.recipientName} already read this message${
          readBy.displayReadTime ? ` (${readBy.displayReadTime})` : ''
        }.`
      );
      return;
    }

    const recalledStamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    const displayRecalledTime = formatNowTime();
    const auditLogId = createUniqueId('aud-recall');
    const retractedFrom = targetMsg.to.map((r) => r.email);
    const recipientSummary = retractedFrom.join(', ') || 'recipient';
    const isLatestMessage =
      targetThread.messages[targetThread.messages.length - 1]?.id === messageId;

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== threadId) return t;
        return {
          ...t,
          snippet: isLatestMessage
            ? `Message recalled · Finalized in system logs (${auditLogId})`
            : t.snippet,
          messages: t.messages.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  bodyParagraphs: [],
                  attachments: [],
                  readReceiptRequested: false,
                  readReceipt: undefined,
                  recallRecord: {
                    recalledAt: recalledStamp,
                    displayRecalledTime,
                    auditLogId,
                    retractedFrom,
                    finalizedInLogs: true,
                  },
                }
              : m
          ),
        };
      })
    );

    removeReadReceiptTracking(messageId);
    setReadReceipts((prev) => {
      if (!(messageId in prev)) return prev;
      const next = { ...prev };
      delete next[messageId];
      return next;
    });

    if (pendingUndo?.threadId === threadId) {
      setPendingUndo(null);
    }

    setTenants((prev) =>
      prev.map((ten) =>
        ten.id === 'ten-acme'
          ? {
              ...ten,
              traces: ten.traces.filter((tr) => tr.messageId !== targetMsg.auth.messageId),
              auditLogs: [
                {
                  id: auditLogId,
                  timestamp: recalledStamp,
                  actor: CURRENT_USER.email,
                  action: 'MESSAGE_RECALLED',
                  target: `${recipientSummary} (${targetMsg.auth.messageId})`,
                  ipAddress: '198.51.100.40',
                  outcome: 'Success',
                },
                ...ten.auditLogs,
              ],
            }
          : ten
      )
    );

    notify(`Message recalled and finalized in system logs (${auditLogId}).`);
  };

  // Auto-Archive Rule & Sync Config Handlers
  const handleAddAutoArchiveRule = (
    rule: Omit<AutoArchiveRule, 'id' | 'archivedCount' | 'lastRunAt' | 'createdAt'>
  ) => {
    const created: AutoArchiveRule = {
      ...rule,
      id: createUniqueId('aa'),
      archivedCount: 0,
      lastRunAt: 'Pending next sync',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setAutoArchiveRules((prev) => [created, ...prev]);
    notify(`Created auto-archive rule "${created.name}".`);
  };

  const handleUpdateAutoArchiveRule = (updated: AutoArchiveRule) => {
    setAutoArchiveRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    notify(`Updated auto-archive rule "${updated.name}".`);
  };

  const handleToggleAutoArchiveRule = (ruleId: string) => {
    let targetName = '';
    let nextEnabled = false;
    setAutoArchiveRules((prev) =>
      prev.map((r) => {
        if (r.id !== ruleId) return r;
        targetName = r.name;
        nextEnabled = !r.enabled;
        return { ...r, enabled: nextEnabled };
      })
    );
    if (targetName) {
      notify(`Auto-archive rule "${targetName}": ${nextEnabled ? 'Active' : 'Paused'}.`);
    }
  };

  const handleDeleteAutoArchiveRule = (ruleId: string) => {
    const target = autoArchiveRules.find((r) => r.id === ruleId);
    setAutoArchiveRules((prev) => prev.filter((r) => r.id !== ruleId));
    notify(`Deleted auto-archive rule "${target?.name ?? ruleId}".`);
  };

  const handleUpdateSyncConfig = (
    patch: Partial<Pick<MailSyncState, 'enabled' | 'intervalSeconds'>>
  ) => {
    setSyncState((prev) => ({ ...prev, ...patch }));
    if (typeof patch.enabled === 'boolean') {
      notify(
        patch.enabled
          ? 'Periodic mailbox sync and auto-archive resumed.'
          : 'Periodic mailbox sync paused.'
      );
    } else if (typeof patch.intervalSeconds === 'number') {
      notify(`Periodic mailbox sync interval set to ${patch.intervalSeconds}s.`);
    }
  };

  const handleToggleRead = (threadId: string, forceUnread?: boolean) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? { ...t, isUnread: typeof forceUnread === 'boolean' ? forceUnread : !t.isUnread }
          : t
      )
    );
  };

  const handleBulkMarkRead = (threadIds: string[], unread: boolean) => {
    const idSet = new Set(threadIds);
    setThreads((prev) =>
      prev.map((t) => (idSet.has(t.id) ? { ...t, isUnread: unread } : t))
    );
    notify(
      `Marked ${threadIds.length} ${
        threadIds.length === 1 ? 'conversation' : 'conversations'
      } as ${unread ? 'unread' : 'read'}.`
    );
  };

  const handleBulkPinThreads = (threadIds: string[], pinned: boolean) => {
    const idSet = new Set(threadIds);
    setThreads((prev) =>
      prev.map((t) => (idSet.has(t.id) ? { ...t, isPinned: pinned } : t))
    );
    notify(
      `${pinned ? 'Pinned' : 'Unpinned'} ${threadIds.length} ${
        threadIds.length === 1 ? 'conversation' : 'conversations'
      }${pinned ? ' to top' : ''}.`
    );
  };

  const handleBulkStarThreads = (threadIds: string[], starred: boolean) => {
    const idSet = new Set(threadIds);
    setThreads((prev) =>
      prev.map((t) => (idSet.has(t.id) ? { ...t, isStarred: starred } : t))
    );
    notify(
      `${starred ? 'Starred' : 'Removed stars from'} ${threadIds.length} ${
        threadIds.length === 1 ? 'conversation' : 'conversations'
      }.`
    );
  };

  const handleMoveThreads = (threadIds: string[], targetFolder: FolderId) => {
    const idSet = new Set(threadIds);
    setThreads((prev) =>
      prev.map((t) =>
        idSet.has(t.id)
          ? {
              ...t,
              folder: targetFolder,
              ...(targetFolder === 'inbox' && t.isMuted
                ? { isMuted: false, mutedAt: undefined }
                : {}),
            }
          : t
      )
    );
    if (selectedThreadId && idSet.has(selectedThreadId)) {
      setSelectedThreadId(null);
    }
    notify(
      `Moved ${threadIds.length} ${threadIds.length === 1 ? 'conversation' : 'conversations'} to ${targetFolder}.`
    );
  };

  const handleQuickCategorizeThread = (threadId: string, folderName: string) => {
    const cleaned = folderName.trim().slice(0, 48);
    if (!cleaned) return;

    const existingMatch = customFolders.find(
      (f) => f.toLowerCase() === cleaned.toLowerCase()
    );
    const targetFolder = existingMatch ?? cleaned;
    const isNewFolder = !existingMatch;

    if (isNewFolder) {
      setCustomFolders((prev) => [...prev, targetFolder]);
    }

    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, folder: targetFolder } : t))
    );

    if (selectedThreadId === threadId && activeFolder !== targetFolder) {
      setSelectedThreadId(null);
    }

    notify(
      isNewFolder
        ? `Created folder "${targetFolder}" and categorized conversation.`
        : `Categorized conversation into "${targetFolder}".`
    );
  };

  const handleDeleteThreads = (threadIds: string[]) => {
    const idSet = new Set(threadIds);
    if (activeFolder === 'trash') {
      setThreads((prev) => prev.filter((t) => !idSet.has(t.id)));
      notify('Permanently deleted selected messages.');
    } else {
      setThreads((prev) =>
        prev.map((t) => (idSet.has(t.id) ? { ...t, folder: 'trash' } : t))
      );
      notify('Moved to Trash.');
    }
    if (selectedThreadId && idSet.has(selectedThreadId)) {
      setSelectedThreadId(null);
    }
  };

  const handleOpenCompose = (prefill?: Partial<ComposeDraft>) => {
    const isReply = Boolean(prefill?.replyToThreadId);
    const shouldIncludeSig = isReply
      ? mailSettings.includeSignatureOnReplies
      : mailSettings.autoIncludeSignature;
    const defaultSig = shouldIncludeSig
      ? signatures.find((s) => s.isDefault)?.id ?? ''
      : '';
    setComposeDraft({
      to: prefill?.to ?? '',
      cc: prefill?.cc ?? '',
      bcc: prefill?.bcc ?? '',
      subject: prefill?.subject ?? '',
      body: prefill?.body ?? '',
      signatureId: prefill?.signatureId ?? defaultSig,
      attachments: prefill?.attachments ?? [],
      scheduledFor: prefill?.scheduledFor,
      replyToThreadId: prefill?.replyToThreadId,
      requestReadReceipt:
        prefill?.requestReadReceipt !== undefined
          ? Boolean(prefill.requestReadReceipt)
          : Boolean(mailSettings.alwaysRequestReadReceipt),
    });
  };

  const handleSendMessage = (draft: ComposeDraft) => {
    const nowTs = Date.now();
    const newThreadId = `thr-${nowTs}`;
    const newMessageId = `msg-${nowTs}`;
    const recipients = draft.to
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((email) => {
        const matched = contacts.find(
          (c) => c.email.toLowerCase() === email.toLowerCase()
        );
        return {
          name: matched?.name ?? email.split('@')[0],
          email,
          avatar: matched?.avatar,
        };
      });
    const nowDisplay = formatNowTime();
    const isScheduled = Boolean(draft.scheduledFor);
    const receiptRecord = draft.requestReadReceipt
      ? registerReadReceiptTracking(newMessageId, recipients, isScheduled)
      : undefined;

    if (receiptRecord) {
      setReadReceipts((prev) => ({ ...prev, [newMessageId]: receiptRecord }));
    }

    const newThread: EmailThread = {
      id: newThreadId,
      subject: draft.subject,
      folder: isScheduled ? 'scheduled' : 'sent',
      labels: [],
      isUnread: false,
      isStarred: false,
      scheduledFor: draft.scheduledFor,
      snippet: draft.body.split('\n')[0]?.slice(0, 120) || 'Message sent.',
      updatedAt: isScheduled ? draft.scheduledFor! : nowDisplay,
      messages: [
        {
          id: newMessageId,
          from: {
            name: activeUser.name,
            email: activeUser.email,
            avatar: activeUser.avatar,
            title: activeUser.title,
          },
          to: recipients,
          sentAt: new Date().toISOString(),
          displayTime: isScheduled ? `Scheduled · ${draft.scheduledFor}` : nowDisplay,
          bodyParagraphs: draft.body.split('\n\n'),
          attachments: draft.attachments,
          auth: {
            spf: 'pass',
            dkim: 'pass',
            dkimSelector: 'm2026q4',
            dmarc: 'pass',
            dmarcPolicy: 'reject',
            tlsVersion: 'TLSv1.3 (TLS_AES_256_GCM_SHA384)',
            mtaSts: 'enforced',
            messageId: `<${nowTs}@mx1.acme-corp.com>`,
            returnPath: activeUser.email,
            sourceIp: '198.51.100.40',
          },
          readReceiptRequested: Boolean(draft.requestReadReceipt),
          readReceipt: receiptRecord,
          documentClassification: draft.documentClassification,
        },
      ],
    };

    setThreads((prev) => [newThread, ...prev]);
    setComposeDraft(null);

    // Log outbound trace & automatic compliance journal copy in Acme tenant
    const primaryRecipient = recipients[0]?.email ?? draft.to;
    const isInternal = primaryRecipient.toLowerCase().endsWith('@acme-corp.com');
    const msgDirection: 'Inbound' | 'Outbound' | 'Internal' = isInternal
      ? 'Internal'
      : 'Outbound';

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== 'ten-acme') return ten;
        const nextTen: Tenant = {
          ...ten,
          traces: [
            {
              id: `trc-${Date.now()}`,
              messageId: newThread.messages[0].auth.messageId,
              timestamp: new Date().toTimeString().slice(0, 8),
              sender: CURRENT_USER.email,
              recipient: primaryRecipient,
              subject: draft.subject,
              direction: msgDirection,
              status: 'Delivered',
              tls: 'TLSv1.3 (MTA-STS)',
              latencyMs: 148,
              spf: 'pass',
              dkim: 'pass',
              dmarc: 'pass',
            },
            ...ten.traces,
          ],
        };
        return isScheduled
          ? nextTen
          : maybeRecordJournalCopy(nextTen, {
              originalMessageId: newThread.messages[0].auth.messageId,
              direction: msgDirection,
              sender: CURRENT_USER.email,
              recipient: primaryRecipient,
              subject: draft.subject,
            });
      })
    );

    if (isScheduled) {
      notify(
        `Scheduled delivery for ${draft.scheduledFor}${
          draft.requestReadReceipt ? ' · Read receipt requested' : ''
        }.`
      );
    } else if (mailSettings.undoSendSeconds > 0) {
      setPendingUndo({
        threadId: newThreadId,
        draft,
        secondsLeft: mailSettings.undoSendSeconds,
      });
    } else {
      notify(
        `Message sent via TLS 1.3${
          draft.requestReadReceipt ? ' · Read receipt requested' : ''
        }.`
      );
    }
  };

  const handleUndoSend = () => {
    if (!pendingUndo) return;
    setThreads((prev) => prev.filter((t) => t.id !== pendingUndo.threadId));
    setComposeDraft(pendingUndo.draft);
    setPendingUndo(null);
    notify('Outbound queue cancelled. Message restored to composer.');
  };

  const handleSaveDraft = (draft: ComposeDraft) => {
    const parseParticipants = (raw: string) =>
      raw
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((email) => ({ name: email.split('@')[0], email }));

    const ccList = parseParticipants(draft.cc);
    const bccList = parseParticipants(draft.bcc);

    const draftThread: EmailThread = {
      id: `thr-draft-${Date.now()}`,
      subject: draft.subject ? `Draft: ${draft.subject}` : 'Draft: (No Subject)',
      folder: 'drafts',
      labels: [],
      isUnread: false,
      isStarred: false,
      scheduledFor: draft.scheduledFor,
      snippet: draft.body.slice(0, 110) || 'Empty draft saved.',
      updatedAt: formatNowTime(),
      messages: [
        {
          id: `msg-draft-${Date.now()}`,
          from: {
            name: CURRENT_USER.name,
            email: CURRENT_USER.email,
            avatar: CURRENT_USER.avatar,
          },
          to: draft.to
            ? parseParticipants(draft.to)
            : [{ name: '(No recipient)', email: '' }],
          cc: ccList.length > 0 ? ccList : undefined,
          bcc: bccList.length > 0 ? bccList : undefined,
          sentAt: new Date().toISOString(),
          displayTime: `Draft saved ${formatNowTime()}`,
          bodyParagraphs: [draft.body],
          attachments: draft.attachments,
          readReceiptRequested: Boolean(draft.requestReadReceipt),
          documentClassification: draft.documentClassification,
          auth: {
            spf: 'none',
            dkim: 'none',
            dkimSelector: '-',
            dmarc: 'none',
            dmarcPolicy: 'reject',
            tlsVersion: 'Local Draft',
            mtaSts: 'enforced',
            messageId: `<draft-${Date.now()}@local.acme-corp.com>`,
            returnPath: CURRENT_USER.email,
            sourceIp: '127.0.0.1',
          },
        },
      ],
    };
    setThreads((prev) => [draftThread, ...prev]);
    setComposeDraft(null);
    notify(
      draft.requestReadReceipt
        ? 'Saved to Drafts (read receipt request enabled).'
        : 'Saved to Drafts.'
    );
  };

  const handleInlineReply = (
    threadId: string,
    body: string,
    mode: 'reply' | 'replyAll' | 'forward',
    forwardTo?: string,
    requestReadReceipt = false
  ) => {
    const nowDisplay = formatNowTime();
    const nowTs = Date.now();
    const replyInternalId = `msg-${nowTs}`;
    const targetThread = threads.find((t) => t.id === threadId);
    const replyMsgId = `<${nowTs}@mx1.acme-corp.com>`;
    const lowerMe = activeUser.email.toLowerCase();
    const lastExistingMsg = targetThread?.messages[targetThread.messages.length - 1];
    const lastExternalMsg = targetThread
      ? [...targetThread.messages]
          .reverse()
          .find((m) => m.from.email.toLowerCase() !== lowerMe)
      : undefined;
    const primaryReplyRecipient =
      lastExternalMsg?.from ??
      lastExistingMsg?.to.find((p) => p.email.toLowerCase() !== lowerMe) ??
      lastExistingMsg?.from;

    const resolvedToList =
      mode === 'forward' && forwardTo
        ? [{ name: forwardTo.split('@')[0], email: forwardTo }]
        : primaryReplyRecipient
          ? [primaryReplyRecipient]
          : [];

    const resolvedCcList = (() => {
      if (mode !== 'replyAll' || !targetThread) return undefined;
      const seen = new Set<string>([
        lowerMe,
        ...resolvedToList.map((p) => p.email.toLowerCase()),
      ]);
      const others = [];
      for (const msg of targetThread.messages) {
        for (const p of [msg.from, ...msg.to, ...(msg.cc ?? [])]) {
          const key = p.email.toLowerCase();
          if (key && !seen.has(key)) {
            seen.add(key);
            others.push(p);
          }
        }
      }
      return others.length > 0 ? others : undefined;
    })();

    const allTrackedRecipients = [...resolvedToList, ...(resolvedCcList ?? [])];
    const replyRecipient = resolvedToList[0]?.email ?? '';

    const receiptRecord =
      requestReadReceipt && allTrackedRecipients.length > 0
        ? registerReadReceiptTracking(replyInternalId, allTrackedRecipients, false)
        : undefined;
    if (receiptRecord) {
      setReadReceipts((prev) => ({ ...prev, [replyInternalId]: receiptRecord }));
    }

    setThreads((prev) =>
      prev.map((thread) => {
        if (thread.id !== threadId) return thread;
        return {
          ...thread,
          folder: thread.isMuted ? 'archive' : thread.folder,
          isUnread: thread.isMuted ? false : thread.isUnread,
          snippet: body.slice(0, 120),
          updatedAt: nowDisplay,
          messages: [
            ...thread.messages,
            {
              id: replyInternalId,
              from: {
                name: activeUser.name,
                email: activeUser.email,
                avatar: activeUser.avatar,
                title: activeUser.title,
              },
              to: resolvedToList,
              cc: resolvedCcList,
              sentAt: new Date().toISOString(),
              displayTime: nowDisplay,
              bodyParagraphs: body.split('\n\n'),
              attachments: [],
              auth: {
                spf: 'pass',
                dkim: 'pass',
                dkimSelector: 'm2026q4',
                dmarc: 'pass',
                dmarcPolicy: 'reject',
                tlsVersion: 'TLSv1.3 (TLS_AES_256_GCM_SHA384)',
                mtaSts: 'enforced',
                messageId: replyMsgId,
                returnPath: activeUser.email,
                sourceIp: '198.51.100.40',
              },
              readReceiptRequested: Boolean(requestReadReceipt),
              readReceipt: receiptRecord,
            },
          ],
        };
      })
    );

    if (targetThread && replyRecipient) {
      const replyDirection: 'Outbound' | 'Internal' = replyRecipient
        .toLowerCase()
        .endsWith('@acme-corp.com')
        ? 'Internal'
        : 'Outbound';
      setTenants((prev) =>
        prev.map((ten) =>
          ten.id === 'ten-acme'
            ? maybeRecordJournalCopy(ten, {
                originalMessageId: replyMsgId,
                direction: replyDirection,
                sender: activeUser.email,
                recipient: replyRecipient,
                subject: `${mode === 'forward' ? 'Fwd: ' : 'Re: '}${targetThread.subject}`,
              })
            : ten
        )
      );
    }

    notify(
      mode === 'forward'
        ? `Forwarded to ${forwardTo}${requestReadReceipt ? ' (read receipt requested)' : ''}.`
        : `${mode === 'replyAll' ? 'Reply all' : 'Reply'} sent via TLS 1.3${
            requestReadReceipt ? ' with read receipt tracking' : ''
          }.`
    );
  };

  const handleSyncReadReceipts = async (messageId?: string) => {
    setSyncingReceipts(true);
    try {
      const updated = await pollReadReceiptBackend(messageId ? [messageId] : undefined);
      setReadReceipts(updated);
      notify('Synced read receipt status from receipt tracking backend.');
    } finally {
      setSyncingReceipts(false);
    }
  };

  const handleSimulateRecipientRead = async (messageId: string, recipientEmail?: string) => {
    setSyncingReceipts(true);
    try {
      const updatedRecord = await simulateRecipientReadReceipt(messageId, recipientEmail);
      if (updatedRecord) {
        setReadReceipts((prev) => ({ ...prev, [messageId]: updatedRecord }));
        notify(
          `Received RFC 3798 read confirmation from ${recipientEmail ?? 'recipient'}.`
        );
      }
    } finally {
      setSyncingReceipts(false);
    }
  };

  const handleCycleReadReceiptStatus = (
    messageId: string,
    fallbackRecipients?: Array<{ name: string; email: string }>
  ) => {
    const result = cycleMessageReadReceiptStatus(messageId, fallbackRecipients);
    if (!result) return;
    setReadReceipts((prev) => ({ ...prev, [messageId]: result.record }));
    const label =
      result.nextState === 'pending'
        ? 'Pending'
        : result.nextState === 'delivered'
          ? 'Delivered (RFC 3798)'
          : 'Read (RFC 3798)';
    notify(`Read receipt status updated to ${label}.`);
  };

  const handleCreateTaskFromThread = (thread: EmailThread) => {
    const newTask: TaskItem = {
      id: `tsk-${Date.now()}`,
      title: `Follow up: ${thread.subject}`,
      notes: thread.snippet,
      dueDate: '2026-11-30',
      priority: thread.importance === 'high' ? 'high' : 'normal',
      completed: false,
      linkedThreadId: thread.id,
      linkedSubject: thread.subject,
      assignee: CURRENT_USER.name,
      categories: thread.importance === 'high' ? ['Work', 'Urgent'] : ['Work'],
      subTasks: [],
    };
    setTasks((prev) => [newTask, ...prev]);
    notify('Created linked follow-up task.');
  };

  // Smart Folder & Automatic Classification Handlers
  const applySmartFolderAutoClassification = (
    foldersSource: SmartFolder[],
    targetSmartFolderId?: string,
    silent = false
  ) => {
    const result = runSmartFolderAutoClassification(
      threadsRef.current,
      foldersSource,
      targetSmartFolderId
    );
    if (result.updatedThreadCount > 0) {
      setThreads(result.nextThreads);
    }
    setSmartFolders(result.nextSmartFolders);
    if (result.appliedLabels.length > 0) {
      setLabels((prev) => {
        const next = [...prev];
        for (const lbl of result.appliedLabels) {
          if (!next.some((existing) => existing.toLowerCase() === lbl.toLowerCase())) {
            next.push(lbl);
          }
        }
        return next;
      });
    }
    if (!silent) {
      if (result.matchedThreadCount > 0) {
        notify(
          `Auto-classification matched ${result.matchedThreadCount} ${
            result.matchedThreadCount === 1 ? 'thread' : 'threads'
          }${
            result.updatedThreadCount > 0
              ? ` and updated ${result.updatedThreadCount}`
              : ' (all already classified)'
          }.`
        );
      } else {
        notify('Auto-classification ran. No threads matched the active rule criteria.');
      }
    }
  };

  const handleRunSmartFolderClassification = (smartFolderId?: string) => {
    applySmartFolderAutoClassification(smartFolders, smartFolderId, false);
  };

  const handleToggleSmartFolderAutoClassify = (smartFolderId: string) => {
    let toggledName = '';
    let nextEnabled = false;
    const nextFolders = smartFolders.map((sf) => {
      if (sf.id !== smartFolderId) return sf;
      toggledName = sf.name;
      nextEnabled = !Boolean(sf.autoClassify?.enabled);
      return {
        ...sf,
        autoClassify: {
          ...(sf.autoClassify ?? { enabled: false }),
          enabled: nextEnabled,
        },
      };
    });
    setSmartFolders(nextFolders);
    if (nextEnabled) {
      applySmartFolderAutoClassification(nextFolders, smartFolderId, false);
    } else if (toggledName) {
      notify(`Paused automatic classification for "${toggledName}".`);
    }
  };

  const handleAddSmartFolder = (folder: Omit<SmartFolder, 'id'>) => {
    const created: SmartFolder = { ...folder, id: `sf-${Date.now()}` };
    const nextFolders = [...smartFolders, created];
    setSmartFolders(nextFolders);
    setActiveLabel(null);
    setActiveSmartFolderId(created.id);
    if (created.autoClassify?.enabled) {
      applySmartFolderAutoClassification(nextFolders, created.id, false);
    } else {
      notify(`Created Smart Folder "${created.name}".`);
    }
  };

  const handleUpdateSmartFolder = (updated: SmartFolder) => {
    const nextFolders = smartFolders.map((sf) => (sf.id === updated.id ? updated : sf));
    setSmartFolders(nextFolders);
    if (updated.autoClassify?.enabled) {
      applySmartFolderAutoClassification(nextFolders, updated.id, false);
    } else {
      notify(`Updated Smart Folder "${updated.name}".`);
    }
  };

  const handleDeleteSmartFolder = (id: string) => {
    const target = smartFolders.find((sf) => sf.id === id);
    setSmartFolders((prev) => prev.filter((sf) => sf.id !== id));
    if (activeSmartFolderId === id) {
      setActiveSmartFolderId(null);
    }
    notify(`Deleted Smart Folder "${target?.name ?? id}".`);
  };

  // HTML Signature Handlers
  const handleAddSignature = (sig: Omit<EmailSignature, 'id' | 'updatedAt'>) => {
    const created: EmailSignature = {
      ...sig,
      id: `sig-${Date.now()}`,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setSignatures((prev) => {
      const normalized = created.isDefault
        ? prev.map((s) => ({ ...s, isDefault: false }))
        : prev;
      return [...normalized, created];
    });
    notify(`Created HTML signature "${created.name}".`);
  };

  const handleUpdateSignature = (updated: EmailSignature) => {
    setSignatures((prev) =>
      prev.map((s) => {
        if (s.id === updated.id) return updated;
        return updated.isDefault ? { ...s, isDefault: false } : s;
      })
    );
    notify(`Saved signature "${updated.name}".`);
  };

  const handleSetDefaultSignature = (sigId: string) => {
    const target = signatures.find((s) => s.id === sigId);
    setSignatures((prev) => prev.map((s) => ({ ...s, isDefault: s.id === sigId })));
    if (target) {
      notify(`Set "${target.name}" as your default signature.`);
    }
  };

  const handleDeleteSignature = (sigId: string) => {
    const target = signatures.find((s) => s.id === sigId);
    setSignatures((prev) => {
      const remaining = prev.filter((s) => s.id !== sigId);
      if (target?.isDefault && remaining.length > 0) {
        return remaining.map((s, idx) => (idx === 0 ? { ...s, isDefault: true } : s));
      }
      return remaining;
    });
    notify(`Deleted signature "${target?.name ?? sigId}".`);
  };

  // Email Templates Handlers
  const handleAddTemplate = (
    tpl: Omit<EmailTemplate, 'id' | 'updatedAt' | 'usageCount'>
  ) => {
    const created: EmailTemplate = {
      ...tpl,
      id: `tpl-${Date.now()}`,
      updatedAt: new Date().toISOString().slice(0, 10),
      usageCount: 0,
    };
    setTemplates((prev) => [created, ...prev]);
    notify(`Saved template "${created.name}".`);
  };

  const handleUpdateTemplate = (updated: EmailTemplate) => {
    setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    notify(`Updated template "${updated.name}".`);
  };

  const handleDeleteTemplate = (templateId: string) => {
    const target = templates.find((t) => t.id === templateId);
    setTemplates((prev) => prev.filter((t) => t.id !== templateId));
    notify(`Deleted template "${target?.name ?? templateId}".`);
  };

  const handleApplyTemplateInCompose = (templateId: string) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === templateId ? { ...t, usageCount: t.usageCount + 1 } : t))
    );
    const tpl = templates.find((t) => t.id === templateId);
    if (tpl) {
      notify(`Applied template "${tpl.name}".`);
    }
  };

  const handleUseTemplate = (tpl: EmailTemplate) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === tpl.id ? { ...t, usageCount: t.usageCount + 1 } : t))
    );
    handleOpenCompose({
      to: tpl.defaultTo ?? '',
      cc: tpl.defaultCc ?? '',
      subject: tpl.subject,
      body: tpl.body,
    });
    notify(`Opened "${tpl.name}" in Compose.`);
  };

  // Admin Handlers
  const appendAudit = (
    ten: Tenant,
    action: string,
    target: string
  ): Tenant['auditLogs'] => [
    {
      id: createUniqueId('aud'),
      timestamp: formatUtcTimestamp(),
      actor: CURRENT_USER.email,
      action,
      target,
      ipAddress: '198.51.100.40',
      outcome: 'Success',
    },
    ...ten.auditLogs,
  ];

  const maybeRecordJournalCopy = (
    ten: Tenant,
    meta: {
      originalMessageId: string;
      direction: 'Inbound' | 'Outbound' | 'Internal';
      sender: string;
      recipient: string;
      subject: string;
    }
  ): Tenant => {
    const { journaling } = ten;
    if (!journaling.enabled || !journaling.destinationEmail) return ten;
    if (journaling.scope === 'inbound' && meta.direction !== 'Inbound') return ten;
    if (journaling.scope === 'outbound' && meta.direction !== 'Outbound') return ten;
    if (journaling.scope === 'external_only' && meta.direction === 'Internal') return ten;

    const digestSeed = `${Date.now().toString(16)}${Math.floor(Math.random() * 0xffffff)
      .toString(16)
      .padStart(6, '0')}`;
    const entry: JournalCopyEntry = {
      id: createUniqueId('jrn'),
      timestamp: formatUtcTimestamp(),
      originalMessageId: meta.originalMessageId,
      direction: meta.direction,
      sender: meta.sender,
      recipient: meta.recipient,
      subject: meta.subject,
      journaledTo: journaling.destinationEmail,
      sha256: `${digestSeed.slice(0, 8)}…${digestSeed.slice(-4)}`,
    };

    return {
      ...ten,
      journaling: {
        ...journaling,
        totalJournaledCount: journaling.totalJournaledCount + 1,
        recentCopies: [entry, ...journaling.recentCopies].slice(0, 25),
      },
    };
  };

  const handleUpdateJournaling = (tenantId: string, config: Partial<JournalingConfig>) => {
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextConfig: JournalingConfig = {
          ...ten.journaling,
          ...config,
        };
        return {
          ...ten,
          journaling: nextConfig,
          auditLogs: appendAudit(
            ten,
            'JOURNALING_CONFIG_UPDATED',
            `${nextConfig.enabled ? 'enabled' : 'disabled'} → ${
              nextConfig.destinationEmail || 'none'
            } (${nextConfig.scope})`
          ),
        };
      })
    );
    notify(
      config.enabled
        ? `Compliance journaling enabled → BCC to ${config.destinationEmail}.`
        : 'Compliance journaling policy saved.'
    );
  };

  const handleSendTestJournal = (tenantId: string) => {
    let dest = '';
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        if (!ten.journaling.enabled || !ten.journaling.destinationEmail) return ten;
        dest = ten.journaling.destinationEmail;
        const primaryDom =
          ten.domains.find((d) => d.isPrimary)?.domain ?? ten.domains[0]?.domain ?? 'acme-corp.com';
        const probeDirection: 'Inbound' | 'Outbound' =
          ten.journaling.scope === 'inbound' ? 'Inbound' : 'Outbound';
        const withCopy = maybeRecordJournalCopy(ten, {
          originalMessageId: `<journal-probe-${Date.now()}@mx1.${primaryDom}>`,
          direction: probeDirection,
          sender:
            probeDirection === 'Inbound'
              ? 'compliance-probe@alphanova-audit.net'
              : `postmaster@${primaryDom}`,
          recipient:
            probeDirection === 'Inbound'
              ? `postmaster@${primaryDom}`
              : 'compliance-probe@alphanova-audit.net',
          subject: `[Journaling Probe] Envelope Verification (${ten.name})`,
        });
        return {
          ...withCopy,
          auditLogs: appendAudit(
            withCopy,
            'JOURNALING_TEST_ENVELOPE_SENT',
            `bcc:${ten.journaling.destinationEmail}`
          ),
        };
      })
    );
    if (dest) {
      notify(`Dispatched test compliance journal envelope to ${dest}.`);
    }
  };

  // Storage Quota Alerting Handlers (80%, 90%, 95%)
  const handleUpdateQuotaAlerting = (tenantId: string, config: QuotaAlertingConfig) => {
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const enabledTiers = config.rules
          .filter((r) => r.enabled)
          .map((r) => `${r.thresholdPct}%`)
          .join('/');
        return {
          ...ten,
          quotaAlerting: config,
          auditLogs: appendAudit(
            ten,
            'QUOTA_ALERTING_UPDATED',
            `${config.enabled ? 'enabled' : 'paused'} (${enabledTiers || 'no tiers'}) · cooldown ${config.cooldownHours}h`
          ),
        };
      })
    );
    notify(
      config.enabled
        ? 'Saved storage quota alerting policy (automatic notifications active).'
        : 'Saved storage quota alerting policy (notifications paused).'
    );
  };

  const handleRunQuotaAlertSweep = (tenantId: string) => {
    const targetTenant = tenants.find((t) => t.id === tenantId);
    if (!targetTenant) return;
    if (!targetTenant.quotaAlerting.enabled) {
      notify('Automatic quota notifications are paused for this tenant.');
      return;
    }

    const nowStamp = formatUtcTimestamp();
    const ruleByThreshold = new Map(
      targetTenant.quotaAlerting.rules.map((r) => [r.thresholdPct, r])
    );
    const newEvents: QuotaAlertEvent[] = [];

    targetTenant.users.forEach((user, idx) => {
      if (user.quotaLimitGb <= 0) return;
      const pct = Number(((user.quotaUsedGb / user.quotaLimitGb) * 100).toFixed(1));
      const candidateTiers: QuotaThresholdLevel[] =
        pct >= 95 ? [95, 90, 80] : pct >= 90 ? [90, 80] : pct >= 80 ? [80] : [];
      const matchedRule = candidateTiers
        .map((tier) => ruleByThreshold.get(tier))
        .find((rule) => rule && rule.enabled);

      if (!matchedRule) return;

      newEvents.push({
        id: `qa-${Date.now()}-${idx}`,
        timestamp: nowStamp,
        recipientName: user.name,
        recipientEmail: user.email,
        thresholdPct: matchedRule.thresholdPct,
        usagePct: pct,
        usedGb: user.quotaUsedGb,
        limitGb: user.quotaLimitGb,
        ccAdmins: matchedRule.ccTenantAdmins,
        deliveryStatus: 'Sent',
      });
    });

    if (newEvents.length === 0) {
      notify('Quota check complete. No mailboxes currently breach an enabled alert threshold.');
      return;
    }

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        return {
          ...ten,
          quotaAlerting: {
            ...ten.quotaAlerting,
            recentAlerts: [...newEvents, ...ten.quotaAlerting.recentAlerts].slice(0, 25),
          },
          auditLogs: appendAudit(
            ten,
            'QUOTA_ALERT_SWEEP_DISPATCHED',
            `${newEvents.length} threshold ${
              newEvents.length === 1 ? 'notification' : 'notifications'
            } sent`
          ),
        };
      })
    );

    notify(
      `Dispatched ${newEvents.length} storage quota ${
        newEvents.length === 1 ? 'warning email' : 'warning emails'
      } to at-risk mailboxes.`
    );
  };

  const handleSendTestQuotaAlert = (
    tenantId: string,
    thresholdPct: QuotaThresholdLevel
  ) => {
    const targetTenant = tenants.find((t) => t.id === tenantId);
    if (!targetTenant) return;

    const nowStamp = formatUtcTimestamp();
    const rule = targetTenant.quotaAlerting.rules.find(
      (r) => r.thresholdPct === thresholdPct
    );
    const recipient =
      targetTenant.users.find(
        (u) => u.role === 'Tenant Admin' || u.role === 'Super Admin'
      ) ?? targetTenant.users[0];
    const targetEmail = recipient?.email ?? targetTenant.quotaAlerting.adminCcAddress;
    const limitGb = recipient?.quotaLimitGb ?? 50;
    const simulatedPct = Number((thresholdPct + 1.2).toFixed(1));
    const simulatedUsedGb = Number(((limitGb * simulatedPct) / 100).toFixed(1));

    const testEvent: QuotaAlertEvent = {
      id: createUniqueId('qa-test'),
      timestamp: nowStamp,
      recipientName: recipient?.name ?? 'Tenant Admin',
      recipientEmail: targetEmail,
      thresholdPct,
      usagePct: simulatedPct,
      usedGb: simulatedUsedGb,
      limitGb,
      ccAdmins: Boolean(rule?.ccTenantAdmins),
      deliveryStatus: 'Test Sent',
    };

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        return {
          ...ten,
          quotaAlerting: {
            ...ten.quotaAlerting,
            recentAlerts: [testEvent, ...ten.quotaAlerting.recentAlerts].slice(0, 25),
          },
          auditLogs: appendAudit(
            ten,
            'QUOTA_ALERT_TEST_SENT',
            `${thresholdPct}% template -> ${targetEmail}`
          ),
        };
      })
    );

    notify(`Sent test ${thresholdPct}% quota alert email to ${targetEmail || 'tenant admin'}.`);
  };

  const handleAddRetentionPolicy = (
    tenantId: string,
    policy: Omit<
      RetentionPolicy,
      'id' | 'tenantId' | 'lastRunAt' | 'messagesEvaluated' | 'messagesPurgedCount' | 'createdAt'
    >
  ) => {
    const created: RetentionPolicy = {
      ...policy,
      id: createUniqueId('ret'),
      tenantId,
      lastRunAt: 'Scheduled (04:00 UTC)',
      messagesEvaluated: 0,
      messagesPurgedCount: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setTenants((prev) =>
      prev.map((ten) =>
        ten.id === tenantId
          ? {
              ...ten,
              retentionPolicies: [created, ...ten.retentionPolicies],
              auditLogs: appendAudit(
                ten,
                'RETENTION_POLICY_CREATED',
                `${created.name} (${created.targetFolder}, ${created.retentionDays}d -> ${created.action})`
              ),
            }
          : ten
      )
    );
    notify(`Created retention policy "${created.name}".`);
  };

  const handleUpdateRetentionPolicy = (tenantId: string, updated: RetentionPolicy) => {
    setTenants((prev) =>
      prev.map((ten) =>
        ten.id === tenantId
          ? {
              ...ten,
              retentionPolicies: ten.retentionPolicies.map((p) =>
                p.id === updated.id ? updated : p
              ),
              auditLogs: appendAudit(
                ten,
                'RETENTION_POLICY_UPDATED',
                `${updated.name} (${updated.retentionDays}d -> ${updated.action})`
              ),
            }
          : ten
      )
    );
    notify(`Updated retention policy "${updated.name}".`);
  };

  const handleToggleRetentionPolicy = (tenantId: string, policyId: string) => {
    let polName = '';
    let nextEnabled = false;
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextList = ten.retentionPolicies.map((p) => {
          if (p.id !== policyId) return p;
          polName = p.name;
          nextEnabled = !p.enabled;
          return { ...p, enabled: nextEnabled };
        });
        return {
          ...ten,
          retentionPolicies: nextList,
          auditLogs: appendAudit(
            ten,
            nextEnabled ? 'RETENTION_POLICY_ENABLED' : 'RETENTION_POLICY_PAUSED',
            `retention:${polName}`
          ),
        };
      })
    );
    notify(`Retention policy "${polName}": ${nextEnabled ? 'Enforced' : 'Paused'}.`);
  };

  const handleDeleteRetentionPolicy = (tenantId: string, policyId: string) => {
    let removedName = '';
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const target = ten.retentionPolicies.find((p) => p.id === policyId);
        if (target) removedName = target.name;
        return {
          ...ten,
          retentionPolicies: ten.retentionPolicies.filter((p) => p.id !== policyId),
          auditLogs: appendAudit(
            ten,
            'RETENTION_POLICY_DELETED',
            `retention:${target?.name ?? policyId}`
          ),
        };
      })
    );
    notify(`Deleted retention policy "${removedName || policyId}".`);
  };

  const handleRunRetentionSweep = (tenantId: string) => {
    let sweptPolicies = 0;
    let totalActed = 0;
    const runTimestamp = formatUtcTimestamp();

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextPolicies = ten.retentionPolicies.map((pol, idx) => {
          if (!pol.enabled) return pol;
          sweptPolicies += 1;
          const newlyScanned = 1200 + ((idx + 1) * 437);
          const newlyActed = Math.max(12, Math.round(newlyScanned * (pol.retentionDays <= 30 ? 0.08 : 0.025)));
          totalActed += newlyActed;
          return {
            ...pol,
            lastRunAt: runTimestamp,
            messagesEvaluated: pol.messagesEvaluated + newlyScanned,
            messagesPurgedCount: pol.messagesPurgedCount + newlyActed,
          };
        });
        return {
          ...ten,
          retentionPolicies: nextPolicies,
          auditLogs: appendAudit(
            ten,
            'RETENTION_SWEEP_EXECUTED',
            `${sweptPolicies} active policies · ${totalActed.toLocaleString()} messages processed`
          ),
        };
      })
    );

    if (sweptPolicies > 0) {
      notify(
        `Retention sweep completed across ${sweptPolicies} active ${
          sweptPolicies === 1 ? 'policy' : 'policies'
        } (${totalActed.toLocaleString()} aged messages processed).`
      );
    }
  };

  // External OAuth2 / OIDC Authentication Provider Handlers
  const handleAddAuthProvider = (tenantId: string, provider: NewAuthProviderInput) => {
    const created: AuthProvider = {
      ...provider,
      id: createUniqueId('idp'),
      tenantId,
      status: 'Pending Test',
      lastTestedAt: 'Not tested yet',
      activeSsoUsers: 0,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const normalized = created.isDefaultSso
          ? ten.authProviders.map((p) => ({ ...p, isDefaultSso: false }))
          : ten.authProviders;
        return {
          ...ten,
          authProviders: [created, ...normalized],
          auditLogs: appendAudit(
            ten,
            'SSO_PROVIDER_ADDED',
            `${created.name} (${created.protocol} · ${created.vendor})`
          ),
        };
      })
    );
    notify(`Added ${created.protocol} identity provider "${created.name}".`);
  };

  const handleUpdateAuthProvider = (tenantId: string, updated: AuthProvider) => {
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextList = ten.authProviders.map((p) => {
          if (p.id === updated.id) return { ...updated, status: 'Pending Test' as const };
          return updated.isDefaultSso ? { ...p, isDefaultSso: false } : p;
        });
        return {
          ...ten,
          authProviders: nextList,
          auditLogs: appendAudit(
            ten,
            'SSO_PROVIDER_UPDATED',
            `${updated.name} (${updated.protocol} · client:${updated.clientId})`
          ),
        };
      })
    );
    notify(`Updated identity provider "${updated.name}". Run Test OIDC to re-verify.`);
  };

  const handleToggleAuthProvider = (tenantId: string, providerId: string) => {
    let idpName = '';
    let nextEnabled = false;
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextList = ten.authProviders.map((p) => {
          if (p.id !== providerId) return p;
          idpName = p.name;
          nextEnabled = !p.enabled;
          return {
            ...p,
            enabled: nextEnabled,
            isDefaultSso: nextEnabled ? p.isDefaultSso : false,
          };
        });
        return {
          ...ten,
          authProviders: nextList,
          auditLogs: appendAudit(
            ten,
            nextEnabled ? 'SSO_PROVIDER_ENABLED' : 'SSO_PROVIDER_DISABLED',
            `idp:${idpName}`
          ),
        };
      })
    );
    notify(`Identity provider "${idpName}": ${nextEnabled ? 'Enabled' : 'Disabled'}.`);
  };

  const handleSetDefaultAuthProvider = (tenantId: string, providerId: string) => {
    let idpName = '';
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextList = ten.authProviders.map((p) => {
          const isTarget = p.id === providerId;
          if (isTarget) idpName = p.name;
          return { ...p, isDefaultSso: isTarget };
        });
        return {
          ...ten,
          authProviders: nextList,
          auditLogs: appendAudit(ten, 'SSO_DEFAULT_PROVIDER_CHANGED', `idp:${idpName}`),
        };
      })
    );
    if (idpName) {
      notify(`Set "${idpName}" as the default tenant SSO login provider.`);
    }
  };

  const handleDeleteAuthProvider = (tenantId: string, providerId: string) => {
    let removedName = '';
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const target = ten.authProviders.find((p) => p.id === providerId);
        if (target) removedName = target.name;
        const remaining = ten.authProviders.filter((p) => p.id !== providerId);
        const promoted =
          target?.isDefaultSso && remaining.length > 0
            ? remaining.map((p, idx) => (idx === 0 && p.enabled ? { ...p, isDefaultSso: true } : p))
            : remaining;
        return {
          ...ten,
          authProviders: promoted,
          auditLogs: appendAudit(
            ten,
            'SSO_PROVIDER_DELETED',
            `idp:${target?.name ?? providerId}`
          ),
        };
      })
    );
    notify(`Removed identity provider "${removedName || providerId}".`);
  };

  const handleTestAuthProvider = (tenantId: string, providerId: string) => {
    const testedAt = formatUtcTimestamp();
    let resultLabel = '';
    let isValid = false;

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextList = ten.authProviders.map((p) => {
          if (p.id !== providerId) return p;
          resultLabel = p.name;
          const urlsValid =
            validateExternalHttpsUrl(p.issuerUrl, 'Issuer').valid &&
            validateExternalHttpsUrl(p.authorizationUrl, 'Authorization').valid &&
            validateExternalHttpsUrl(p.tokenUrl, 'Token').valid &&
            (!p.jwksUri || validateExternalHttpsUrl(p.jwksUri, 'JWKS').valid) &&
            Boolean(p.clientId.trim());
          isValid = urlsValid;
          return {
            ...p,
            status: urlsValid ? ('Verified' as const) : ('Misconfigured' as const),
            lastTestedAt: testedAt,
          };
        });
        return {
          ...ten,
          authProviders: nextList,
          auditLogs: appendAudit(
            ten,
            isValid ? 'SSO_PROVIDER_VERIFIED' : 'SSO_PROVIDER_TEST_FAILED',
            `idp:${resultLabel}`
          ),
        };
      })
    );

    if (resultLabel) {
      notify(
        isValid
          ? `Verified HTTPS endpoints & discovery configuration for "${resultLabel}".`
          : `Verification failed for "${resultLabel}". Review HTTPS endpoint URLs and Client ID.`
      );
    }
  };

  const handleAddDomain = (tenantId: string, domainFqdn: string) => {
    const targetTenantCheck = tenants.find((ten) => ten.id === tenantId);
    if (targetTenantCheck) {
      const effectiveLicense = getEffectiveSaasLicense(targetTenantCheck);
      if (effectiveLicense.status === 'Suspended') {
        notify('Cannot add new domains while the tenant SaaS license is Suspended.');
        return;
      }
      if (targetTenantCheck.domains.length >= effectiveLicense.maxDomains) {
        notify(
          `Domain entitlement limit reached (${targetTenantCheck.domains.length}/${effectiveLicense.maxDomains}). Increase Max Authorized Domains in SaaS Engine.`
        );
        return;
      }
    }
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const selector = `m${new Date().getFullYear()}k1`;
        const newDomain = {
          id: createUniqueId('dom'),
          domain: domainFqdn,
          isPrimary: false,
          status: 'pending' as const,
          mailboxesCount: 0,
          dkimRotationDays: 90,
          addedAt: new Date().toISOString().slice(0, 10),
          records: [
            {
              id: createUniqueId('dns-mx'),
              type: 'MX' as const,
              purpose: 'MX' as const,
              host: '@',
              value: 'mx1.alphanova-edge.net',
              priority: 10,
              status: 'pending' as const,
            },
            {
              id: createUniqueId('dns-spf'),
              type: 'TXT' as const,
              purpose: 'SPF' as const,
              host: '@',
              value: 'v=spf1 include:_spf.alphanova-edge.net -all',
              status: 'pending' as const,
            },
            {
              id: createUniqueId('dns-dkim'),
              type: 'TXT' as const,
              purpose: 'DKIM' as const,
              host: `${selector}._domainkey`,
              value: 'v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA5wX4...',
              status: 'pending' as const,
            },
            {
              id: createUniqueId('dns-dmarc'),
              type: 'TXT' as const,
              purpose: 'DMARC' as const,
              host: '_dmarc',
              value: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${domainFqdn}`,
              status: 'pending' as const,
            },
          ],
        };
        return {
          ...ten,
          domains: [...ten.domains, newDomain],
          auditLogs: appendAudit(ten, 'DOMAIN_REGISTERED', `domain:${domainFqdn}`),
        };
      })
    );
    notify(`Generated DNS records for ${domainFqdn}.`);
  };

  const handleVerifyDomainDns = (tenantId: string, domainId: string) => {
    let verifiedName = '';
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const updatedDomains = ten.domains.map((dom) => {
          if (dom.id !== domainId) return dom;
          verifiedName = dom.domain;
          return {
            ...dom,
            status: 'verified' as const,
            records: dom.records.map((r) => ({ ...r, status: 'verified' as const })),
          };
        });
        return {
          ...ten,
          domains: updatedDomains,
          auditLogs: appendAudit(ten, 'DNS_RECORDS_VERIFIED', `domain:${verifiedName}`),
        };
      })
    );
    notify(`Verified MX, SPF, DKIM, and DMARC records for ${verifiedName}.`);
  };

  const handleProvisionUser = (
    tenantId: string,
    user: Omit<ManagedUser, 'id' | 'lastLogin' | 'quotaUsedGb'>
  ) => {
    const targetTenantCheck = tenants.find((ten) => ten.id === tenantId);
    if (targetTenantCheck) {
      const effectiveLicense = getEffectiveSaasLicense(targetTenantCheck);
      if (effectiveLicense.status === 'Suspended') {
        notify('Cannot provision new mailboxes while the tenant SaaS license is Suspended.');
        return;
      }
      if (
        effectiveLicense.enforceSeatCap &&
        targetTenantCheck.seatsUsed >= effectiveLicense.seatsLicensed
      ) {
        notify(
          `Seat cap reached (${targetTenantCheck.seatsUsed}/${effectiveLicense.seatsLicensed}). Increase licensed seats in SaaS Engine first.`
        );
        return;
      }
    }

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const resolvedGender = inferGenderFromName(user.name, user.gender);
        const created: ManagedUser = {
          ...user,
          gender: resolvedGender,
          avatar: buildMailboxAvatar(user.name, resolvedGender),
          id: createUniqueId('usr'),
          lastLogin: user.welcomeInviteSent
            ? 'Never (Invite Sent)'
            : 'Pending First Login',
          quotaUsedGb: 0.0,
          aliases: user.aliases ?? [],
        };
        const effectiveDlp = getEffectiveMailboxDlpPolicy(created);
        const detailSummary = [
          `mailbox:${user.email}`,
          `${user.quotaLimitGb}GB`,
          user.storageTier ?? 'Standard SSD',
          `maxAtt:${effectiveDlp.maxAttachmentSizeMb}MB`,
          `dlp:${effectiveDlp.defaultClassification}/${effectiveDlp.externalShareAction}`,
          user.aliases.length > 0 ? `${user.aliases.length} alias(es)` : null,
        ]
          .filter(Boolean)
          .join(' · ');
        return {
          ...ten,
          seatsUsed: ten.seatsUsed + 1,
          users: [created, ...ten.users],
          auditLogs: appendAudit(ten, 'MAILBOX_PROVISIONED', detailSummary),
        };
      })
    );
    const targetTenant = tenants.find((ten) => ten.id === tenantId);
    void provisionDirectoryUser({
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      title: user.title,
      tenantId,
      tenantName: targetTenant?.name,
      quotaLimitGb: user.quotaLimitGb,
      aliases: user.aliases,
    }).then((provisioned) => {
      if (provisioned) {
        void fetchAuthStatus()
          .then((status) => setAuthStatus(status))
          .catch(() => {});
      }
    });
    const provisionedDlp = getEffectiveMailboxDlpPolicy(user);
    notify(
      `Provisioned mailbox ${user.email} (${user.role} · ${user.quotaLimitGb} GB · Max attachment ${provisionedDlp.maxAttachmentSizeMb} MB · DLP ${provisionedDlp.defaultClassification}).`
    );
  };

  const handleUpdateUserDlpPolicy = (
    tenantId: string,
    userId: string,
    dlpPolicy: MailboxDlpPolicy
  ) => {
    if (activeUser.role !== 'Super Admin' && activeUser.role !== 'Tenant Admin') {
      notify('Only Tenant Admins or Super Admins can modify mailbox attachment & DLP norms.');
      return;
    }

    let updatedEmail = '';
    const stampedPolicy: MailboxDlpPolicy = {
      ...dlpPolicy,
      configuredByRole: activeUser.role,
      updatedAt: new Date().toISOString(),
    };

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextUsers = ten.users.map((u) => {
          if (u.id !== userId) return u;
          updatedEmail = u.email;
          return { ...u, dlpPolicy: stampedPolicy };
        });
        return {
          ...ten,
          users: nextUsers,
          auditLogs: appendAudit(
            ten,
            'MAILBOX_DLP_POLICY_UPDATED',
            `mailbox:${updatedEmail} · maxAtt:${stampedPolicy.maxAttachmentSizeMb}MB · default:${stampedPolicy.defaultClassification} · allowed:[${stampedPolicy.allowedClassifications.join(',')}] · external:${stampedPolicy.externalShareAction} · by:${activeUser.role}`
          ),
        };
      })
    );

    notify(
      `Updated DLP norms for ${updatedEmail}: max ${stampedPolicy.maxAttachmentSizeMb} MB attachment, default ${stampedPolicy.defaultClassification} (${stampedPolicy.externalShareAction}).`
    );
  };

  const handleUpdateUser = (tenantId: string, updatedUser: ManagedUser) => {
    if (activeUser.role !== 'Super Admin' && activeUser.role !== 'Tenant Admin') {
      notify('Only Tenant Admins or Super Admins can edit existing mailbox features.');
      return;
    }
    if (activeUser.role !== 'Super Admin' && tenantId !== activeUser.tenantId) {
      notify('Tenant Admins can only modify mailboxes within their own tenant.');
      return;
    }

    const resolvedGender = inferGenderFromName(updatedUser.name, updatedUser.gender);
    const syncedUser: ManagedUser = {
      ...updatedUser,
      gender: resolvedGender,
      avatar: buildMailboxAvatar(updatedUser.name, resolvedGender),
    };

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        return {
          ...ten,
          users: ten.users.map((u) => (u.id === syncedUser.id ? syncedUser : u)),
          auditLogs: appendAudit(
            ten,
            'MAILBOX_FEATURES_UPDATED',
            `mailbox:${syncedUser.email} · gender:${resolvedGender} · quota:${syncedUser.quotaLimitGb}GB · tier:${
              syncedUser.storageTier ?? 'Standard SSD'
            } · protocols:${(syncedUser.protocols ?? []).join('/')} · by:${activeUser.role}`
          ),
        };
      })
    );

    if (
      authenticatedUser &&
      authenticatedUser.email.toLowerCase() === syncedUser.email.toLowerCase()
    ) {
      setAuthenticatedUser((prev) =>
        prev
          ? {
              ...prev,
              name: syncedUser.name,
              gender: syncedUser.gender,
              avatar: syncedUser.avatar,
            }
          : prev
      );
    }

    notify(`Saved mailbox feature & avatar updates for ${syncedUser.email} (${resolvedGender}).`);
  };

  const handleUpdateUserRbac = (
    tenantId: string,
    userId: string,
    role: MailboxUserRole,
    rbacPolicy: UserRbacPolicy,
    nextStatus?: ManagedUser['status']
  ) => {
    if (activeUser.role !== 'Super Admin' && activeUser.role !== 'Tenant Admin') {
      notify('Only Tenant Admins or Super Admins can edit user-wise RBAC.');
      return;
    }
    if (activeUser.role !== 'Super Admin' && tenantId !== activeUser.tenantId) {
      notify('Tenant Admins cannot modify RBAC outside their own tenant.');
      return;
    }
    if (activeUser.role !== 'Super Admin' && role === 'Super Admin') {
      notify('Tenant Admins cannot assign the Super Admin role.');
      return;
    }

    let updatedEmail = '';
    let resolvedStatus: ManagedUser['status'] | undefined = nextStatus;
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextUsers = ten.users.map((u) => {
          if (u.id !== userId) return u;
          if (activeUser.role !== 'Super Admin' && u.role === 'Super Admin') return u;
          updatedEmail = u.email;
          resolvedStatus = nextStatus ?? u.status;
          return { ...u, role, rbacPolicy, status: resolvedStatus };
        });
        if (!updatedEmail) return ten;
        const domainSummary = rbacPolicy.allowAllTenantDomains
          ? 'ALL_TENANT_DOMAINS'
          : rbacPolicy.allowedDomains.length > 0
            ? rbacPolicy.allowedDomains.join(',')
            : 'NONE';
        return {
          ...ten,
          users: nextUsers,
          auditLogs: appendAudit(
            ten,
            'USER_RBAC_UPDATED',
            `mailbox:${updatedEmail} · role:${role} · state:${resolvedStatus ?? 'Active'} · domains:[${domainSummary}] · dns:${rbacPolicy.dnsAccessLevel} · perms:${rbacPolicy.permissions.length} · by:${activeUser.role}`
          ),
        };
      })
    );

    if (!updatedEmail) return;

    if (authenticatedUser && authenticatedUser.email.toLowerCase() === updatedEmail.toLowerCase()) {
      setAuthenticatedUser((prev) => (prev ? { ...prev, role } : prev));
    }

    void updateDirectoryUserRbac({
      email: updatedEmail,
      role,
      allowedDomains: rbacPolicy.allowedDomains,
      dnsAccessLevel: rbacPolicy.dnsAccessLevel,
      permissions: rbacPolicy.permissions,
    });

    const domainText = rbacPolicy.allowAllTenantDomains
      ? 'all tenant domains'
      : rbacPolicy.allowedDomains.length > 0
        ? rbacPolicy.allowedDomains.join(', ')
        : 'no domain/DNS access';
    notify(
      `Updated RBAC for ${updatedEmail}: ${role} · State: ${resolvedStatus ?? 'Active'} · Domain scope: ${domainText} (DNS: ${rbacPolicy.dnsAccessLevel}).`
    );
  };

  const handleUpdateSaasLicense = (tenantId: string, license: SaasLicenseConfig) => {
    if (activeUser.role !== 'Super Admin') {
      notify('Only Super Admins can modify tenant SaaS licensing entitlements.');
      return;
    }
    const monthlySpendUsd = calculateEstimatedMonthlySpend(license);
    const showLanding = license.showProductLandingPage !== false;
    setShowProductLandingForCustomers(showLanding);
    saveShowProductLanding(showLanding);
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        return {
          ...ten,
          plan: license.plan,
          seatsAllocated: license.seatsLicensed,
          storageQuotaTb: license.storagePoolTb,
          monthlySpendUsd,
          saasLicense: {
            ...license,
            showProductLandingPage: showLanding,
            updatedAt: new Date().toISOString(),
            updatedBy: activeUser.email,
          },
          auditLogs: appendAudit(
            ten,
            'SAAS_LICENSE_UPDATED',
            `plan:${license.plan} · status:${license.status} · seats:${license.seatsLicensed} · maxDomains:${license.maxDomains} · storage:${license.storagePoolTb}TB · landingPage:${showLanding ? 'ON' : 'OFF'} · key:${license.licenseKey}`
          ),
        };
      })
    );
    notify(
      `Saved SaaS license (${license.plan} · ${license.seatsLicensed.toLocaleString()} seats · $${monthlySpendUsd.toLocaleString()}/mo · Product Landing Page: ${showLanding ? 'Enabled' : 'Switched Off for Existing Customers'}).`
    );
  };

  const handleToggleProductLandingForCustomers = (nextEnabled: boolean) => {
    if (!isSuperAdminSession) {
      notify('Only Super Admins can switch the Product Landing Page on or off for existing customers.');
      return;
    }
    setShowProductLandingForCustomers(nextEnabled);
    saveShowProductLanding(nextEnabled);
    setTenants((prev) =>
      prev.map((ten) => {
        const eff = getEffectiveSaasLicense(ten);
        return {
          ...ten,
          saasLicense: {
            ...eff,
            showProductLandingPage: nextEnabled,
            updatedAt: new Date().toISOString(),
            updatedBy: activeUser.email,
          },
          auditLogs:
            ten.id === activeTenantId
              ? appendAudit(
                  ten,
                  'PRODUCT_LANDING_PAGE_TOGGLED',
                  `showProductLandingPage:${nextEnabled ? 'ENABLED' : 'SWITCHED_OFF_FOR_EXISTING_CUSTOMERS'} · by:${activeUser.email}`
                )
              : ten.auditLogs,
        };
      })
    );
    notify(
      nextEnabled
        ? 'Product Landing & Sales Deck enabled as default entry point.'
        : 'Product Landing Page switched off for existing customers (direct login screen enabled).'
    );
  };

  const handleUpdateLandingCompanyConfig = (nextConfig: LandingPageCompanyConfig) => {
    if (!isSuperAdminSession) {
      notify('Only SaaS Super Admins can modify the Product Landing Page company footer & logo.');
      return;
    }
    setLandingCompanyConfig(nextConfig);
    saveLandingCompanyConfig(nextConfig);
    setTenants((prev) =>
      prev.map((ten) =>
        ten.id === activeTenantId
          ? {
              ...ten,
              auditLogs: appendAudit(
                ten,
                'LANDING_COMPANY_FOOTER_UPDATED',
                `company:${nextConfig.companyName} · product:${nextConfig.productName} · by:${activeUser.email}`
              ),
            }
          : ten
      )
    );
    notify(
      `Saved Product Landing Page footer details & logo for ${nextConfig.companyName}.`
    );
  };

  const handleUpdateDomainWhiteLabel = (
    tenantId: string,
    domainName: string,
    whiteLabel: DomainWhiteLabelConfig
  ) => {
    const cleanDomain = domainName.trim().toLowerCase();
    saveDomainWhiteLabelToStorage(cleanDomain, whiteLabel);
    setTenants((prev) =>
      prev.map((ten) => {
        const hasDomain = ten.domains.some((d) => d.domain.toLowerCase() === cleanDomain);
        if (ten.id !== tenantId && !hasDomain) return ten;
        return {
          ...ten,
          domains: ten.domains.map((dom) =>
            dom.domain.toLowerCase() === cleanDomain ? { ...dom, whiteLabel } : dom
          ),
          auditLogs: appendAudit(
            ten,
            'DOMAIN_WHITE_LABEL_UPDATED',
            `domain:@${cleanDomain} · brand:${whiteLabel.brandName} · company:${whiteLabel.companyName} · enabled:${whiteLabel.enabled} · by:${activeUser.email}`
          ),
        };
      })
    );
    notify(
      `Updated white-label branding for @${cleanDomain}: "${whiteLabel.brandName}" (${
        whiteLabel.enabled ? 'Enabled' : 'Disabled'
      }).`
    );
  };

  const handleSuggestDomainWhiteLabel = (
    domainName: string,
    whiteLabel: DomainWhiteLabelConfig
  ) => {
    const cleanDomain = domainName.trim().toLowerCase();
    saveDomainWhiteLabelToStorage(cleanDomain, whiteLabel);
    setTenants((prev) =>
      prev.map((ten) => {
        const hasDomain = ten.domains.some((d) => d.domain.toLowerCase() === cleanDomain);
        if (!hasDomain) return ten;
        return {
          ...ten,
          domains: ten.domains.map((dom) =>
            dom.domain.toLowerCase() === cleanDomain ? { ...dom, whiteLabel } : dom
          ),
          auditLogs: appendAudit(
            ten,
            'CUSTOMER_WHITE_LABEL_SUGGESTION_APPLIED',
            `domain:@${cleanDomain} · brand:${whiteLabel.brandName} · company:${whiteLabel.companyName}`
          ),
        };
      })
    );
  };

  const openCustomerWhiteLabelModal = () => {
    if (!isCurrentUserSuperAdmin) return;
    const resolved = resolveMailboxWhiteLabelByEmail(activeUser.email, tenants);
    const wl = resolved.whiteLabel;
    setModalWlBrandName(wl?.brandName || `${activeTenantName} Mail`);
    setModalWlCompanyName(wl?.companyName || activeTenantName);
    setModalWlLogoUrl(wl?.logoUrl || BRAND_LOGO_PRESETS[1].logoUrl);
    setModalWlTagline(wl?.tagline || `Enterprise Workspace for @${resolved.domain}`);
    setModalWlEnabled(wl ? wl.enabled : true);
    setShowDomainWhiteLabelModal(true);
  };

  const handleUpdateDomainFeatures = (
    tenantId: string,
    domainId: string,
    enabledFeatures: DomainFeatureKey[]
  ) => {
    if (activeUser.role !== 'Super Admin' && activeUser.role !== 'Tenant Admin') {
      notify('Only Tenant Admins or Super Admins can configure domain-wise SaaS features.');
      return;
    }
    if (activeUser.role !== 'Super Admin' && tenantId !== activeUser.tenantId) {
      notify('Cannot modify domain features outside your assigned tenant.');
      return;
    }
    let updatedDomainName = '';
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const nextDomains = ten.domains.map((dom) => {
          if (dom.id !== domainId) return dom;
          updatedDomainName = dom.domain;
          return { ...dom, enabledFeatures: [...enabledFeatures] };
        });
        if (!updatedDomainName) return ten;
        return {
          ...ten,
          domains: nextDomains,
          auditLogs: appendAudit(
            ten,
            'DOMAIN_FEATURES_UPDATED',
            `domain:${updatedDomainName} · modules:${enabledFeatures.length} · [${enabledFeatures.join(',')}] · by:${activeUser.role}`
          ),
        };
      })
    );
    if (updatedDomainName) {
      notify(
        `Saved ${enabledFeatures.length} enabled SaaS module(s) for domain ${updatedDomainName}.`
      );
    }
  };

  const handleDefineTenantAdmin = (
    tenantId: string,
    payload: {
      userId: string;
      assignedDomains: string[];
      allowAllTenantDomains: boolean;
      dnsAccessLevel: DnsAccessLevel;
      setAsPrimaryContact: boolean;
    }
  ) => {
    if (activeUser.role !== 'Super Admin' && activeUser.role !== 'Tenant Admin') {
      notify('Only Super Admins or Tenant Admins can define Tenant Administrators.');
      return;
    }
    if (activeUser.role !== 'Super Admin' && tenantId !== activeUser.tenantId) {
      notify('Cannot define Tenant Admins outside your assigned tenant.');
      return;
    }

    let adminEmail = '';
    let adminRole: MailboxUserRole = 'Tenant Admin';
    const permissions = getDefaultPermissionsForRole('Tenant Admin');

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const targetUser = ten.users.find((u) => u.id === payload.userId);
        if (!targetUser) return ten;
        adminEmail = targetUser.email;
        adminRole = targetUser.role === 'Super Admin' ? 'Super Admin' : 'Tenant Admin';
        const effectiveLicense = getEffectiveSaasLicense(ten);
        const normalizedDomains = payload.assignedDomains.map((d) => d.toLowerCase());
        const nextRbac: UserRbacPolicy = {
          allowedDomains: payload.allowAllTenantDomains
            ? ten.domains.map((d) => d.domain.toLowerCase())
            : normalizedDomains,
          allowAllTenantDomains: payload.allowAllTenantDomains,
          dnsAccessLevel: payload.dnsAccessLevel,
          permissions,
          strictDomainIsolation: !payload.allowAllTenantDomains,
          updatedBy: activeUser.email,
          updatedByRole: activeUser.role === 'Super Admin' ? 'Super Admin' : 'Tenant Admin',
          updatedAt: new Date().toISOString(),
        };

        const nextUsers = ten.users.map((u) =>
          u.id === payload.userId ? { ...u, role: adminRole, rbacPolicy: nextRbac } : u
        );
        const nextDomains = ten.domains.map((dom) => {
          const domLower = dom.domain.toLowerCase();
          if (payload.allowAllTenantDomains || normalizedDomains.includes(domLower)) {
            return { ...dom, assignedTenantAdminEmail: adminEmail };
          }
          return dom;
        });

        return {
          ...ten,
          users: nextUsers,
          domains: nextDomains,
          saasLicense: payload.setAsPrimaryContact
            ? {
                ...effectiveLicense,
                primaryTenantAdminEmail: adminEmail,
                updatedAt: new Date().toISOString(),
                updatedBy: activeUser.email,
              }
            : effectiveLicense,
          auditLogs: appendAudit(
            ten,
            'TENANT_ADMIN_DEFINED',
            `admin:${adminEmail} · role:${adminRole} · domains:[${
              payload.allowAllTenantDomains ? 'ALL' : normalizedDomains.join(',')
            }] · dns:${payload.dnsAccessLevel} · primary:${payload.setAsPrimaryContact}`
          ),
        };
      })
    );

    if (!adminEmail) return;

    void updateDirectoryUserRbac({
      email: adminEmail,
      role: adminRole,
      allowedDomains: payload.assignedDomains,
      dnsAccessLevel: payload.dnsAccessLevel,
      permissions,
    });

    notify(
      `Defined ${adminEmail} as Tenant Admin (${
        payload.allowAllTenantDomains
          ? 'all tenant domains'
          : `${payload.assignedDomains.length} domain(s)`
      }).`
    );
  };

  const handleRevokeTenantAdmin = (tenantId: string, userId: string) => {
    if (activeUser.role !== 'Super Admin' && activeUser.role !== 'Tenant Admin') {
      notify('Only Super Admins or Tenant Admins can revoke Tenant Admin privileges.');
      return;
    }
    let revokedEmail = '';
    const memberPermissions = getDefaultPermissionsForRole('Member');
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const target = ten.users.find((u) => u.id === userId);
        if (!target || target.role !== 'Tenant Admin') return ten;
        revokedEmail = target.email;
        const effectiveLicense = getEffectiveSaasLicense(ten);
        const ownDomain = target.email.split('@')[1]?.toLowerCase();
        const nextRbac: UserRbacPolicy = {
          allowedDomains: ownDomain ? [ownDomain] : [],
          allowAllTenantDomains: false,
          dnsAccessLevel: 'none',
          permissions: memberPermissions,
          strictDomainIsolation: true,
          updatedBy: activeUser.email,
          updatedByRole: activeUser.role === 'Super Admin' ? 'Super Admin' : 'Tenant Admin',
          updatedAt: new Date().toISOString(),
        };
        const nextUsers = ten.users.map((u) =>
          u.id === userId ? { ...u, role: 'Member' as const, rbacPolicy: nextRbac } : u
        );
        const nextDomains = ten.domains.map((dom) =>
          dom.assignedTenantAdminEmail?.toLowerCase() === revokedEmail.toLowerCase()
            ? { ...dom, assignedTenantAdminEmail: undefined }
            : dom
        );
        return {
          ...ten,
          users: nextUsers,
          domains: nextDomains,
          saasLicense:
            effectiveLicense.primaryTenantAdminEmail?.toLowerCase() === revokedEmail.toLowerCase()
              ? { ...effectiveLicense, primaryTenantAdminEmail: undefined }
              : effectiveLicense,
          auditLogs: appendAudit(
            ten,
            'TENANT_ADMIN_REVOKED',
            `mailbox:${revokedEmail} · demotedTo:Member · by:${activeUser.role}`
          ),
        };
      })
    );
    if (!revokedEmail) return;
    void updateDirectoryUserRbac({
      email: revokedEmail,
      role: 'Member',
      allowedDomains: [],
      dnsAccessLevel: 'none',
      permissions: memberPermissions,
    });
    notify(`Revoked Tenant Admin role for ${revokedEmail}; downgraded to Member.`);
  };

  const handleApplyColorTheme = (
    target: 'light' | 'dark' | 'both',
    themeId: AccentColorId
  ) => {
    setMailSettings((prev) => ({
      ...prev,
      accentColor: target === 'both' ? themeId : prev.accentColor,
      lightAccentColor:
        target === 'light' || target === 'both'
          ? themeId
          : prev.lightAccentColor ?? prev.accentColor,
      darkAccentColor:
        target === 'dark' || target === 'both'
          ? themeId
          : prev.darkAccentColor ?? prev.accentColor,
    }));
  };

  const handleSaveTenantThemeConfig = (tenantId: string, config: TenantThemeConfig) => {
    const timestamp = new Date().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    const lightLabel = getColorThemeById(config.lightTheme).label;
    const darkLabel = getColorThemeById(config.darkTheme).label;

    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        return {
          ...ten,
          themeConfig: {
            ...config,
            updatedAt: timestamp,
            updatedBy: activeUser.email,
          },
          auditLogs: appendAudit(
            ten,
            'TENANT_THEME_UPDATED',
            `light:${lightLabel} · dark:${darkLabel} · defaultMode:${config.defaultMode} · userOverride:${config.allowUserOverride ? 'allowed' : 'locked'}`
          ),
        };
      })
    );
    setMailSettings((prev) => ({
      ...prev,
      accentColor: config.lightTheme,
      lightAccentColor: config.lightTheme,
      darkAccentColor: config.darkTheme,
    }));
    setThemeMode(config.defaultMode);
    notify(
      `Saved tenant color theme policy (Light: ${lightLabel}, Dark: ${darkLabel}).`
    );
  };

  const handleResetUserDefaultPassword = (tenantId: string, userEmail?: string) => {
    void resetUserDefaultPassword(
      userEmail ? { email: userEmail } : { tenantId, resetAll: true }
    )
      .then((result) => {
        setTenants((prev) =>
          prev.map((ten) =>
            ten.id === tenantId
              ? {
                  ...ten,
                  auditLogs: appendAudit(
                    ten,
                    'PASSWORD_RESET_DEFAULT',
                    userEmail
                      ? `mailbox:${userEmail} · reset to workspace default (scrypt)`
                      : `tenant:${ten.name} · ${result.resetCount} account(s) reset to workspace default`
                  ),
                }
              : ten
          )
        );
        notify(result.message);
      })
      .catch((err) => {
        notify(
          err instanceof Error ? err.message : 'Unable to reset mailbox password to default.'
        );
      });
  };

  const handleUpdateUserStatus = (
    tenantId: string,
    userId: string,
    status: ManagedUser['status']
  ) => {
    let emailChanged = '';
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const updated = ten.users.map((u) => {
          if (u.id !== userId) return u;
          emailChanged = u.email;
          return { ...u, status };
        });
        return {
          ...ten,
          users: updated,
          auditLogs: appendAudit(
            ten,
            `USER_STATUS_${status.toUpperCase().replace(/\s+/g, '_')}`,
            `mailbox:${emailChanged}`
          ),
        };
      })
    );
    notify(`Updated ${emailChanged} status to ${status}.`);
  };

  const handleAddResource = (
    tenantId: string,
    resource: Omit<ResourceMailbox, 'id' | 'calendarSourceId'>
  ) => {
    const newResId = createUniqueId('res');
    const calSourceId = `cal-${newResId}`;
    const created: ResourceMailbox = {
      ...resource,
      id: newResId,
      calendarSourceId: calSourceId,
    };

    setTenants((prev) =>
      prev.map((ten) =>
        ten.id === tenantId
          ? {
              ...ten,
              resources: [created, ...ten.resources],
              auditLogs: appendAudit(
                ten,
                'RESOURCE_MAILBOX_PROVISIONED',
                `resource:${created.email} (cap:${created.capacity})`
              ),
            }
          : ten
      )
    );

    if (tenantId === activeTenantId) {
      setCalendarSources((prev) => [
        ...prev,
        {
          id: calSourceId,
          name: created.name,
          type: 'resource',
          owner: created.email,
          colorClass: 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100',
          borderClass: 'border-emerald-200 dark:border-emerald-800',
          enabled: true,
        },
      ]);
    }
    notify(`Provisioned resource mailbox ${created.name} and linked to Calendar.`);
  };

  const handleUpdateResource = (tenantId: string, updated: ResourceMailbox) => {
    setTenants((prev) =>
      prev.map((ten) =>
        ten.id === tenantId
          ? {
              ...ten,
              resources: ten.resources.map((r) => (r.id === updated.id ? updated : r)),
              auditLogs: appendAudit(
                ten,
                'RESOURCE_MAILBOX_UPDATED',
                `resource:${updated.email} (cap:${updated.capacity}, ${updated.status})`
              ),
            }
          : ten
      )
    );

    setCalendarSources((prev) =>
      prev.map((src) =>
        src.id === updated.calendarSourceId
          ? { ...src, name: updated.name, owner: updated.email }
          : src
      )
    );
    notify(`Updated resource "${updated.name}".`);
  };

  const handleDeleteResource = (tenantId: string, resourceId: string) => {
    let removedName = '';
    let removedCalId = '';
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const target = ten.resources.find((r) => r.id === resourceId);
        if (target) {
          removedName = target.name;
          removedCalId = target.calendarSourceId;
        }
        return {
          ...ten,
          resources: ten.resources.filter((r) => r.id !== resourceId),
          auditLogs: appendAudit(
            ten,
            'RESOURCE_MAILBOX_DELETED',
            `resource:${target?.email ?? resourceId}`
          ),
        };
      })
    );
    if (removedCalId) {
      setCalendarSources((prev) => prev.filter((s) => s.id !== removedCalId));
    }
    notify(`Removed resource "${removedName || resourceId}".`);
  };

  const handleRebuildSearchIndex = () => {
    setSearchIndex((prev) => {
      const rebuilt = buildSearchIndex(threads, prev.version);
      notify(
        `Rebuilt full-text index: ${rebuilt.totalMessagesIndexed} messages (${rebuilt.totalTokens.toLocaleString()} terms).`
      );
      return rebuilt;
    });
  };

  const handleReleaseQuarantine = (tenantId: string, trace: MessageTraceEntry) => {
    // 1. Update message trace disposition & record compliance journal copy
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const updatedTen: Tenant = {
          ...ten,
          traces: ten.traces.map((tr) =>
            tr.id === trace.id
              ? {
                  ...tr,
                  status: 'Delivered',
                  reason: 'Released from quarantine by administrator.',
                  released: true,
                }
              : tr
          ),
          auditLogs: appendAudit(ten, 'QUARANTINE_RELEASED', `msg:${trace.messageId}`),
        };
        return maybeRecordJournalCopy(updatedTen, {
          originalMessageId: trace.messageId,
          direction: trace.direction,
          sender: trace.sender,
          recipient: trace.recipient,
          subject: trace.subject,
        });
      })
    );

    // 2. Deliver directly into user's Inbox!
    const deliveredThread: EmailThread = {
      id: `thr-rel-${Date.now()}`,
      subject: trace.subject,
      folder: 'inbox',
      labels: ['Security'],
      isUnread: true,
      isStarred: false,
      snippet: `Released from Admin Quarantine (${trace.sender}). Original hold reason: ${trace.reason ?? 'Policy review'}.`,
      updatedAt: formatNowTime(),
      messages: [
        {
          id: `msg-rel-${Date.now()}`,
          from: { name: trace.sender.split('@')[0], email: trace.sender },
          to: [{ name: CURRENT_USER.name, email: CURRENT_USER.email, avatar: CURRENT_USER.avatar }],
          sentAt: new Date().toISOString(),
          displayTime: formatNowTime(),
          bodyParagraphs: [
            `[Released from Enterprise Quarantine by ${CURRENT_USER.email}]`,
            `This message from ${trace.sender} was inspected and released for delivery to your Inbox.`,
            trace.reason ? `Quarantine audit note: ${trace.reason}` : '',
          ].filter(Boolean),
          attachments: [],
          auth: {
            spf: trace.spf,
            dkim: trace.dkim,
            dkimSelector: 'ext',
            dmarc: trace.dmarc,
            dmarcPolicy: 'quarantine',
            tlsVersion: trace.tls,
            mtaSts: 'enforced',
            messageId: trace.messageId,
            returnPath: trace.sender,
            sourceIp: '203.0.113.51',
          },
        },
      ],
    };
    setThreads((prev) => [deliveredThread, ...prev]);
    notify(`Released "${trace.subject}" and delivered to Mail Inbox.`);
  };

  const handlePurgeQuarantine = (tenantId: string, traceId: string) => {
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        return {
          ...ten,
          traces: ten.traces.filter((tr) => tr.id !== traceId),
          auditLogs: appendAudit(ten, 'QUARANTINE_PURGED', `trace:${traceId}`),
        };
      })
    );
    notify('Permanently purged quarantined message.');
  };

  const handleTogglePolicy = (tenantId: string, policyId: string) => {
    let policyTitle = '';
    let nextState = false;
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const updated = ten.policies.map((p) => {
          if (p.id !== policyId) return p;
          policyTitle = p.title;
          nextState = !p.enabled;
          return { ...p, enabled: nextState };
        });
        return {
          ...ten,
          policies: updated,
          auditLogs: appendAudit(
            ten,
            nextState ? 'SECURITY_POLICY_ENABLED' : 'SECURITY_POLICY_DISABLED',
            `policy:${policyTitle}`
          ),
        };
      })
    );
    notify(`${policyTitle}: ${nextState ? 'Enforced' : 'Disabled'}. Logged to Audit Trail.`);
  };

  // Connected Mobile Device Security Handlers (ActiveSync & IMAP/CalDAV)
  const recordDeviceAudit = (action: string, target: string) => {
    setTenants((prev) =>
      prev.map((ten) =>
        ten.id === 'ten-acme'
          ? { ...ten, auditLogs: appendAudit(ten, action, target) }
          : ten
      )
    );
  };

  const handleRevokeDevice = (deviceId: string) => {
    const target = mobileDevices.find((d) => d.id === deviceId);
    if (!target) return;
    const nowStamp = formatUtcTimestamp();
    setMobileDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId ? { ...d, status: 'Revoked', revokedAt: nowStamp } : d
      )
    );
    recordDeviceAudit('DEVICE_ACCESS_REVOKED', `${target.name} (${target.deviceId})`);
    notify(`Revoked ${target.protocol} access for "${target.name}".`);
  };

  const handleRequestDeviceWipe = (deviceId: string, scope: DeviceWipeScope) => {
    const target = mobileDevices.find((d) => d.id === deviceId);
    if (!target) return;
    const nowStamp = formatUtcTimestamp();
    setMobileDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              status: 'Wipe Pending',
              wipeScope: scope,
              wipeRequestedAt: nowStamp,
            }
          : d
      )
    );
    recordDeviceAudit(
      'DEVICE_REMOTE_WIPE_QUEUED',
      `${target.name} (${target.deviceId} · ${scope === 'full_device' ? 'full_factory' : 'account_only'})`
    );
    notify(
      `Queued remote ${
        scope === 'full_device' ? 'factory wipe' : 'account data wipe'
      } for "${target.name}".`
    );
  };

  const handleCancelDeviceWipe = (deviceId: string) => {
    const target = mobileDevices.find((d) => d.id === deviceId);
    if (!target) return;
    setMobileDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              status: 'Active',
              wipeRequestedAt: undefined,
              wipeScope: undefined,
            }
          : d
      )
    );
    recordDeviceAudit('DEVICE_REMOTE_WIPE_CANCELLED', `${target.name} (${target.deviceId})`);
    notify(`Cancelled pending remote wipe for "${target.name}".`);
  };

  const handleCompleteDeviceWipe = (deviceId: string) => {
    const target = mobileDevices.find((d) => d.id === deviceId);
    if (!target) return;
    const nowStamp = formatUtcTimestamp();
    setMobileDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              status: 'Wiped',
              wipeCompletedAt: nowStamp,
              revokedAt: nowStamp,
            }
          : d
      )
    );
    recordDeviceAudit('DEVICE_REMOTE_WIPE_COMPLETED', `${target.name} (${target.deviceId})`);
    notify(`Remote wipe acknowledged by "${target.name}". Access permanently revoked.`);
  };

  const handleRestoreDevice = (deviceId: string) => {
    const target = mobileDevices.find((d) => d.id === deviceId);
    if (!target) return;
    setMobileDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId ? { ...d, status: 'Active', revokedAt: undefined } : d
      )
    );
    recordDeviceAudit('DEVICE_ACCESS_RESTORED', `${target.name} (${target.deviceId})`);
    notify(`Restored ${target.protocol} sync access for "${target.name}".`);
  };

  const handleRemoveDevice = (deviceId: string) => {
    const target = mobileDevices.find((d) => d.id === deviceId);
    setMobileDevices((prev) => prev.filter((d) => d.id !== deviceId));
    if (target) {
      recordDeviceAudit('DEVICE_PARTNERSHIP_REMOVED', `${target.name} (${target.deviceId})`);
      notify(`Removed "${target.name}" from connected devices.`);
    }
  };

  const handleStartMailboxExport = (options: {
    format: MailboxExportFormat;
    scope: MailboxExportScope;
    includeAttachmentsMeta: boolean;
  }) => {
    const jobId = createUniqueId('exp');
    const snapshotThreads = [...threadsRef.current];
    const scoped = filterThreadsForExport(snapshotThreads, options.scope);
    const messagesCount = scoped.reduce((acc, t) => acc + t.messages.length, 0);
    const dateSlug = new Date().toISOString().slice(0, 10);
    const safeEmailSlug = activeUser.email.replace(/[^a-z0-9._-]/gi, '_');
    const pendingFilename = `alphanova-mailbox-${safeEmailSlug}-${dateSlug}.${options.format}`;

    const queuedJob: MailboxExportJob = {
      id: jobId,
      format: options.format,
      scope: options.scope,
      includeAttachmentsMeta: options.includeAttachmentsMeta,
      status: 'queued',
      progressPct: 12,
      stageLabel: 'Scanning mailbox folders & metadata...',
      threadsCount: scoped.length,
      messagesCount,
      sizeBytes: 0,
      filename: pendingFilename,
      createdAt: formatNowTime(),
    };

    setExportJobs((prev) => [queuedJob, ...prev]);
    notify(`Background ${options.format.toUpperCase()} mailbox export started.`);

    const t1 = window.setTimeout(() => {
      setExportJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: 'processing',
                progressPct: 54,
                stageLabel:
                  options.format === 'mbox'
                    ? 'Serializing RFC 4155 MBOX headers & bodies...'
                    : 'Serializing JSON conversation records...',
              }
            : j
        )
      );
    }, 650);

    const t2 = window.setTimeout(() => {
      setExportJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: 'processing',
                progressPct: 86,
                stageLabel: 'Computing archive integrity digest...',
              }
            : j
        )
      );
    }, 1350);

    const t3 = window.setTimeout(() => {
      const artifact = buildMailboxExportArtifact(
        snapshotThreads,
        {
          name: activeUser.name,
          email: activeUser.email,
          tenantName: activeUser.tenantName,
        },
        options
      );
      setExportJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: 'ready',
                progressPct: 100,
                stageLabel: 'Archive ready for download',
                threadsCount: artifact.threadsCount,
                messagesCount: artifact.messagesCount,
                sizeBytes: artifact.sizeBytes,
                filename: artifact.filename,
                sha256Preview: artifact.sha256Preview,
                completedAt: formatNowTime(),
                payload: artifact.payload,
              }
            : j
        )
      );
      recordDeviceAudit(
        'MAILBOX_EXPORT_GENERATED',
        `${artifact.filename} (${artifact.messagesCount} msgs · ${options.format.toUpperCase()})`
      );
      notify(`Mailbox export ready: ${artifact.filename} (open Profile Settings → Export Mailbox to download).`);
    }, 2000);

    exportTimersRef.current.push(t1, t2, t3);
  };

  const handleDeleteExportJob = (jobId: string) => {
    setExportJobs((prev) => prev.filter((j) => j.id !== jobId));
    notify('Removed mailbox export archive record.');
  };

  const handleCycleThemeMode = () => {
    setThemeMode((prev) => (prev === 'light' ? 'dark' : prev === 'dark' ? 'system' : 'light'));
  };

  const handleResetDemo = () => {
    if (!isCurrentUserSuperAdmin) return;
    setThreads(INITIAL_THREADS);
    setCustomFolders(INITIAL_CUSTOM_FOLDERS);
    setSmartFolders(INITIAL_SMART_FOLDERS);
    setRules(INITIAL_RULES);
    setAutoArchiveRules(INITIAL_AUTO_ARCHIVE_RULES);
    setMobileDevices(INITIAL_MOBILE_DEVICES);
    setExportJobs([]);
    setReadReceipts(resetReadReceiptBackend());
    setSyncState({
      enabled: true,
      intervalSeconds: 30,
      lastSyncAt: 'Not synced yet',
      syncCount: 0,
      lastRunArchivedCount: 0,
      totalAutoArchived: 42,
    });
    setSignatures(INITIAL_SIGNATURES);
    setTemplates(INITIAL_TEMPLATES);
    setCalendarSources(INITIAL_CALENDAR_SOURCES);
    setCalendarEvents(INITIAL_CALENDAR_EVENTS);
    setContacts(INITIAL_CONTACTS);
    setTasks(INITIAL_TASKS);
    setTaskCategories(INITIAL_TASK_CATEGORIES);
    setTenants(INITIAL_TENANTS);
    setActiveTenantId(INITIAL_TENANTS[0].id);
    setActiveFolder('inbox');
    setActiveLabel(null);
    setActiveSmartFolderId(null);
    setSelectedThreadId(INITIAL_THREADS[0]?.id ?? null);
    setShowProfileMenu(false);
    notify('Workspace reset to default enterprise dataset.');
  };

  const handleAuthenticated = (session: AuthSessionResult) => {
    const matchedDirectoryUser = tenants
      .flatMap((t) => t.users)
      .find((u) => u.email.toLowerCase() === session.user.email.toLowerCase());
    const resolvedGender = inferGenderFromName(
      session.user.name,
      matchedDirectoryUser?.gender ?? session.user.gender
    );
    const enrichedUser: AuthenticatedMailboxUser = {
      ...session.user,
      gender: resolvedGender,
      avatar: buildMailboxAvatar(session.user.name, resolvedGender),
    };
    setAuthenticatedUser(enrichedUser);
    if (enrichedUser.role === 'Super Admin') {
      setSuperAdminOriginUser(enrichedUser);
    } else {
      if (!enrichedUser.impersonatedBy) {
        setSuperAdminOriginUser(null);
      }
      if (enrichedUser.role !== 'Tenant Admin') {
        setIsNavRailHovered(false);
        setSection('mail');
      }
    }
    setSignedOutNotice(null);
    setAuthStatus((prev) => (prev ? { ...prev, requiresInitialSetup: false } : prev));
    const matchedTenant = tenants.find((t) => t.id === session.user.tenantId);
    if (matchedTenant) {
      setActiveTenantId(matchedTenant.id);
    }
    const targetTenantId = matchedTenant?.id ?? tenants[0]?.id;
    if (targetTenantId) {
      setTenants((prev) =>
        prev.map((t) =>
          t.id === targetTenantId
            ? {
                ...t,
                auditLogs: [
                  {
                    id: createUniqueId('aud-login'),
                    timestamp: formatUtcTimestamp(),
                    actor: session.user.email,
                    action: 'Mailbox Signed In',
                    target: `${session.user.name} (${session.user.role}) · ${session.user.authMethod}`,
                    ipAddress: '198.51.100.40',
                    outcome: 'Success' as const,
                  },
                  ...t.auditLogs,
                ],
              }
            : t
        )
      );
    }
    if (!hasCompletedOnboarding(session.user.email)) {
      setSection('mail');
      setWorkspaceMinimized(false);
      setShowOnboardingTour(true);
    } else {
      setShowOnboardingTour(false);
    }
    notify(`Signed in to AlphaNova Mail as ${session.user.name} (${session.user.email}).`);
  };

  const handleSuperAdminSwitchMailbox = async (
    targetUser: ManagedUser,
    targetTenant?: Tenant
  ) => {
    if (!isSuperAdminSession) {
      notify('Only Super Admin users are authorized for one-click mailbox switchover.');
      return;
    }

    const resolvedTenant =
      targetTenant ??
      tenants.find((t) =>
        t.users.some((u) => u.email.toLowerCase() === targetUser.email.toLowerCase())
      ) ??
      tenants.find((t) => t.id === activeTenantId) ??
      tenants[0];

    if (activeUser.role === 'Super Admin' && !superAdminOriginUser) {
      setSuperAdminOriginUser(activeUser);
    }

    const targetGender = inferGenderFromName(targetUser.name, targetUser.gender);
    const targetAvatar = buildMailboxAvatar(targetUser.name, targetGender);

    setSwitchingMailboxEmail(targetUser.email);
    try {
      const switchedSession = await switchMailboxAsSuperAdmin({
        email: targetUser.email,
        name: targetUser.name,
        role: targetUser.role,
        department: targetUser.department,
        tenantId: resolvedTenant?.id ?? activeUser.tenantId,
        tenantName: resolvedTenant?.name ?? activeUser.tenantName,
        avatar: targetAvatar,
      });
      setAuthenticatedUser({
        ...switchedSession.user,
        gender: targetGender,
        avatar: targetAvatar,
      });
      if (resolvedTenant) {
        setActiveTenantId(resolvedTenant.id);
      }
    } catch {
      // Fallback seamless session switchover if user was locally created
      const originEmail =
        superAdminOriginUser?.email ?? activeUser.impersonatedBy ?? activeUser.email;
      const fallbackUser: AuthenticatedMailboxUser = {
        name: targetUser.name,
        email: targetUser.email,
        gender: targetGender,
        role: targetUser.role,
        title: `${targetUser.role} · ${targetUser.department}`,
        department: targetUser.department,
        tenantId: resolvedTenant?.id ?? activeUser.tenantId,
        tenantName: resolvedTenant?.name ?? activeUser.tenantName,
        avatar: targetAvatar,
        quotaUsedGb: targetUser.quotaUsedGb,
        quotaLimitGb: targetUser.quotaLimitGb,
        authMethod: 'Super Admin Switchover',
        sessionStartedAt: new Date().toISOString(),
        impersonatedBy:
          targetUser.email.toLowerCase() === originEmail.toLowerCase()
            ? undefined
            : originEmail,
      };
      setAuthenticatedUser(fallbackUser);
      if (resolvedTenant) {
        setActiveTenantId(resolvedTenant.id);
      }
    } finally {
      setSwitchingMailboxEmail(null);
      setShowQuickMailboxSwitcher(false);
      setShowProfileMenu(false);
      if (targetUser.role !== 'Super Admin' && targetUser.role !== 'Tenant Admin') {
        setIsNavRailHovered(false);
        setSection('mail');
      }
    }

    const auditTenantId = resolvedTenant?.id ?? activeTenantId;
    const actorEmail =
      superAdminOriginUser?.email ?? activeUser.impersonatedBy ?? activeUser.email;
    setTenants((prev) =>
      prev.map((t) =>
        t.id === auditTenantId
          ? {
              ...t,
              auditLogs: [
                {
                  id: createUniqueId('aud-switchover'),
                  timestamp: formatUtcTimestamp(),
                  actor: actorEmail,
                  action: 'SUPERADMIN_MAILBOX_SWITCHOVER',
                  target: `1-Click Switchover to ${targetUser.name} (${targetUser.email}) · Role: ${targetUser.role}`,
                  ipAddress: '198.51.100.40',
                  outcome: 'Success' as const,
                },
                ...t.auditLogs,
              ],
            }
          : t
      )
    );

    notify(
      `Super Admin 1-Click Switchover active: Now logged in to ${targetUser.name} (${targetUser.email}) mailbox.`
    );
  };

  const handleReturnToSuperAdminMailbox = async () => {
    const originEmail =
      superAdminOriginUser?.email ?? activeUser.impersonatedBy ?? CURRENT_USER.email;
    for (const tenantItem of tenants) {
      const found = tenantItem.users.find(
        (u) => u.email.toLowerCase() === originEmail.toLowerCase()
      );
      if (found) {
        await handleSuperAdminSwitchMailbox(found, tenantItem);
        return;
      }
    }
    if (superAdminOriginUser) {
      setAuthenticatedUser({
        ...superAdminOriginUser,
        impersonatedBy: undefined,
      });
      setActiveTenantId(superAdminOriginUser.tenantId);
      setShowQuickMailboxSwitcher(false);
      notify(`Returned to Super Admin mailbox (${superAdminOriginUser.email}).`);
    }
  };

  const handleFinishOnboardingTour = (skipped: boolean) => {
    if (authenticatedUser?.email) {
      markOnboardingCompleted(authenticatedUser.email);
    }
    setShowOnboardingTour(false);
    notify(
      skipped
        ? 'Onboarding tour skipped. Replay anytime from your profile menu.'
        : 'Onboarding tour complete. Replay anytime from your profile menu.'
    );
  };

  const handleReplayOnboardingTour = () => {
    setShowProfileMenu(false);
    setSection('mail');
    setWorkspaceMinimized(false);
    setShowOnboardingTour(true);
  };

  const handleLogout = async () => {
    const departingUser = authenticatedUser;
    await logoutFromMailbox();
    clearQuickCategoryCache();
    clearThreadSummaryCache();
    if (mailSettings.emptyTrashOnSignOut) {
      setThreads((prev) => prev.filter((t) => t.folder !== 'trash'));
    }
    setShowProfileMenu(false);
    setShowQuickMailboxSwitcher(false);
    setProfileModalTab(null);
    setComposeDraft(null);
    setPendingUndo(null);
    setShowOnboardingTour(false);
    setAuthenticatedUser(null);
    setSuperAdminOriginUser(null);
    setForceDirectLoginView(false);

    if (departingUser) {
      const targetTenantId =
        tenants.find((t) => t.id === departingUser.tenantId)?.id ?? tenants[0]?.id;
      if (targetTenantId) {
        setTenants((prev) =>
          prev.map((t) =>
            t.id === targetTenantId
              ? {
                  ...t,
                  auditLogs: [
                    {
                      id: createUniqueId('aud-logout'),
                      timestamp: formatUtcTimestamp(),
                      actor: departingUser.email,
                      action: 'Mailbox Signed Out',
                      target: 'Bearer session token revoked server-side',
                      ipAddress: '198.51.100.40',
                      outcome: 'Success' as const,
                    },
                    ...t.auditLogs,
                  ],
                }
              : t
          )
        );
      }
      setSignedOutNotice(
        `You have signed out of ${departingUser.email}. Your active session token has been revoked.`
      );
    }
    void loadAuthStatus();
  };

  const activeTenant = tenants.find((t) => t.id === activeTenantId) ?? tenants[0];
  const activeTenantName = activeTenant?.name ?? activeUser.tenantName;
  const activeTenantResources = activeTenant?.resources ?? [];
  const isArchiveNavActive =
    section === 'mail' &&
    activeFolder === 'archive' &&
    !activeLabel &&
    !activeSmartFolderId;

  const handleOpenArchiveFromRail = () => {
    setSection('mail');
    setActiveLabel(null);
    setActiveSmartFolderId(null);
    setActiveFolder('archive');
    setSelectedThreadId(null);
  };

  const handleOpenSectionFromRail = (key: WorkspaceSection) => {
    setSection(key);
    if (key === 'mail' && activeFolder === 'archive') {
      setActiveFolder('inbox');
      setSelectedThreadId(null);
    }
  };

  const minimizedWorkspaceFrame = getMinimizedWorkspaceFrame();
  const activeMailboxWhiteLabelContext = resolveMailboxWhiteLabelByEmail(
    activeUser.email,
    tenants
  );
  const activeDomainWhiteLabel =
    activeMailboxWhiteLabelContext.whiteLabel &&
    activeMailboxWhiteLabelContext.whiteLabel.enabled
      ? activeMailboxWhiteLabelContext.whiteLabel
      : null;

  if (!authenticatedUser) {
    if (showProductLandingForCustomers && !forceDirectLoginView) {
      return (
        <ProductLandingPage
          authStatus={authStatus}
          loadingStatus={loadingAuthStatus}
          statusError={authStatusError}
          signedOutNotice={signedOutNotice}
          themeMode={themeMode}
          tenants={tenants}
          companyConfig={landingCompanyConfig}
          onCycleThemeMode={handleCycleThemeMode}
          onRetryStatus={() => void loadAuthStatus()}
          onAuthenticated={handleAuthenticated}
          onOpenDirectSignIn={() => setForceDirectLoginView(true)}
          onSuggestDomainWhiteLabel={handleSuggestDomainWhiteLabel}
        />
      );
    }
    return (
      <MailboxAuthScreen
        authStatus={authStatus}
        loadingStatus={loadingAuthStatus}
        statusError={authStatusError}
        signedOutNotice={signedOutNotice}
        themeMode={themeMode}
        onCycleThemeMode={handleCycleThemeMode}
        onRetryStatus={() => void loadAuthStatus()}
        onAuthenticated={handleAuthenticated}
        onOpenProductLanding={() => {
          setShowProductLandingForCustomers(true);
          setForceDirectLoginView(false);
        }}
      />
    );
  }

  return (
    <div
      className={
        workspaceMinimized
          ? 'h-screen w-screen flex items-center justify-center overflow-hidden bg-slate-100 dark:bg-slate-900 p-2 sm:p-4 transition-colors'
          : 'h-screen w-screen flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
      }
    >
      <div
        className={`flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-[width,height] duration-150 ${
          workspaceMinimized
            ? 'rounded-xl border border-slate-300/90 dark:border-slate-700 shadow-2xl'
            : 'h-full w-full'
        }`}
        style={
          workspaceMinimized
            ? {
                width: minimizedWorkspaceFrame.width,
                height: minimizedWorkspaceFrame.height,
                maxWidth: minimizedWorkspaceFrame.maxWidth,
                maxHeight: minimizedWorkspaceFrame.maxHeight,
              }
            : undefined
        }
      >
      {/* Top Workspace Header — Strictly Clean Enterprise Bar */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-6 px-4 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 z-20">
        {/* Zone 1: Side Menubar Hamburger Toggle + Brand Wordmark & Contextual Breadcrumb */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsSideMenuOpen((prev) => !prev)}
            onMouseEnter={canUseFloatingNavRail ? openFloatingNavRail : undefined}
            onMouseLeave={canUseFloatingNavRail ? scheduleCloseFloatingNavRail : undefined}
            onFocus={canUseFloatingNavRail ? openFloatingNavRail : undefined}
            aria-expanded={isSideMenuOpen}
            aria-label={isSideMenuOpen ? 'Hide mailbox folders sidebar' : 'Show mailbox folders sidebar'}
            title={
              canUseFloatingNavRail
                ? 'Hover for navigation bar · Click to toggle folder sidebar'
                : 'Click to toggle folder sidebar'
            }
            className="group/menubtn inline-flex items-center justify-center gap-1.5 p-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-900 transition-all shrink-0 cursor-pointer"
          >
            <Menu className="w-4 h-4 shrink-0" />
            <span className="hidden group-hover/menubtn:inline text-[11px] font-medium whitespace-nowrap pr-0.5">
              {canUseFloatingNavRail
                ? 'Navigation & Folders'
                : isSideMenuOpen
                  ? 'Hide Folders'
                  : 'Show Folders'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSection('mail')}
            title={
              activeDomainWhiteLabel
                ? `${activeDomainWhiteLabel.brandName} (${activeDomainWhiteLabel.companyName}) — Domain White-Labeled for @${activeMailboxWhiteLabelContext.domain}`
                : `${landingCompanyConfig.productName} — Return to Mail Inbox`
            }
            className="group/brand inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeDomainWhiteLabel?.logoUrl ? (
              <img
                src={activeDomainWhiteLabel.logoUrl}
                alt={activeDomainWhiteLabel.brandName}
                className="w-6 h-6 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : landingCompanyConfig.logoUrl ? (
              <img
                src={landingCompanyConfig.logoUrl}
                alt={landingCompanyConfig.productName}
                className="w-6 h-6 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : null}
            <span>
              {activeDomainWhiteLabel
                ? activeDomainWhiteLabel.brandName
                : landingCompanyConfig.productName}
            </span>
            <span className="hidden group-hover/brand:inline text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {activeDomainWhiteLabel
                ? `@${activeMailboxWhiteLabelContext.domain}`
                : 'Enterprise Mail'}
            </span>
          </button>
          <span className="text-slate-300 dark:text-slate-700 select-none" aria-hidden="true">
            /
          </span>
          <span
            className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate hidden sm:inline"
            title={`Active Organization: ${
              activeDomainWhiteLabel ? activeDomainWhiteLabel.companyName : activeTenantName
            }`}
          >
            {activeDomainWhiteLabel ? activeDomainWhiteLabel.companyName : activeTenantName}
          </span>
          <span
            className="text-slate-300 dark:text-slate-700 select-none hidden sm:inline"
            aria-hidden="true"
          >
            /
          </span>
          <span
            className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate"
            title={`Current View: ${isArchiveNavActive ? 'Webmail / Archive' : SECTION_META[section].breadcrumb} — ${SECTION_META[section].description}`}
          >
            {isArchiveNavActive ? 'Webmail / Archive' : SECTION_META[section].breadcrumb}
          </span>
        </div>

        {/* Zone 2: Sync Status + PWA Install + Window Auto-Fit Minimize + Theme Toggle + Compose + Profile */}
        <div className="flex items-center gap-2 shrink-0">
          <SyncStatusIndicator
            status={headerSyncStatus}
            cacheStats={offlineCacheStats}
            lastSyncAt={syncState.lastSyncAt}
            isSimulatedOffline={isSimulatedOffline}
            browserOnline={browserOnline}
            onSyncNow={() => handleRunDataSync('manual')}
            onToggleSimulatedOffline={() => {
              setIsSimulatedOffline((prev) => {
                const next = !prev;
                if (next) {
                  notify(
                    `Offline preview enabled — viewing ${offlineCacheStats.threadCount} cached mailbox threads.`
                  );
                }
                return next;
              });
            }}
          />

          <PWAInstallButton />

          <div data-tour="window-controls" className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWorkspaceMinimized((prev) => !prev)}
              className={`group/winbtn inline-flex items-center px-2.5 py-1.5 rounded-md border text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceMinimized
                  ? 'border-blue-300 bg-blue-50/80 text-blue-800 hover:bg-blue-100/80 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-900'
              }`}
              title={
                workspaceMinimized
                  ? `Restore full viewport (currently auto-fitted ${minimizedWorkspaceFrame.width}×${minimizedWorkspaceFrame.height} for ${minimizedWorkspaceFrame.screenProfile})`
                  : `Minimize window to auto-fit ${minimizedWorkspaceFrame.screenProfile} screen size (${minimizedWorkspaceFrame.width}×${minimizedWorkspaceFrame.height})`
              }
              aria-label={workspaceMinimized ? 'Restore full window size' : 'Minimize window to fit screen'}
            >
              <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/winbtn:max-w-[140px] group-hover/winbtn:opacity-100 group-hover/winbtn:translate-x-0 group-hover/winbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                {workspaceMinimized ? 'Restore Window' : 'Minimize Window'}
              </span>
              {workspaceMinimized ? (
                <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Minimize2 className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>

            {isCurrentUserSuperAdmin && (
              <button
                type="button"
                onClick={handleCycleThemeMode}
                className="group/themebtn inline-flex items-center px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-900 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                title={`Theme: ${themeMode.charAt(0).toUpperCase() + themeMode.slice(1)} (click to cycle Light / Dark / System)`}
                aria-label={`Switch theme mode, currently ${themeMode}`}
              >
                <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/themebtn:max-w-[90px] group-hover/themebtn:opacity-100 group-hover/themebtn:translate-x-0 group-hover/themebtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap capitalize">
                  {themeMode}
                </span>
                {themeMode === 'light' ? (
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                ) : themeMode === 'dark' ? (
                  <Moon className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Monitor className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              setSection((prev) => (prev === 'native_apps' ? 'mail' : 'native_apps'))
            }
            title={
              section === 'native_apps'
                ? 'Return to Webmail Workspace'
                : 'Launch Windows Native (Outlook Express Edition) & Android Native Mobile Apps'
            }
            className={`group/nativebtn inline-flex items-center px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'native_apps'
                ? 'border-blue-600 bg-blue-700 text-white shadow-xs'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/nativebtn:max-w-[165px] group-hover/nativebtn:opacity-100 group-hover/nativebtn:translate-x-0 group-hover/nativebtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
              {section === 'native_apps' ? 'Back to Webmail' : 'Windows & Android Apps'}
            </span>
            <Monitor className="w-3.5 h-3.5 shrink-0" />
            <Smartphone className="w-3.5 h-3.5 ml-1 shrink-0" />
          </button>

          <button
            type="button"
            data-tour="compose-btn"
            onClick={() => handleOpenCompose()}
            title="Compose a new encrypted email message"
            className="group/composebtn inline-flex items-center px-2.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/composebtn:max-w-[100px] group-hover/composebtn:opacity-100 group-hover/composebtn:translate-x-0 group-hover/composebtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
              Compose
            </span>
            <PenSquare className="w-3.5 h-3.5 shrink-0" />
          </button>

          {/* Super Admin 1-Click Mailbox Switchover Dropdown (Super Admin Only) */}
          {isSuperAdminSession && (
            <div className="relative">
              <div className="flex items-center gap-1">
                {activeUser.impersonatedBy ||
                (superAdminOriginUser &&
                  superAdminOriginUser.email.toLowerCase() !== activeUser.email.toLowerCase()) ? (
                  <button
                    type="button"
                    onClick={() => void handleReturnToSuperAdminMailbox()}
                    className="group/retbtn inline-flex items-center px-2.5 py-1.5 rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 text-[11px] font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/70 transition-all duration-200 cursor-pointer"
                    title="Return in 1 click to your primary Super Admin mailbox"
                  >
                    <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/retbtn:max-w-[160px] group-hover/retbtn:opacity-100 group-hover/retbtn:translate-x-0 group-hover/retbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                      Return to Super Admin
                    </span>
                    <Undo2 className="w-3.5 h-3.5 shrink-0" />
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    setShowQuickMailboxSwitcher((prev) => !prev);
                    setShowProfileMenu(false);
                  }}
                  className={`group/swbtn inline-flex items-center px-2.5 py-1.5 rounded-md border text-xs font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer ${
                    showQuickMailboxSwitcher
                      ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200'
                      : 'border-amber-200/90 dark:border-amber-800/80 bg-amber-50/60 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100/80 dark:hover:bg-amber-950/60'
                  }`}
                  title="Super Admin 1-Click Mailbox Switchover — Log in to any user mailbox across tenants"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/swbtn:max-w-[130px] group-hover/swbtn:opacity-100 group-hover/swbtn:translate-x-0 group-hover/swbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    Switch Mailbox
                  </span>
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <ChevronDown className="ml-1 w-3 h-3 opacity-75 shrink-0" />
                </button>
              </div>

              {showQuickMailboxSwitcher && (
                <div className="absolute right-0 mt-2 w-96 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl z-50 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-amber-50/70 dark:bg-amber-950/30 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        Super Admin 1-Click Mailbox Switchover
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Instant passwordless login to any directory user mailbox
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowQuickMailboxSwitcher(false)}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      aria-label="Close mailbox switcher"
                      title="Close mailbox switcher"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={mailboxSwitcherSearch}
                        onChange={(e) => setMailboxSwitcherSearch(e.target.value)}
                        placeholder="Search user name, email, role, or tenant..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                    {tenants.map((tenantItem) => {
                      const q = mailboxSwitcherSearch.trim().toLowerCase();
                      const filteredUsers = tenantItem.users.filter((u) => {
                        if (!q) return true;
                        return (
                          u.name.toLowerCase().includes(q) ||
                          u.email.toLowerCase().includes(q) ||
                          u.role.toLowerCase().includes(q) ||
                          u.department.toLowerCase().includes(q) ||
                          tenantItem.name.toLowerCase().includes(q)
                        );
                      });
                      if (filteredUsers.length === 0) return null;

                      return (
                        <div key={tenantItem.id} className="py-1.5">
                          <div className="px-3.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between">
                            <span>{tenantItem.name}</span>
                            <span className="font-mono">
                              {tenantItem.domains[0]?.domain ?? tenantItem.region}
                            </span>
                          </div>
                          {filteredUsers.map((u) => {
                            const isCurrentMailbox =
                              u.email.toLowerCase() === activeUser.email.toLowerCase();
                            const isBusy = switchingMailboxEmail === u.email;
                            return (
                              <div
                                key={u.id}
                                className={`px-3.5 py-2 flex items-center justify-between gap-2.5 transition-colors ${
                                  isCurrentMailbox
                                    ? 'bg-blue-50/70 dark:bg-blue-950/30'
                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  <Avatar
                                    name={u.name}
                                    src={u.avatar}
                                    gender={u.gender}
                                    titleText={u.title ?? `${u.role} · ${u.department}`}
                                    size="xs"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                        {u.name}
                                      </span>
                                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                        {u.role}
                                      </span>
                                    </div>
                                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                      {u.email}
                                    </div>
                                  </div>
                                </div>

                                {isCurrentMailbox ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 shrink-0">
                                    <Check className="w-3 h-3" />
                                    Active
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={Boolean(switchingMailboxEmail)}
                                    onClick={() =>
                                      void handleSuperAdminSwitchMailbox(u, tenantItem)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-[11px] font-semibold transition-colors shrink-0 cursor-pointer"
                                    title={`1-Click Login to ${u.email}`}
                                  >
                                    <LogIn className="w-3 h-3" />
                                    {isBusy ? 'Switching...' : '1-Click Login'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Avatar Account Button — Icon only by default; hovering reveals name & title text and opens all options */}
          <div
            className="relative"
            data-tour="account-menu"
            onMouseEnter={openProfileMenu}
            onMouseLeave={scheduleCloseProfileMenu}
          >
            <button
              type="button"
              onClick={() => setShowProfileMenu((prev) => !prev)}
              onFocus={openProfileMenu}
              title={`${activeUser.name} · ${activeUser.title || activeUser.role} (${activeUser.email}) — Hover or click for all options`}
              className="group/avatarbtn flex items-center gap-2 p-1 hover:pr-2.5 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-800 hover:bg-slate-100/90 dark:hover:bg-slate-900 transition-all cursor-pointer"
              aria-label="Account settings, workspace modules, and theme options"
              aria-expanded={showProfileMenu}
            >
              <Avatar
                name={activeUser.name}
                src={activeUser.avatar}
                gender={activeUser.gender}
                titleText={activeUser.title || `${activeUser.role} · ${activeUser.department}`}
                size="sm"
              />
              <div className="hidden group-hover/avatarbtn:flex flex-col items-start text-left leading-tight">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                  {activeUser.name}
                </span>
                <span className="text-[10px] font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap">
                  {activeUser.title || `${activeUser.role} · ${activeUser.department}`}
                </span>
              </div>
              <ChevronDown
                className={`hidden group-hover/avatarbtn:block w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                  showProfileMenu ? 'rotate-180 text-blue-600 dark:text-blue-400' : ''
                }`}
              />
            </button>

            {showProfileMenu && (
              <div
                onMouseEnter={openProfileMenu}
                onMouseLeave={scheduleCloseProfileMenu}
                className="absolute right-0 mt-1.5 w-76 max-h-[calc(100vh-4.5rem)] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl py-2 z-50"
              >
                {/* User Identity & Title Header */}
                <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-start gap-3">
                  <Avatar
                    name={activeUser.name}
                    src={activeUser.avatar}
                    gender={activeUser.gender}
                    titleText={activeUser.title || `${activeUser.role} · ${activeUser.department}`}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-950 dark:text-white truncate">
                      {activeUser.name}
                    </div>
                    <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400 truncate mt-0.5">
                      {activeUser.title || `${activeUser.role} · ${activeUser.department}`}
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {activeUser.email}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70">
                        Signed In · {activeUser.role}
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {inferGenderFromName(activeUser.name, activeUser.gender)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* All Workspace Modules / Navigation Options */}
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Workspace Options
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(Object.keys(SECTION_META) as WorkspaceSection[])
                      .filter((key) => {
                        if ((key === 'admin' || key === 'blueprint') && !canUseFloatingNavRail) {
                          return false;
                        }
                        return true;
                      })
                      .map((key) => {
                        const meta = SECTION_META[key];
                        const Icon = meta.icon;
                        const active =
                          key === 'mail'
                            ? section === 'mail' && !isArchiveNavActive
                            : section === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            title={`${meta.label} — ${meta.description}`}
                            onClick={() => {
                              handleOpenSectionFromRail(key);
                              setShowProfileMenu(false);
                            }}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 font-semibold'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{meta.label}</span>
                          </button>
                        );
                      })}
                    <button
                      type="button"
                      title="Archive — Archived Threads Vault"
                      onClick={() => {
                        handleOpenArchiveFromRail();
                        setShowProfileMenu(false);
                      }}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        isArchiveNavActive
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Archive className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Archive</span>
                    </button>
                  </div>
                </div>

                {/* Super Admin 1-Click Mailbox Switchover Option inside Avatar Menu */}
                {isSuperAdminSession && (
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/20">
                    <div className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                      Super Admin Privileges
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        setShowQuickMailboxSwitcher(true);
                      }}
                      title="Open Super Admin 1-Click Mailbox Switchover list"
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-100/80 dark:bg-amber-950/60 hover:bg-amber-200/70 dark:hover:bg-amber-900/70 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <LogIn className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                        1-Click Switch Mailbox
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/80">
                        All Users
                      </span>
                    </button>
                    {(activeUser.impersonatedBy ||
                      (superAdminOriginUser &&
                        superAdminOriginUser.email.toLowerCase() !==
                          activeUser.email.toLowerCase())) && (
                      <button
                        type="button"
                        onClick={() => void handleReturnToSuperAdminMailbox()}
                        title="Return to primary Super Admin mailbox"
                        className="mt-1 w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100/60 dark:hover:bg-amber-950/50 transition-colors cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        Return to Super Admin Mailbox
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleProductLandingForCustomers(!showProductLandingForCustomers)
                      }
                      title="Super Admin: Switch Product Landing & Pricing Deck ON or OFF for existing customers"
                      className="mt-1.5 w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-900 dark:text-amber-200 bg-white/80 dark:bg-slate-900/70 border border-amber-200/80 dark:border-amber-800/60 hover:bg-amber-100/60 dark:hover:bg-amber-900/50 transition-colors cursor-pointer"
                    >
                      <span className="truncate">Product Landing (Existing Customers)</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                          showProductLandingForCustomers
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {showProductLandingForCustomers ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Mailbox & Account Settings Options */}
                <div className="py-1">
                  <div className="px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Mailbox &amp; Account Options
                  </div>
                  <button
                    type="button"
                    title="Profile Settings — Manage display profile, password & security"
                    onClick={() => {
                      setShowProfileMenu(false);
                      setProfileModalTab('profile');
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Profile Settings
                  </button>
                  <button
                    type="button"
                    title="Mail & Display Settings — Reading pane, density, colour theme & notifications"
                    onClick={() => {
                      setShowProfileMenu(false);
                      setProfileModalTab('mail');
                    }}
                    className="w-full flex items-center justify-between gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Palette className="w-3.5 h-3.5" />
                      Mail &amp; Display Settings
                    </span>
                    <span className="font-mono text-[10px] capitalize text-slate-400">
                      {mailSettings.readingPanePosition}
                    </span>
                  </button>
                  {isCurrentUserSuperAdmin && (
                    <button
                      type="button"
                      title={`White-Label Mailbox for @${
                        activeMailboxWhiteLabelContext.domain || 'domain'
                      } — Customize customer logo & mailbox brand name`}
                      onClick={() => {
                        setShowProfileMenu(false);
                        openCustomerWhiteLabelModal();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Compass className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        White-Label Mailbox
                      </span>
                      <span className="font-mono text-[10px] text-blue-700 dark:text-blue-400 truncate max-w-[110px]">
                        @{activeMailboxWhiteLabelContext.domain || 'domain'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    title="HTML Email Signatures — Create and manage rich HTML signatures"
                    onClick={() => {
                      setShowProfileMenu(false);
                      setProfileModalTab('signatures');
                    }}
                    className="w-full flex items-center justify-between gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileCode2 className="w-3.5 h-3.5" />
                      HTML Email Signatures
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {signatures.length}
                    </span>
                  </button>
                  {canManageArchiveAndExport && (
                    <button
                      type="button"
                      title="Auto-Archive Rules — Configure automatic thread archiving policies"
                      onClick={() => {
                        setShowProfileMenu(false);
                        setProfileModalTab('autoArchive');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Archive className="w-3.5 h-3.5" />
                        Auto-Archive Rules
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-400">
                        {autoArchiveRules.filter((r) => r.enabled).length}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    title="Mobile Devices — ActiveSync, IMAP & CalDAV mobile device management"
                    onClick={() => {
                      setShowProfileMenu(false);
                      setProfileModalTab('devices');
                    }}
                    className="w-full flex items-center justify-between gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Smartphone className="w-3.5 h-3.5" />
                      Mobile Devices
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {mobileDevices.filter((d) => d.status === 'Active').length}
                    </span>
                  </button>
                  {canManageArchiveAndExport && (
                    <button
                      type="button"
                      title="Export Mailbox — Download EML / MBOX / JSON compliance archive"
                      onClick={() => {
                        setShowProfileMenu(false);
                        setProfileModalTab('export');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Download className="w-3.5 h-3.5" />
                        Export Mailbox
                      </span>
                      {exportJobs.length > 0 && (
                        <span className="font-mono tabular-nums text-[11px] text-slate-400">
                          {exportJobs.length}
                        </span>
                      )}
                    </button>
                  )}
                  {isCurrentUserSuperAdmin ? (
                    <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 mt-1">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Theme Mode
                      </div>
                      <div className="grid grid-cols-3 gap-1 p-0.5 rounded bg-slate-100 dark:bg-slate-800">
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
                              title={`Switch to ${opt.label} theme mode`}
                              onClick={() => setThemeMode(opt.id)}
                              className={`inline-flex items-center justify-center gap-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                              }`}
                            >
                              <Icon className="w-3 h-3" />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  )}
                  <button
                    type="button"
                    title="Replay the interactive workspace onboarding tour"
                    onClick={handleReplayOnboardingTour}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Replay Onboarding Tour
                  </button>
                  {isCurrentUserSuperAdmin && (
                    <button
                      type="button"
                      title="Reset workspace threads, settings and demo state to defaults"
                      onClick={handleResetDemo}
                      className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset Workspace State
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    title={`Sign out of ${activeUser.email}`}
                    onClick={() => void handleLogout()}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Frame: Hover-Reveal Floating App Rail (Super Admin & Tenant Admin Only) + Active Module */}
      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        {canUseFloatingNavRail && (
          <>
            {/* Left-Edge Hover Sensor for Floating Navigation Bar (Super Admin & Tenant Admin Only) */}
            <div
              onMouseEnter={openFloatingNavRail}
              onMouseLeave={scheduleCloseFloatingNavRail}
              title="Hover to open Floating Workspace Sidemenu"
              aria-hidden="true"
              className="hidden sm:flex items-center absolute inset-y-0 left-0 w-4 z-40 group cursor-pointer"
            >
              <span
                className={`w-1.5 h-16 rounded-r-full bg-gradient-to-b from-blue-500 via-indigo-500 to-blue-600 shadow-md transition-all duration-300 ease-out group-hover:h-24 group-hover:w-2 ${
                  isFloatingNavVisible
                    ? 'opacity-0 -translate-x-2'
                    : 'opacity-75 group-hover:opacity-100'
                }`}
              />
            </div>

            {/* Desktop Hover-Reveal Floating Left Navigation Rail — Displays full module titles and descriptions */}
            <nav
              data-tour="nav-rail"
              aria-label="Workspace modules"
              onMouseEnter={openFloatingNavRail}
              onMouseLeave={scheduleCloseFloatingNavRail}
              onFocus={openFloatingNavRail}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  scheduleCloseFloatingNavRail();
                }
              }}
              className={`group/rail hidden sm:flex w-60 flex-col items-stretch py-3 px-2.5 gap-1.5 absolute top-3 bottom-3 left-2.5 z-40 rounded-2xl border border-slate-200/90 dark:border-slate-700/90 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl overflow-y-auto overflow-x-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isFloatingNavVisible
                  ? 'translate-x-0 scale-100 opacity-100 pointer-events-auto'
                  : '-translate-x-[calc(100%+20px)] scale-95 opacity-0 pointer-events-none'
              }`}
            >
          {(Object.keys(SECTION_META) as WorkspaceSection[]).map((key) => {
            const meta = SECTION_META[key];
            const Icon = meta.icon;
            const active = key === 'mail' ? section === 'mail' && !isArchiveNavActive : section === key;
            const badge =
              key === 'mail'
                ? mailSettings.notifications.showUnreadBadge
                  ? unreadInboxCount
                  : 0
                : key === 'tasks'
                  ? openTaskCount
                  : 0;
            const descriptionText =
              key === 'admin' && !isCurrentUserSuperAdmin
                ? 'Domains, RBAC, DLP & Themes'
                : meta.description;

            return (
              <div key={key} className="contents">
                <button
                  type="button"
                  title={`${meta.label} — ${descriptionText}`}
                  onClick={() => handleOpenSectionFromRail(key)}
                  className={`group/item relative w-full py-2.5 px-2.5 flex items-center gap-3 rounded-xl transition-all duration-200 ease-out cursor-pointer shrink-0 hover:translate-x-0.5 hover:scale-[1.02] active:scale-[0.99] ${
                    active
                      ? 'bg-blue-50/90 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 shadow-xs'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/90 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span
                    className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full transition-all duration-300 ${
                      active
                        ? 'bg-blue-600 dark:bg-blue-400 opacity-100 scale-y-100'
                        : 'bg-slate-400 opacity-0 scale-y-50 group-hover/item:opacity-50 group-hover/item:scale-y-75'
                    }`}
                  />
                  <div className="w-5 h-5 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover/item:scale-110">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col items-start min-w-0 flex-1 overflow-hidden text-left">
                    <span className="text-xs font-semibold leading-tight truncate">
                      {meta.label}
                    </span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                      {descriptionText}
                    </span>
                  </div>
                  {badge > 0 && (
                    <span className="ml-auto px-1.5 py-0.5 rounded-md bg-blue-100/80 dark:bg-blue-900/60 text-[10px] font-mono font-semibold tabular-nums text-blue-700 dark:text-blue-300">
                      {badge}
                    </span>
                  )}
                </button>
                {key === 'mail' && (
                  <button
                    type="button"
                    title="Archive — Archived Threads Vault"
                    onClick={handleOpenArchiveFromRail}
                    className={`group/item relative w-full py-2.5 px-2.5 flex items-center gap-3 rounded-xl transition-all duration-200 ease-out cursor-pointer shrink-0 hover:translate-x-0.5 hover:scale-[1.02] active:scale-[0.99] ${
                      isArchiveNavActive
                        ? 'bg-blue-50/90 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 shadow-xs'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/90 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full transition-all duration-300 ${
                        isArchiveNavActive
                          ? 'bg-blue-600 dark:bg-blue-400 opacity-100 scale-y-100'
                          : 'bg-slate-400 opacity-0 scale-y-50 group-hover/item:opacity-50 group-hover/item:scale-y-75'
                      }`}
                    />
                    <div className="w-5 h-5 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover/item:scale-110">
                      <Archive className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col items-start min-w-0 flex-1 overflow-hidden text-left">
                      <span className="text-xs font-semibold leading-tight truncate">
                        Archive
                      </span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                        Archived Threads Vault
                      </span>
                    </div>
                    {archivedCount > 0 && (
                      <span className="ml-auto px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                        {archivedCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => void handleLogout()}
            title={`Sign out of ${activeUser.email}`}
            aria-label="Sign out of mailbox"
            className="group/item mt-auto w-full py-2.5 px-2.5 flex items-center gap-3 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-all duration-200 ease-out hover:translate-x-0.5 cursor-pointer shrink-0"
          >
            <div className="w-5 h-5 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover/item:scale-110">
              <LogOut className="w-4 h-4" />
            </div>
            <div className="flex flex-col items-start min-w-0 flex-1 overflow-hidden text-left">
              <span className="text-xs font-semibold leading-tight truncate">Sign Out</span>
              <span className="text-[10px] opacity-75 truncate">{activeUser.email}</span>
            </div>
          </button>
        </nav>
          </>
        )}

        {/* Active Module Viewport */}
        <div data-tour="mail-workspace" className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {section === 'mail' && (
            <MailView
              currentUser={activeUser}
              threads={threads}
              mailSettings={mailSettings}
              showFolderSidebar={isSideMenuOpen}
              onToggleSideMenu={() => setIsSideMenuOpen((prev) => !prev)}
              onUpdateMailSettings={handleUpdateMailSettings}
              onOpenMailSettings={() => setProfileModalTab('mail')}
              searchIndex={searchIndex}
              customFolders={customFolders}
              smartFolders={smartFolders}
              labels={labels}
              rules={rules}
              autoArchiveRules={autoArchiveRules}
              syncState={syncState}
              signatures={signatures}
              templates={templates}
              readReceipts={readReceipts}
              syncingReceipts={syncingReceipts}
              securityPolicies={activeTenant?.policies ?? []}
              activeFolder={activeFolder}
              activeLabel={activeLabel}
              activeSmartFolderId={activeSmartFolderId}
              selectedThreadId={selectedThreadId}
              onSelectFolder={setActiveFolder}
              onSelectLabel={setActiveLabel}
              onSelectSmartFolder={setActiveSmartFolderId}
              onSelectThread={handleSelectThread}
              onToggleStar={handleToggleStar}
              onTogglePin={handleTogglePin}
              onToggleFlag={handleToggleFlag}
              onToggleHighImportance={handleToggleHighImportance}
              onToggleMuteThread={handleToggleMuteThread}
              onSimulateIncomingReply={handleSimulateIncomingReply}
              onRecallMessage={handleRecallMessage}
              onToggleRead={handleToggleRead}
              onBulkMarkRead={handleBulkMarkRead}
              onBulkPinThreads={handleBulkPinThreads}
              onBulkStarThreads={handleBulkStarThreads}
              onMoveThreads={handleMoveThreads}
              onDeleteThreads={handleDeleteThreads}
              onAddCustomFolder={(name) => {
                if (!customFolders.includes(name)) {
                  setCustomFolders((prev) => [...prev, name]);
                  notify(`Created IMAP folder "${name}".`);
                }
              }}
              onAddSmartFolder={handleAddSmartFolder}
              onUpdateSmartFolder={handleUpdateSmartFolder}
              onDeleteSmartFolder={handleDeleteSmartFolder}
              onRunSmartFolderClassification={handleRunSmartFolderClassification}
              onToggleSmartFolderAutoClassify={handleToggleSmartFolderAutoClassify}
              onOpenCompose={handleOpenCompose}
              onInlineReply={handleInlineReply}
              onCreateTaskFromThread={handleCreateTaskFromThread}
              onToggleRule={(ruleId) =>
                setRules((prev) =>
                  prev.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r))
                )
              }
              onAddRule={(rule) => {
                setRules((prev) => [{ ...rule, id: `rule-${Date.now()}` }, ...prev]);
                notify(`Added routing rule "${rule.name}".`);
              }}
              onUpdateSignature={handleUpdateSignature}
              onAddTemplate={handleAddTemplate}
              onUpdateTemplate={handleUpdateTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              onUseTemplate={handleUseTemplate}
              onOpenSignatureSettings={() => setProfileModalTab('signatures')}
              onOpenAutoArchiveSettings={() => setProfileModalTab('autoArchive')}
              onTriggerSyncNow={() => handleRunDataSync('manual')}
              onRebuildSearchIndex={handleRebuildSearchIndex}
              onSyncReadReceipts={handleSyncReadReceipts}
              onSimulateRecipientRead={handleSimulateRecipientRead}
              onCycleReadReceiptStatus={handleCycleReadReceiptStatus}
              onQuickCategorizeThread={handleQuickCategorizeThread}
              onNotify={notify}
            />
          )}

          {section === 'calendar' && (
            <CalendarView
              sources={calendarSources}
              events={calendarEvents}
              resources={activeTenantResources}
              onToggleSource={(id) =>
                setCalendarSources((prev) =>
                  prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s))
                )
              }
              onAddEvent={(ev) => {
                setCalendarEvents((prev) => [...prev, { ...ev, id: `evt-${Date.now()}` }]);
                notify(`Scheduled "${ev.title}".`);
              }}
              onUpdateRsvp={(eventId, rsvp) => {
                setCalendarEvents((prev) =>
                  prev.map((e) => (e.id === eventId ? { ...e, myRsvp: rsvp } : e))
                );
                notify(`RSVP updated to ${rsvp}.`);
              }}
              onDeleteEvent={(eventId) => {
                setCalendarEvents((prev) => prev.filter((e) => e.id !== eventId));
                notify('Calendar event deleted.');
              }}
            />
          )}

          {section === 'contacts' && (
            <ContactsView
              contacts={contacts}
              onAddContact={(contact) => {
                setContacts((prev) => [{ ...contact, id: `con-${Date.now()}` }, ...prev]);
                notify(`Added ${contact.name} to directory.`);
              }}
              onEmailContact={(email) => handleOpenCompose({ to: email })}
            />
          )}

          {section === 'tasks' && (
            <TasksView
              tasks={tasks}
              categories={taskCategories}
              currentUserName={activeUser.name}
              onToggleTask={(taskId) => {
                setTasks((prev) =>
                  prev.map((t) => {
                    if (t.id !== taskId) return t;
                    const nextCompleted = !t.completed;
                    return {
                      ...t,
                      completed: nextCompleted,
                      reminder:
                        nextCompleted && t.reminder
                          ? { ...t.reminder, status: 'dismissed' }
                          : t.reminder,
                    };
                  })
                );
                setActiveReminderTaskIds((prev) => prev.filter((id) => id !== taskId));
              }}
              onAddTask={(task) => {
                setTasks((prev) => [
                  { ...task, id: `tsk-${Date.now()}`, subTasks: task.subTasks ?? [] },
                  ...prev,
                ]);
                notify(
                  task.reminder
                    ? `Task added with reminder set for ${new Date(
                        task.reminder.remindAt
                      ).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}.`
                    : 'Task added.'
                );
              }}
              onDeleteTask={(taskId) => {
                setTasks((prev) => prev.filter((t) => t.id !== taskId));
                setActiveReminderTaskIds((prev) => prev.filter((id) => id !== taskId));
                notify('Task removed.');
              }}
              onReorderTask={(sourceTaskId, targetTaskId, position) => {
                if (sourceTaskId === targetTaskId) return;
                setTasks((prev) => {
                  const sourceIdx = prev.findIndex((t) => t.id === sourceTaskId);
                  if (sourceIdx === -1) return prev;
                  const next = [...prev];
                  const [moved] = next.splice(sourceIdx, 1);
                  const targetIdx = next.findIndex((t) => t.id === targetTaskId);
                  if (targetIdx === -1) return prev;
                  const insertIdx = position === 'before' ? targetIdx : targetIdx + 1;
                  next.splice(insertIdx, 0, moved);
                  return next;
                });
              }}
              onSetTaskReminder={(taskId, remindAt) => {
                setTasks((prev) =>
                  prev.map((t) => {
                    if (t.id !== taskId) return t;
                    if (!remindAt) {
                      const nextTask = { ...t };
                      delete nextTask.reminder;
                      return nextTask;
                    }
                    return {
                      ...t,
                      reminder: {
                        remindAt,
                        status: 'scheduled',
                      },
                    };
                  })
                );
                setActiveReminderTaskIds((prev) => prev.filter((id) => id !== taskId));
                if (remindAt) {
                  notify(
                    `Reminder scheduled for ${new Date(remindAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}.`
                  );
                } else {
                  notify('Task reminder cleared.');
                }
              }}
              onDismissTaskReminder={(taskId) => {
                setTasks((prev) =>
                  prev.map((t) =>
                    t.id === taskId && t.reminder
                      ? { ...t, reminder: { ...t.reminder, status: 'dismissed' } }
                      : t
                  )
                );
                setActiveReminderTaskIds((prev) => prev.filter((id) => id !== taskId));
              }}
              onUpdateTaskCategories={(taskId, nextCategories) => {
                setTasks((prev) =>
                  prev.map((t) =>
                    t.id === taskId ? { ...t, categories: nextCategories } : t
                  )
                );
              }}
              onAddCategory={(category) => {
                const cleaned = category.trim();
                if (!cleaned) return;
                setTaskCategories((prev) =>
                  prev.some((c) => c.toLowerCase() === cleaned.toLowerCase())
                    ? prev
                    : [...prev, cleaned]
                );
                notify(`Created task label "${cleaned}".`);
              }}
              onAddSubTask={(taskId, subTask) => {
                setTasks((prev) =>
                  prev.map((t) => {
                    if (t.id !== taskId) return t;
                    const createdSubTask = {
                      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      title: subTask.title,
                      completed: false,
                      startDate: subTask.startDate,
                      dueDate: subTask.dueDate,
                      assignee: subTask.assignee,
                    };
                    return {
                      ...t,
                      subTasks: [...(t.subTasks ?? []), createdSubTask],
                    };
                  })
                );
                notify('Sub-task added.');
              }}
              onToggleSubTask={(taskId, subTaskId) => {
                setTasks((prev) =>
                  prev.map((t) => {
                    if (t.id !== taskId) return t;
                    return {
                      ...t,
                      subTasks: (t.subTasks ?? []).map((st) =>
                        st.id === subTaskId ? { ...st, completed: !st.completed } : st
                      ),
                    };
                  })
                );
              }}
              onDeleteSubTask={(taskId, subTaskId) => {
                setTasks((prev) =>
                  prev.map((t) => {
                    if (t.id !== taskId) return t;
                    return {
                      ...t,
                      subTasks: (t.subTasks ?? []).filter((st) => st.id !== subTaskId),
                    };
                  })
                );
                notify('Sub-task removed.');
              }}
              onUpdateTaskDates={(taskId, nextStartDate, nextDueDate) => {
                setTasks((prev) =>
                  prev.map((t) =>
                    t.id === taskId
                      ? { ...t, startDate: nextStartDate, dueDate: nextDueDate }
                      : t
                  )
                );
              }}
              onUpdateSubTaskDates={(taskId, subTaskId, nextStartDate, nextDueDate) => {
                setTasks((prev) =>
                  prev.map((t) => {
                    if (t.id !== taskId) return t;
                    return {
                      ...t,
                      subTasks: (t.subTasks ?? []).map((st) =>
                        st.id === subTaskId
                          ? { ...st, startDate: nextStartDate, dueDate: nextDueDate }
                          : st
                      ),
                    };
                  })
                );
              }}
              onOpenLinkedThread={(threadId) => {
                setSection('mail');
                setActiveFolder('inbox');
                setActiveLabel(null);
                setActiveSmartFolderId(null);
                handleSelectThread(threadId);
              }}
            />
          )}

          {section === 'native_apps' && (
            <NativeAppsStudioView
              currentUser={activeUser}
              threads={threads}
              contacts={contacts}
              calendarEvents={calendarEvents}
              customFolders={customFolders}
              brandName={
                activeMailboxWhiteLabelContext.whiteLabel?.brandName ||
                activeMailboxWhiteLabelContext.tenantName ||
                'AlphaNova Mail'
              }
              brandLogoUrl={activeMailboxWhiteLabelContext.whiteLabel?.logoUrl}
              mailboxDomain={
                activeMailboxWhiteLabelContext.domain ||
                extractDomainFromEmail(activeUser.email)
              }
              selectedThreadId={selectedThreadId}
              onSelectThread={handleSelectThread}
              onOpenCompose={handleOpenCompose}
              onInlineReply={handleInlineReply}
              onToggleStar={handleToggleStar}
              onToggleFlag={handleToggleFlag}
              onToggleRead={handleToggleRead}
              onMoveThreads={handleMoveThreads}
              onDeleteThreads={handleDeleteThreads}
              onAddCustomFolder={(name) => {
                if (!customFolders.includes(name)) {
                  setCustomFolders((prev) => [...prev, name]);
                  notify(`Created IMAP folder "${name}".`);
                }
              }}
              onTriggerSyncNow={() => handleRunDataSync('manual')}
              onNotify={notify}
            />
          )}

          {section === 'admin' && (
            <AdminConsoleView
              tenants={tenants}
              activeTenantId={isSuperAdminSession ? activeTenantId : activeUser.tenantId}
              currentUserRole={activeUser.role}
              currentUserEmail={activeUser.email}
              currentUserTenantId={activeUser.tenantId}
              isSuperAdminSession={isSuperAdminSession}
              calendarEvents={calendarEvents}
              onSelectTenant={(nextTenantId) => {
                if (!isSuperAdminSession) {
                  notify('Only Super Admins can switch across tenant contexts.');
                  return;
                }
                setActiveTenantId(nextTenantId);
              }}
              onSuperAdminSwitchMailbox={(targetUser, targetTenant) => {
                void handleSuperAdminSwitchMailbox(targetUser, targetTenant);
              }}
              onAddDomain={handleAddDomain}
              onVerifyDomainDns={handleVerifyDomainDns}
              onProvisionUser={handleProvisionUser}
              onUpdateUser={handleUpdateUser}
              onUpdateUserStatus={handleUpdateUserStatus}
              onUpdateUserDlpPolicy={handleUpdateUserDlpPolicy}
              onUpdateUserRbac={handleUpdateUserRbac}
              onUpdateSaasLicense={handleUpdateSaasLicense}
              onUpdateDomainFeatures={handleUpdateDomainFeatures}
              onDefineTenantAdmin={handleDefineTenantAdmin}
              onRevokeTenantAdmin={handleRevokeTenantAdmin}
              onResetUserDefaultPassword={handleResetUserDefaultPassword}
              onAddResource={handleAddResource}
              onUpdateResource={handleUpdateResource}
              onDeleteResource={handleDeleteResource}
              onOpenCalendar={() => setSection('calendar')}
              onReleaseQuarantine={handleReleaseQuarantine}
              onPurgeQuarantine={handlePurgeQuarantine}
              onTogglePolicy={handleTogglePolicy}
              onUpdateJournaling={handleUpdateJournaling}
              onSendTestJournal={handleSendTestJournal}
              onAddRetentionPolicy={handleAddRetentionPolicy}
              onUpdateRetentionPolicy={handleUpdateRetentionPolicy}
              onToggleRetentionPolicy={handleToggleRetentionPolicy}
              onDeleteRetentionPolicy={handleDeleteRetentionPolicy}
              onRunRetentionSweep={handleRunRetentionSweep}
              onAddAuthProvider={handleAddAuthProvider}
              onUpdateAuthProvider={handleUpdateAuthProvider}
              onToggleAuthProvider={handleToggleAuthProvider}
              onSetDefaultAuthProvider={handleSetDefaultAuthProvider}
              onDeleteAuthProvider={handleDeleteAuthProvider}
              onTestAuthProvider={handleTestAuthProvider}
              onUpdateQuotaAlerting={handleUpdateQuotaAlerting}
              onRunQuotaAlertSweep={handleRunQuotaAlertSweep}
              onSendTestQuotaAlert={handleSendTestQuotaAlert}
              themeMode={themeMode}
              activeLightTheme={mailSettings.lightAccentColor ?? mailSettings.accentColor}
              activeDarkTheme={mailSettings.darkAccentColor ?? mailSettings.accentColor}
              onChangeThemeMode={setThemeMode}
              onApplyColorTheme={handleApplyColorTheme}
              onSaveTenantThemeConfig={handleSaveTenantThemeConfig}
              landingCompanyConfig={landingCompanyConfig}
              onUpdateLandingCompanyConfig={handleUpdateLandingCompanyConfig}
              onUpdateDomainWhiteLabel={handleUpdateDomainWhiteLabel}
              onNotify={notify}
            />
          )}

          {section === 'blueprint' && <BlueprintView onNotify={notify} />}
        </div>
      </div>

      {/* Mobile Bottom Module Bar */}
      <nav
        aria-label="Mobile workspace modules"
        className="flex sm:hidden h-14 shrink-0 items-center justify-around border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-1 overflow-x-auto"
      >
        {(Object.keys(SECTION_META) as WorkspaceSection[]).map((key) => {
          const meta = SECTION_META[key];
          const Icon = meta.icon;
          const active = key === 'mail' ? section === 'mail' && !isArchiveNavActive : section === key;
          return (
            <div key={key} className="contents">
              <button
                type="button"
                title={meta.label}
                onClick={() => handleOpenSectionFromRail(key)}
                className={`group/mobitem flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded ${
                  active
                    ? 'text-blue-700 dark:text-blue-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden group-hover/mobitem:inline text-[10px]">{meta.label}</span>
              </button>
              {key === 'mail' && (
                <button
                  type="button"
                  title="Archive"
                  onClick={handleOpenArchiveFromRail}
                  className={`group/mobitem flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded ${
                    isArchiveNavActive
                      ? 'text-blue-700 dark:text-blue-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Archive className="w-4 h-4" />
                  <span className="hidden group-hover/mobitem:inline text-[10px]">Archive</span>
                </button>
              )}
            </div>
          );
        })}
      </nav>

      {/* Full-Size Compose Mail Window */}
      {composeDraft && (() => {
        const activeUserEmailLower = activeUser.email.toLowerCase();
        const activeTenantForDlp =
          tenants.find((t) => t.id === activeUser.tenantId) ??
          tenants.find((t) =>
            t.users.some((u) => u.email.toLowerCase() === activeUserEmailLower)
          ) ??
          tenants[0];
        const activeMailboxRecord = activeTenantForDlp?.users.find(
          (u) => u.email.toLowerCase() === activeUserEmailLower
        );
        const activeMailboxDlpPolicy = getEffectiveMailboxDlpPolicy(activeMailboxRecord);
        const activeInternalDomains =
          activeTenantForDlp?.domains.map((d) => d.domain) ?? ['acme-corp.com'];

        return (
        <ComposeModal
          initialDraft={composeDraft}
          signatures={signatures}
          templates={templates}
          contacts={contacts}
          threads={threads}
          mailSettings={mailSettings}
          mailboxDlpPolicy={activeMailboxDlpPolicy}
          internalDomains={activeInternalDomains}
          senderName={activeUser.name}
          senderEmail={activeUser.email}
          activeFolder={activeFolder}
          activeLabel={activeLabel}
          activeSmartFolderId={activeSmartFolderId}
          customFolders={customFolders}
          smartFolders={smartFolders}
          labels={labels}
          onClose={() => {
            setComposeDraft(null);
            setSection('mail');
          }}
          onReturnToMailbox={(currentDraft) => {
            if (
              currentDraft.to.trim() ||
              currentDraft.subject.trim() ||
              currentDraft.body.trim()
            ) {
              handleSaveDraft(currentDraft);
            } else {
              setComposeDraft(null);
            }
            setSection('mail');
          }}
          onNavigateFolder={(target, currentDraft) => {
            if (
              currentDraft.to.trim() ||
              currentDraft.subject.trim() ||
              currentDraft.body.trim()
            ) {
              handleSaveDraft(currentDraft);
            } else {
              setComposeDraft(null);
            }
            setSection('mail');
            if (target.smartFolderId) {
              setActiveLabel(null);
              setActiveSmartFolderId(target.smartFolderId);
            } else if (target.label) {
              setActiveSmartFolderId(null);
              setActiveLabel(target.label);
            } else if (target.folder) {
              setActiveSmartFolderId(null);
              setActiveLabel(null);
              setActiveFolder(target.folder);
            }
          }}
          onSend={handleSendMessage}
          onSaveDraft={handleSaveDraft}
          onDraftChange={setComposeDraft}
          onApplyTemplate={handleApplyTemplateInCompose}
          onSaveAsTemplate={handleAddTemplate}
          onOpenSignatureSettings={() => setProfileModalTab('signatures')}
        />
        );
      })()}

      {/* User Profile Settings, Mail Display, HTML Signatures, Auto-Archive, Mobile Devices & Export Modal */}
      {profileModalTab && (
        <ProfileSettingsModal
          currentUser={activeUser}
          onLogout={() => void handleLogout()}
          initialTab={profileModalTab}
          themeMode={themeMode}
          onChangeThemeMode={setThemeMode}
          mailSettings={mailSettings}
          onUpdateMailSettings={handleUpdateMailSettings}
          onResetMailSettings={handleResetMailSettings}
          signatures={signatures}
          threads={threads}
          labels={labels}
          autoArchiveRules={autoArchiveRules}
          syncState={syncState}
          mobileDevices={mobileDevices}
          exportJobs={exportJobs}
          onAddSignature={handleAddSignature}
          onUpdateSignature={handleUpdateSignature}
          onSetDefaultSignature={handleSetDefaultSignature}
          onDeleteSignature={handleDeleteSignature}
          onAddAutoArchiveRule={handleAddAutoArchiveRule}
          onUpdateAutoArchiveRule={handleUpdateAutoArchiveRule}
          onToggleAutoArchiveRule={handleToggleAutoArchiveRule}
          onDeleteAutoArchiveRule={handleDeleteAutoArchiveRule}
          onUpdateSyncConfig={handleUpdateSyncConfig}
          onRunSyncNow={() => handleRunDataSync('manual')}
          onRevokeDevice={handleRevokeDevice}
          onRequestDeviceWipe={handleRequestDeviceWipe}
          onCancelDeviceWipe={handleCancelDeviceWipe}
          onCompleteDeviceWipe={handleCompleteDeviceWipe}
          onRestoreDevice={handleRestoreDevice}
          onRemoveDevice={handleRemoveDevice}
          onStartMailboxExport={handleStartMailboxExport}
          onDeleteExportJob={handleDeleteExportJob}
          onClose={() => setProfileModalTab(null)}
        />
      )}

      {/* First-Time Mailbox Onboarding Tour */}
      {showOnboardingTour && (
        <OnboardingTour
          userName={activeUser.name}
          userEmail={activeUser.email}
          showNavRailStep={canUseFloatingNavRail}
          onComplete={() => handleFinishOnboardingTour(false)}
          onSkip={() => handleFinishOnboardingTour(true)}
        />
      )}

      {/* Undo Send Action Toast */}
      {pendingUndo && (
        <div
          role="status"
          className="fixed bottom-16 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-4 py-2.5 rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 shadow-lg text-xs"
        >
          <span className="tabular-nums">
            Message queued for TLS 1.3 delivery ({pendingUndo.secondsLeft}s)
            {pendingUndo.draft.requestReadReceipt ? ' · Read receipt requested' : ''}
          </span>
          <button
            type="button"
            onClick={handleUndoSend}
            className="inline-flex items-center gap-1 font-semibold text-blue-300 hover:text-blue-200 dark:text-blue-700 dark:hover:text-blue-800 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo Send
          </button>
          <button
            type="button"
            onClick={() => setPendingUndo(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Timed Task Reminder Alerts */}
      {activeReminderTaskIds.length > 0 && (
        <div
          aria-live="assertive"
          className="fixed top-16 right-4 z-50 w-80 sm:w-96 max-w-[calc(100vw-2rem)] space-y-2.5"
        >
          {activeReminderTaskIds.map((remTaskId) => {
            const remTask = tasks.find((t) => t.id === remTaskId);
            if (!remTask || remTask.completed) return null;
            return (
              <div
                key={remTask.id}
                role="alert"
                className="rounded-lg border border-amber-300 dark:border-amber-700/80 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/70">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <BellRing className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Task Reminder</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTasks((prev) =>
                        prev.map((t) =>
                          t.id === remTask.id && t.reminder
                            ? { ...t, reminder: { ...t.reminder, status: 'dismissed' } }
                            : t
                        )
                      );
                      setActiveReminderTaskIds((prev) => prev.filter((id) => id !== remTask.id));
                    }}
                    className="p-0.5 rounded text-amber-700/70 hover:text-amber-950 dark:text-amber-300/70 dark:hover:text-white cursor-pointer"
                    aria-label="Dismiss reminder"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-3.5 space-y-2.5">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {remTask.title}
                    </div>
                    {remTask.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {remTask.notes}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>
                        Scheduled{' '}
                        {remTask.reminder
                          ? new Date(remTask.reminder.remindAt).toLocaleTimeString([], {
                              hour: 'numeric',
                              minute: '2-digit',
                            })
                          : 'now'}
                      </span>
                      <span>·</span>
                      <span>Due {remTask.dueDate}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setTasks((prev) =>
                          prev.map((t) =>
                            t.id === remTask.id
                              ? {
                                  ...t,
                                  completed: true,
                                  reminder: t.reminder
                                    ? { ...t.reminder, status: 'dismissed' }
                                    : undefined,
                                }
                              : t
                          )
                        );
                        setActiveReminderTaskIds((prev) =>
                          prev.filter((id) => id !== remTask.id)
                        );
                        notify(`Marked "${remTask.title}" complete.`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      Mark Done
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const snoozedIso = new Date(Date.now() + 15 * 60 * 1000).toISOString();
                        setTasks((prev) =>
                          prev.map((t) =>
                            t.id === remTask.id
                              ? {
                                  ...t,
                                  reminder: {
                                    remindAt: snoozedIso,
                                    status: 'scheduled',
                                  },
                                }
                              : t
                          )
                        );
                        setActiveReminderTaskIds((prev) =>
                          prev.filter((id) => id !== remTask.id)
                        );
                        notify('Reminder snoozed for 15 minutes.');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium cursor-pointer"
                    >
                      <Clock className="w-3 h-3" />
                      Snooze 15m
                    </button>
                    {section !== 'tasks' && (
                      <button
                        type="button"
                        onClick={() => setSection('tasks')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-blue-700 dark:text-blue-400 hover:underline text-[11px] font-medium cursor-pointer ml-auto"
                      >
                        Open Tasks
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customer Domain White-Labeling Modal (Customer Logo & Mailbox Name per Domain) */}
      {isCurrentUserSuperAdmin && showDomainWhiteLabelModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Customer Domain White-Labeling"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                  Domain-Based Customer White-Labeling
                </div>
                <h3 className="text-base font-bold text-slate-950 dark:text-white mt-0.5">
                  White-Label Mailbox for @{activeMailboxWhiteLabelContext.domain || 'acme-corp.com'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDomainWhiteLabelModal(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close white-label modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const dom =
                  activeMailboxWhiteLabelContext.domain ||
                  extractDomainFromEmail(activeUser.email) ||
                  'acme-corp.com';
                const trimmedBrand = modalWlBrandName.trim() || `${dom} Mail`;
                const trimmedCompany = modalWlCompanyName.trim() || activeTenantName;
                const logoUrl =
                  modalWlLogoUrl.trim() ||
                  buildBrandLogoSvg({
                    initials: trimmedBrand.slice(0, 2).toUpperCase(),
                    bgStart: '#1d4ed8',
                    bgEnd: '#0f172a',
                    shape: 'hex',
                  });

                handleUpdateDomainWhiteLabel(activeUser.tenantId, dom, {
                  enabled: modalWlEnabled,
                  brandName: trimmedBrand,
                  companyName: trimmedCompany,
                  logoUrl,
                  tagline: modalWlTagline.trim() || `Enterprise Workspace for @${dom}`,
                  supportEmail: `it-support@${dom}`,
                  customerSuggestionNote: `Configured by ${activeUser.name} (${activeUser.email})`,
                  updatedAt: new Date().toISOString(),
                  updatedBy: activeUser.email,
                });
                setShowDomainWhiteLabelModal(false);
              }}
              className="p-5 space-y-4"
            >
              {/* Live Header Preview */}
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {modalWlLogoUrl ? (
                    <img
                      src={modalWlLogoUrl}
                      alt={modalWlBrandName}
                      className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center font-bold">
                      {modalWlBrandName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-950 dark:text-white truncate">
                      {modalWlBrandName || 'Customer Mail'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {modalWlCompanyName} · @{activeMailboxWhiteLabelContext.domain}
                    </div>
                  </div>
                </div>
                <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={modalWlEnabled}
                    onChange={(e) => setModalWlEnabled(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  <span>Enabled</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Customer Mailbox Brand Name
                  </label>
                  <input
                    type="text"
                    required
                    value={modalWlBrandName}
                    onChange={(e) => setModalWlBrandName(e.target.value)}
                    placeholder="e.g. Acme Global Mail"
                    className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Customer Company Name
                  </label>
                  <input
                    type="text"
                    required
                    value={modalWlCompanyName}
                    onChange={(e) => setModalWlCompanyName(e.target.value)}
                    placeholder="e.g. Acme Global Corporation"
                    className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-slate-700 dark:text-slate-300">
                  Customer Logo (Upload Image File, Paste URL, or Choose Crest)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={modalWlLogoUrl}
                    onChange={(e) => setModalWlLogoUrl(e.target.value)}
                    placeholder="https://... or data:image/svg+xml..."
                    className="flex-1 min-w-0 px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 font-medium cursor-pointer shrink-0">
                    <span>Upload Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setModalWlLogoUrl(reader.result);
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {BRAND_LOGO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setModalWlLogoUrl(preset.logoUrl)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 cursor-pointer"
                    >
                      <img src={preset.logoUrl} alt="" className="w-3.5 h-3.5 rounded-xs" />
                      <span>{preset.label.split(' (')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDomainWhiteLabelModal(false)}
                  className="px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-semibold cursor-pointer"
                >
                  Apply White-Label Brand
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Standard Notification Toast */}
      {toastMessage && !pendingUndo && (() => {
        const lowerToast = toastMessage.toLowerCase();
        const isReadReceiptToast =
          lowerToast.includes('read confirmation') ||
          lowerToast.includes('read (rfc 3798)') ||
          lowerToast.includes('read receipt');
        const isDeliveryToast =
          lowerToast.includes('delivered (rfc 3798)') ||
          lowerToast.includes('delivery confirmation') ||
          lowerToast.includes('sent via tls');

        return (
          <div
            key={toastMessage}
            role="status"
            className="fixed bottom-16 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 shadow-lg text-xs animate-receipt-toast-in"
          >
            {isReadReceiptToast ? (
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-blue-500/20 text-blue-300 dark:bg-blue-600/15 dark:text-blue-700 animate-receipt-arrive-read shrink-0">
                <CheckCheck className="w-3.5 h-3.5 animate-receipt-icon-confirm" />
              </span>
            ) : isDeliveryToast ? (
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 dark:bg-emerald-600/15 dark:text-emerald-700 animate-receipt-arrive-delivered shrink-0">
                <Check className="w-3.5 h-3.5 animate-receipt-icon-confirm" />
              </span>
            ) : null}
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}
      {/* Offline Mode Connectivity Indicator */}
      <OfflineBanner
        isOffline={isEffectivelyOffline}
        cachedThreadCount={offlineCacheStats.threadCount}
        isSimulatedOffline={isSimulatedOffline}
        onReconnect={() => setIsSimulatedOffline(false)}
      />
      </div>
    </div>
  );
}
