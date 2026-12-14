import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Inbox,
  Star,
  Flag,
  Clock,
  Send,
  FileEdit,
  Archive,
  ShieldAlert,
  Trash2,
  Folder,
  FolderPlus,
  Search,
  Paperclip,
  Reply,
  ReplyAll,
  Forward,
  CheckSquare,
  MailOpen,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Download,
  SlidersHorizontal,
  ArrowLeft,
  X,
  Plus,
  RefreshCw,
  Filter,
  Pencil,
  LayoutTemplate,
  Copy,
  PenSquare,
  Check,
  CheckCheck,
  FolderTree,
  Loader2,
  AlertCircle,
  Pin,
  PinOff,
  Mail,
  FolderInput,
  ArrowUpDown,
  AlertTriangle,
  VolumeX,
  Volume2,
  RotateCcw,
  FileCheck2,
  Palette,
  Menu,
  CalendarClock,
  Ban,
  Printer,
  FileDown,
  Globe,
  Play,
  Sparkles,
  Zap,
  Cpu,
} from 'lucide-react';
import { getClassificationBadgeClasses } from '../utils/mailboxDlp';
import {
  AiEngineGatewayState,
  AutoArchiveRule,
  ComposeDraft,
  EmailParticipant,
  EmailSignature,
  EmailTemplate,
  EmailTemplateCategory,
  EmailThread,
  FolderId,
  MailRule,
  MailSyncState,
  MessageReadReceipt,
  QuickCategoryResult,
  SearchIndexState,
  SecurityPolicy,
  SmartFolder,
  SmartFolderCondition,
  SmartFolderField,
  AuthenticatedMailboxUser,
  SmartFolderOperator,
  ThreadSummaryResult,
  UserMailSettings,
} from '../types';
import { Avatar } from './Avatar';
import { CURRENT_USER } from '../data/seedData';
import { querySearchIndex } from '../utils/searchIndex';
import {
  describeAutoClassifyActions,
  describeSmartFolder,
  evaluateSmartFolder,
  getSmartFolderColorTheme,
  getThreadClassificationIndicators,
  type ThreadClassificationIndicator,
} from '../utils/smartFolders';
import { getThreadLatestDate } from '../utils/autoArchiveEngine';
import { SafeHtmlSignature, htmlToPlainText } from '../utils/safeHtmlSignature';
import {
  fetchQuickCategorySuggestions,
  getCachedQuickCategory,
} from '../utils/quickCategoryClient';
import {
  fetchThreadSummary,
  getCachedThreadSummary,
} from '../utils/threadSummaryClient';
import {
  getAggregateReceiptState,
  type ReadReceiptDisplayState,
} from '../utils/readReceiptService';
import {
  getActivePolicyKeywordsList,
  groupThreadsBySmartPriority,
  type ThreadPriorityAssessment,
} from '../utils/smartSort';
import { exportEmailThreadToPdf, printEmailThread } from '../utils/mailPrintPdf';
import { fetchAiGatewayState, getProviderMetadata } from '../utils/aiEnginesClient';
import { AiEnginesGatewayPanel } from './AiEnginesManagerModal';

const PANE_SIZES_STORAGE_KEY = 'alphanova.mailPaneSizes.v1';
const DEFAULT_FOLDER_PANE_WIDTH = 240;
const DEFAULT_LIST_PANE_WIDTH = 380;
const DEFAULT_LIST_PANE_HEIGHT_PCT = 42;

interface SavedPaneSizes {
  folderWidth: number;
  listWidth: number;
  listHeightPct: number;
}

function loadSavedPaneSizes(): SavedPaneSizes {
  if (typeof window === 'undefined') {
    return {
      folderWidth: DEFAULT_FOLDER_PANE_WIDTH,
      listWidth: DEFAULT_LIST_PANE_WIDTH,
      listHeightPct: DEFAULT_LIST_PANE_HEIGHT_PCT,
    };
  }
  try {
    const raw = window.localStorage.getItem(PANE_SIZES_STORAGE_KEY);
    if (!raw) {
      return {
        folderWidth: DEFAULT_FOLDER_PANE_WIDTH,
        listWidth: DEFAULT_LIST_PANE_WIDTH,
        listHeightPct: DEFAULT_LIST_PANE_HEIGHT_PCT,
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavedPaneSizes>;
    return {
      folderWidth: Math.min(
        380,
        Math.max(180, Number(parsed.folderWidth) || DEFAULT_FOLDER_PANE_WIDTH)
      ),
      listWidth: Math.min(
        640,
        Math.max(260, Number(parsed.listWidth) || DEFAULT_LIST_PANE_WIDTH)
      ),
      listHeightPct: Math.min(
        72,
        Math.max(22, Number(parsed.listHeightPct) || DEFAULT_LIST_PANE_HEIGHT_PCT)
      ),
    };
  } catch {
    return {
      folderWidth: DEFAULT_FOLDER_PANE_WIDTH,
      listWidth: DEFAULT_LIST_PANE_WIDTH,
      listHeightPct: DEFAULT_LIST_PANE_HEIGHT_PCT,
    };
  }
}

const TEMPLATE_CATEGORIES: EmailTemplateCategory[] = [
  'Operations',
  'Security',
  'Executive',
  'Vendor & Legal',
  'General',
];

interface MailViewProps {
  currentUser?: AuthenticatedMailboxUser;
  threads: EmailThread[];
  mailSettings: UserMailSettings;
  showFolderSidebar?: boolean;
  onToggleSideMenu?: () => void;
  onUpdateMailSettings?: (patch: Partial<UserMailSettings>) => void;
  onOpenMailSettings: () => void;
  searchIndex: SearchIndexState;
  customFolders: string[];
  smartFolders: SmartFolder[];
  labels: string[];
  rules: MailRule[];
  autoArchiveRules: AutoArchiveRule[];
  syncState: MailSyncState;
  signatures: EmailSignature[];
  templates: EmailTemplate[];
  readReceipts: Record<string, MessageReadReceipt>;
  syncingReceipts?: boolean;
  securityPolicies: SecurityPolicy[];
  activeFolder: FolderId;
  activeLabel: string | null;
  activeSmartFolderId: string | null;
  selectedThreadId: string | null;
  onSelectFolder: (folder: FolderId) => void;
  onSelectLabel: (label: string | null) => void;
  onSelectSmartFolder: (smartFolderId: string | null) => void;
  onSelectThread: (threadId: string | null) => void;
  onToggleStar: (threadId: string) => void;
  onTogglePin: (threadId: string) => void;
  onToggleFlag: (threadId: string) => void;
  onToggleHighImportance: (threadId: string) => void;
  onToggleMuteThread: (threadId: string) => void;
  onSimulateIncomingReply: (threadId: string) => void;
  onRecallMessage: (threadId: string, messageId: string) => void;
  onToggleRead: (threadId: string, unread?: boolean) => void;
  onBulkMarkRead: (threadIds: string[], unread: boolean) => void;
  onBulkPinThreads: (threadIds: string[], pinned: boolean) => void;
  onBulkStarThreads: (threadIds: string[], starred: boolean) => void;
  onMoveThreads: (threadIds: string[], targetFolder: FolderId) => void;
  onDeleteThreads: (threadIds: string[]) => void;
  onAddCustomFolder: (name: string) => void;
  onAddSmartFolder: (folder: Omit<SmartFolder, 'id'>) => void;
  onUpdateSmartFolder: (folder: SmartFolder) => void;
  onDeleteSmartFolder: (id: string) => void;
  onRunSmartFolderClassification: (smartFolderId?: string) => void;
  onToggleSmartFolderAutoClassify: (smartFolderId: string) => void;
  onOpenCompose: (prefill?: Partial<ComposeDraft>) => void;
  onInlineReply: (
    threadId: string,
    body: string,
    mode: 'reply' | 'replyAll' | 'forward',
    forwardTo?: string,
    requestReadReceipt?: boolean
  ) => void;
  onCreateTaskFromThread: (thread: EmailThread) => void;
  onToggleRule: (ruleId: string) => void;
  onAddRule: (rule: Omit<MailRule, 'id'>) => void;
  onUpdateSignature: (sig: EmailSignature) => void;
  onAddTemplate: (tpl: Omit<EmailTemplate, 'id' | 'updatedAt' | 'usageCount'>) => void;
  onUpdateTemplate: (tpl: EmailTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onUseTemplate: (tpl: EmailTemplate) => void;
  onOpenSignatureSettings: () => void;
  onOpenAutoArchiveSettings: () => void;
  onTriggerSyncNow: () => void;
  onRebuildSearchIndex: () => void;
  onSyncReadReceipts: (messageId?: string) => void;
  onSimulateRecipientRead: (messageId: string, recipientEmail?: string) => void;
  onCycleReadReceiptStatus: (
    messageId: string,
    fallbackRecipients?: EmailParticipant[]
  ) => void;
  onQuickCategorizeThread: (threadId: string, folderName: string) => void;
  onNotify: (message: string) => void;
}

type MailFilter = 'all' | 'unread' | 'starred' | 'attachments';
type SearchScope = 'folder' | 'all';
type SearchDatePreset = 'any' | '7d' | '30d' | '90d' | 'custom';

function renderHighlightedText(text: string, query: string, fallbackTerm?: string) {
  const q = query.trim();
  const lower = text.toLowerCase();
  let needle = q;
  let idx = q ? lower.indexOf(q.toLowerCase()) : -1;

  if (idx === -1 && fallbackTerm && fallbackTerm.trim()) {
    needle = fallbackTerm.trim();
    idx = lower.indexOf(needle.toLowerCase());
  }

  if (idx === -1 || !needle) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-blue-100 text-blue-950 dark:bg-blue-900/70 dark:text-blue-100 rounded-xs px-0.5">
        {text.slice(idx, idx + needle.length)}
      </mark>
      {text.slice(idx + needle.length)}
    </>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MailView({
  currentUser,
  threads,
  mailSettings,
  showFolderSidebar = true,
  onToggleSideMenu,
  onUpdateMailSettings,
  onOpenMailSettings,
  searchIndex,
  customFolders,
  smartFolders,
  labels,
  rules,
  autoArchiveRules,
  syncState,
  signatures,
  templates,
  readReceipts,
  syncingReceipts = false,
  securityPolicies,
  activeFolder,
  activeLabel,
  activeSmartFolderId,
  selectedThreadId,
  onSelectFolder,
  onSelectLabel,
  onSelectSmartFolder,
  onSelectThread,
  onToggleStar,
  onTogglePin,
  onToggleFlag,
  onToggleHighImportance,
  onToggleMuteThread,
  onSimulateIncomingReply,
  onRecallMessage,
  onToggleRead,
  onBulkMarkRead,
  onBulkPinThreads,
  onBulkStarThreads,
  onMoveThreads,
  onDeleteThreads,
  onAddCustomFolder,
  onAddSmartFolder,
  onUpdateSmartFolder,
  onDeleteSmartFolder,
  onRunSmartFolderClassification,
  onToggleSmartFolderAutoClassify,
  onOpenCompose,
  onInlineReply,
  onCreateTaskFromThread,
  onToggleRule,
  onAddRule,
  onUpdateSignature,
  onAddTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  onUseTemplate,
  onOpenSignatureSettings,
  onOpenAutoArchiveSettings,
  onTriggerSyncNow,
  onRebuildSearchIndex,
  onSyncReadReceipts,
  onSimulateRecipientRead,
  onCycleReadReceiptStatus,
  onQuickCategorizeThread,
  onNotify,
}: MailViewProps) {
  const [activeMailMode, setActiveMailMode] = useState<'threads' | 'templates'>('threads');

  // Ensure external navigation (e.g. Archive button in Left Navigation Rail) leaves Templates mode
  useEffect(() => {
    setActiveMailMode('threads');
  }, [activeFolder, activeLabel, activeSmartFolderId]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('all');
  const [showSearchFilterMenu, setShowSearchFilterMenu] = useState(false);
  const [searchDatePreset, setSearchDatePreset] = useState<SearchDatePreset>('any');
  const [searchDateStart, setSearchDateStart] = useState('');
  const [searchDateEnd, setSearchDateEnd] = useState('');
  const [searchSenderFilter, setSearchSenderFilter] = useState('all');
  const [filterMode, setFilterMode] = useState<MailFilter>('all');
  const [inboxTab, setInboxTab] = useState<'focused' | 'other'>('focused');
  const [smartSortEnabled, setSmartSortEnabled] = useState(false);
  const [showSmartSortKeywords, setShowSmartSortKeywords] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // User-resizable 3-pane layout state (Folder Sidebar, Thread List, Reading Pane)
  const mailContainerRef = useRef<HTMLDivElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [paneSizes, setPaneSizes] = useState<SavedPaneSizes>(loadSavedPaneSizes);
  const [activeResizeHandle, setActiveResizeHandle] = useState<
    'folder' | 'listWidth' | 'listHeight' | null
  >(null);

  useEffect(() => {
    const el = mailContainerRef.current;
    if (!el) return;
    el.style.setProperty('--folder-pane-w', `${paneSizes.folderWidth}px`);
    el.style.setProperty('--list-pane-w', `${paneSizes.listWidth}px`);
    el.style.setProperty('--list-pane-h', `${paneSizes.listHeightPct}%`);
    try {
      window.localStorage.setItem(PANE_SIZES_STORAGE_KEY, JSON.stringify(paneSizes));
    } catch {
      // Ignore storage quota errors
    }
  }, [paneSizes]);

  const startPaneResize = (
    handle: 'folder' | 'listWidth' | 'listHeight',
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const initial = { ...paneSizes };
    const splitRect = splitContainerRef.current?.getBoundingClientRect();
    setActiveResizeHandle(handle);

    const onPointerMove = (moveEvent: PointerEvent) => {
      if (handle === 'folder') {
        const deltaX = moveEvent.clientX - startX;
        const nextWidth = Math.round(Math.min(380, Math.max(180, initial.folderWidth + deltaX)));
        setPaneSizes((prev) => (prev.folderWidth === nextWidth ? prev : { ...prev, folderWidth: nextWidth }));
      } else if (handle === 'listWidth') {
        const deltaX = moveEvent.clientX - startX;
        const maxAllowed = splitRect
          ? Math.min(640, Math.max(280, splitRect.width - 320))
          : 640;
        const nextWidth = Math.round(
          Math.min(maxAllowed, Math.max(260, initial.listWidth + deltaX))
        );
        setPaneSizes((prev) => (prev.listWidth === nextWidth ? prev : { ...prev, listWidth: nextWidth }));
      } else if (handle === 'listHeight' && splitRect && splitRect.height > 0) {
        const deltaY = moveEvent.clientY - startY;
        const deltaPct = (deltaY / splitRect.height) * 100;
        const nextPct = Math.round(
          Math.min(72, Math.max(22, initial.listHeightPct + deltaPct))
        );
        setPaneSizes((prev) =>
          prev.listHeightPct === nextPct ? prev : { ...prev, listHeightPct: nextPct }
        );
      }
    };

    const onPointerUp = () => {
      setActiveResizeHandle(null);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [showBulkMenu, setShowBulkMenu] = useState(false);
  const [showBulkMoveFolders, setShowBulkMoveFolders] = useState(false);
  const bulkMenuRef = useRef<HTMLDivElement | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [expandedAuthId, setExpandedAuthId] = useState<string | null>(null);
  const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(null);
  const [recallPanelMessageId, setRecallPanelMessageId] = useState<string | null>(null);

  // Track incoming read receipt & delivery confirmation state changes for smooth badge animations
  const [recentlyAnimatedMessages, setRecentlyAnimatedMessages] = useState<
    Record<string, { state: ReadReceiptDisplayState; seq: number }>
  >({});
  const [recentlyAnimatedRecipients, setRecentlyAnimatedRecipients] = useState<
    Record<string, { status: 'pending' | 'delivered' | 'read' | 'declined'; seq: number }>
  >({});
  const prevReceiptsSnapshotRef = useRef<
    Record<
      string,
      {
        state: ReadReceiptDisplayState;
        readCount: number;
        recipientStatuses: Record<string, string>;
      }
    > | null
  >(null);
  const receiptArrivalSeqRef = useRef(0);
  const receiptArrivalTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const buildSnapshot = (map: Record<string, MessageReadReceipt>) => {
      const snap: Record<
        string,
        {
          state: ReadReceiptDisplayState;
          readCount: number;
          recipientStatuses: Record<string, string>;
        }
      > = {};
      for (const [msgId, rec] of Object.entries(map)) {
        const recipientStatuses: Record<string, string> = {};
        let readCount = 0;
        for (const r of rec.recipients) {
          recipientStatuses[r.recipientEmail.toLowerCase()] = r.status;
          if (r.status === 'read') readCount += 1;
        }
        snap[msgId] = {
          state: getAggregateReceiptState(rec),
          readCount,
          recipientStatuses,
        };
      }
      return snap;
    };

    const nextSnapshot = buildSnapshot(readReceipts);
    const prevSnapshot = prevReceiptsSnapshotRef.current;
    prevReceiptsSnapshotRef.current = nextSnapshot;

    // Skip initial mount so pre-existing historical receipts stay calm at rest
    if (!prevSnapshot) return;

    const msgUpdates: Record<string, { state: ReadReceiptDisplayState; seq: number }> = {};
    const recUpdates: Record<
      string,
      { status: 'pending' | 'delivered' | 'read' | 'declined'; seq: number }
    > = {};

    for (const [msgId, rec] of Object.entries(readReceipts)) {
      const nextEntry = nextSnapshot[msgId];
      const prevEntry = prevSnapshot[msgId];
      if (!nextEntry) continue;

      const isNewMessage = !prevEntry;
      const stateChanged = Boolean(prevEntry && prevEntry.state !== nextEntry.state);
      const readCountIncreased = Boolean(prevEntry && nextEntry.readCount > prevEntry.readCount);

      if (isNewMessage || stateChanged || readCountIncreased) {
        receiptArrivalSeqRef.current += 1;
        msgUpdates[msgId] = {
          state: nextEntry.state,
          seq: receiptArrivalSeqRef.current,
        };
      }

      for (const r of rec.recipients) {
        const recKey = `${msgId}::${r.recipientEmail.toLowerCase()}`;
        const prevStatus = prevEntry?.recipientStatuses[r.recipientEmail.toLowerCase()];
        if (!prevEntry || prevStatus !== r.status) {
          receiptArrivalSeqRef.current += 1;
          recUpdates[recKey] = {
            status: r.status,
            seq: receiptArrivalSeqRef.current,
          };
        }
      }
    }

    const msgKeys = Object.keys(msgUpdates);
    if (msgKeys.length > 0) {
      setRecentlyAnimatedMessages((prev) => ({ ...prev, ...msgUpdates }));
      for (const msgId of msgKeys) {
        const timerKey = `msg:${msgId}`;
        if (receiptArrivalTimersRef.current[timerKey]) {
          window.clearTimeout(receiptArrivalTimersRef.current[timerKey]);
        }
        const expectedSeq = msgUpdates[msgId].seq;
        receiptArrivalTimersRef.current[timerKey] = window.setTimeout(() => {
          setRecentlyAnimatedMessages((prev) => {
            if (prev[msgId]?.seq !== expectedSeq) return prev;
            const copy = { ...prev };
            delete copy[msgId];
            return copy;
          });
          delete receiptArrivalTimersRef.current[timerKey];
        }, 1300);
      }
    }

    const recKeys = Object.keys(recUpdates);
    if (recKeys.length > 0) {
      setRecentlyAnimatedRecipients((prev) => ({ ...prev, ...recUpdates }));
      for (const recKey of recKeys) {
        const timerKey = `rec:${recKey}`;
        if (receiptArrivalTimersRef.current[timerKey]) {
          window.clearTimeout(receiptArrivalTimersRef.current[timerKey]);
        }
        const expectedSeq = recUpdates[recKey].seq;
        receiptArrivalTimersRef.current[timerKey] = window.setTimeout(() => {
          setRecentlyAnimatedRecipients((prev) => {
            if (prev[recKey]?.seq !== expectedSeq) return prev;
            const copy = { ...prev };
            delete copy[recKey];
            return copy;
          });
          delete receiptArrivalTimersRef.current[timerKey];
        }, 1300);
      }
    }
  }, [readReceipts]);

  useEffect(() => {
    const timers = receiptArrivalTimersRef.current;
    return () => {
      for (const id of Object.values(timers)) {
        window.clearTimeout(id);
      }
    };
  }, []);
  const [replyMode, setReplyMode] = useState<'reply' | 'replyAll' | 'forward' | null>(null);
  const [replyText, setReplyText] = useState('');
  const [forwardTo, setForwardTo] = useState('');
  const [inlineReadReceipt, setInlineReadReceipt] = useState(false);
  const [quickReplyText, setQuickReplyText] = useState('');
  const [quickReplyMode, setQuickReplyMode] = useState<'reply' | 'replyAll'>(
    mailSettings.defaultReplyMode
  );
  const [quickReplyReadReceipt, setQuickReplyReadReceipt] = useState(
    Boolean(mailSettings.alwaysRequestReadReceipt)
  );
  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const quickReplyInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'rules' | 'smartFolders' | 'signatures'>('rules');
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleField, setNewRuleField] = useState<'from' | 'subject' | 'to'>('from');
  const [newRuleValue, setNewRuleValue] = useState('');
  const [newRuleActionTarget, setNewRuleActionTarget] = useState(customFolders[0] ?? 'archive');

  // AI Quick Category state
  const [quickCatResult, setQuickCatResult] = useState<QuickCategoryResult | null>(null);
  const [quickCatLoading, setQuickCatLoading] = useState(false);
  const [quickCatError, setQuickCatError] = useState<string | null>(null);
  const [quickCatDismissedForId, setQuickCatDismissedForId] = useState<string | null>(null);
  const quickCatAbortRef = useRef<AbortController | null>(null);

  // AI Thread Summarize state
  const [summaryResult, setSummaryResult] = useState<ThreadSummaryResult | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [summaryDismissedForId, setSummaryDismissedForId] = useState<string | null>(null);
  const [summaryCopied, setSummaryCopied] = useState(false);
  const summaryAbortRef = useRef<AbortController | null>(null);

  // Multi-Model AI Engine API Gateway state
  const [aiGatewayState, setAiGatewayState] = useState<AiEngineGatewayState | null>(null);
  const [showAiEnginesModal, setShowAiEnginesModal] = useState(false);

  // Quick-View Hover Preview state
  const [quickView, setQuickView] = useState<{
    threadId: string;
    top: number;
    left: number;
  } | null>(null);
  const quickViewOpenTimerRef = useRef<number | null>(null);
  const quickViewCloseTimerRef = useRef<number | null>(null);

  // Templates Module State
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<
    'All' | EmailTemplateCategory
  >('All');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | 'new' | null>(
    templates[0]?.id ?? null
  );
  const [tplName, setTplName] = useState(templates[0]?.name ?? '');
  const [tplCategory, setTplCategory] = useState<EmailTemplateCategory>(
    templates[0]?.category ?? 'Operations'
  );
  const [tplDefaultTo, setTplDefaultTo] = useState(templates[0]?.defaultTo ?? '');
  const [tplDefaultCc, setTplDefaultCc] = useState(templates[0]?.defaultCc ?? '');
  const [tplSubject, setTplSubject] = useState(templates[0]?.subject ?? '');
  const [tplBody, setTplBody] = useState(templates[0]?.body ?? '');

  // Smart Folder & Automatic Classification Rules Builder State
  const [editingSmartFolderId, setEditingSmartFolderId] = useState<string | null>(null);
  const [sfName, setSfName] = useState('');
  const [sfMatchMode, setSfMatchMode] = useState<'all' | 'any'>('all');
  const [sfIncludeSpamTrash, setSfIncludeSpamTrash] = useState(false);
  const [sfConditions, setSfConditions] = useState<SmartFolderCondition[]>([
    { id: 'sfc-init-1', field: 'senderDomain', operator: 'equals', value: '' },
  ]);
  const [sfAutoClassifyEnabled, setSfAutoClassifyEnabled] = useState(true);
  const [sfAutoLabel, setSfAutoLabel] = useState('');
  const [sfAutoFlag, setSfAutoFlag] = useState(false);
  const [sfAutoHighImportance, setSfAutoHighImportance] = useState(false);
  const [sfAutoPin, setSfAutoPin] = useState(false);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (templateCategoryFilter !== 'All' && tpl.category !== templateCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.subject.toLowerCase().includes(q) ||
        tpl.body.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      );
    });
  }, [templates, templateSearch, templateCategoryFilter]);

  const activeTemplateObj = useMemo(
    () =>
      selectedTemplateId && selectedTemplateId !== 'new'
        ? templates.find((t) => t.id === selectedTemplateId) ?? null
        : null,
    [templates, selectedTemplateId]
  );

  const selectTemplateForEdit = (tpl: EmailTemplate) => {
    setSelectedTemplateId(tpl.id);
    setTplName(tpl.name);
    setTplCategory(tpl.category);
    setTplDefaultTo(tpl.defaultTo ?? '');
    setTplDefaultCc(tpl.defaultCc ?? '');
    setTplSubject(tpl.subject);
    setTplBody(tpl.body);
  };

  const startNewTemplate = () => {
    setSelectedTemplateId('new');
    setTplName('');
    setTplCategory('Operations');
    setTplDefaultTo('');
    setTplDefaultCc('');
    setTplSubject('');
    setTplBody('');
  };

  const handleSaveTemplateForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplSubject.trim()) {
      onNotify('Provide a template name and subject line.');
      return;
    }
    if (selectedTemplateId === 'new' || !activeTemplateObj) {
      onAddTemplate({
        name: tplName.trim(),
        category: tplCategory,
        subject: tplSubject.trim(),
        body: tplBody,
        defaultTo: tplDefaultTo.trim() || undefined,
        defaultCc: tplDefaultCc.trim() || undefined,
      });
      setSelectedTemplateId(null);
    } else {
      onUpdateTemplate({
        ...activeTemplateObj,
        name: tplName.trim(),
        category: tplCategory,
        subject: tplSubject.trim(),
        body: tplBody,
        defaultTo: tplDefaultTo.trim() || undefined,
        defaultCc: tplDefaultCc.trim() || undefined,
        updatedAt: new Date().toISOString().slice(0, 10),
      });
    }
  };

  const systemFolders: Array<{ id: FolderId; label: string; icon: typeof Inbox }> = [
    { id: 'inbox', label: 'Inbox', icon: Inbox },
    { id: 'starred', label: 'Starred', icon: Star },
    { id: 'scheduled', label: 'Scheduled', icon: Clock },
    { id: 'sent', label: 'Sent', icon: Send },
    { id: 'drafts', label: 'Drafts', icon: FileEdit },
    { id: 'archive', label: 'Archive', icon: Archive },
    { id: 'spam', label: 'Spam', icon: ShieldAlert },
    { id: 'trash', label: 'Trash', icon: Trash2 },
  ];

  const activeSmartFolder = useMemo(
    () => smartFolders.find((sf) => sf.id === activeSmartFolderId) ?? null,
    [smartFolders, activeSmartFolderId]
  );

  const smartFolderCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const sf of smartFolders) {
      counts[sf.id] = threads.filter((t) => evaluateSmartFolder(t, sf)).length;
    }
    return counts;
  }, [smartFolders, threads]);

  const threadClassificationMap = useMemo(() => {
    const map: Record<string, ThreadClassificationIndicator[]> = {};
    for (const t of threads) {
      map[t.id] = getThreadClassificationIndicators(t, smartFolders, rules);
    }
    return map;
  }, [threads, smartFolders, rules]);

  const previewSmartFolderMatches = useMemo(() => {
    const validConditions = sfConditions.filter(
      (c) =>
        c.field === 'hasAttachment' ||
        c.field === 'isUnread' ||
        c.field === 'authStatus' ||
        c.value.trim().length > 0
    );
    if (validConditions.length === 0) return 0;
    const draftSf: SmartFolder = {
      id: 'preview',
      name: sfName || 'Preview',
      matchMode: sfMatchMode,
      conditions: validConditions,
      includeSpamAndTrash: sfIncludeSpamTrash,
    };
    return threads.filter((t) => evaluateSmartFolder(t, draftSf)).length;
  }, [threads, sfName, sfMatchMode, sfConditions, sfIncludeSpamTrash]);

  const folderCounts = useMemo(() => {
    const map: Record<string, number> = {
      inbox: 0,
      starred: 0,
      scheduled: 0,
      drafts: 0,
      archive: 0,
      spam: 0,
    };
    for (const t of threads) {
      if (t.folder === 'inbox' && t.isUnread && !t.isMuted) map.inbox += 1;
      if (t.isStarred && t.folder !== 'trash') map.starred += 1;
      if (t.folder === 'scheduled') map.scheduled += 1;
      if (t.folder === 'drafts') map.drafts += 1;
      if (t.folder === 'archive') map.archive += 1;
      if (t.folder === 'spam') map.spam += 1;
    }
    return map;
  }, [threads]);

  const availableSenders = useMemo(() => {
    const map = new Map<string, string>();
    for (const thread of threads) {
      for (const msg of thread.messages) {
        if (msg.from.email && !map.has(msg.from.email)) {
          map.set(msg.from.email, msg.from.name);
        }
      }
    }
    return Array.from(map.entries())
      .map(([email, name]) => ({ email, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [threads]);

  const searchMatches = useMemo(
    () => querySearchIndex(searchIndex, searchQuery),
    [searchIndex, searchQuery]
  );

  const hasActiveSearch = searchQuery.trim().length > 0;
  const hasDateFilter =
    searchDatePreset !== 'any' &&
    (searchDatePreset !== 'custom' || Boolean(searchDateStart || searchDateEnd));
  const hasSenderFilter = searchSenderFilter !== 'all';
  const activeSearchFilterCount = (hasDateFilter ? 1 : 0) + (hasSenderFilter ? 1 : 0);
  const hasAnySearchCriteria = hasActiveSearch || activeSearchFilterCount > 0;

  const isOtherInboxThread = (thread: EmailThread): boolean => {
    if (thread.isPinned || thread.isStarred || thread.isFlagged || thread.importance === 'high') {
      return false;
    }
    const latestFrom = thread.messages[thread.messages.length - 1]?.from.email.toLowerCase() ?? '';
    const subj = thread.subject.toLowerCase();
    return (
      latestFrom.includes('noreply') ||
      latestFrom.includes('no-reply') ||
      latestFrom.includes('digest') ||
      latestFrom.includes('notifications') ||
      latestFrom.includes('alerts@') ||
      latestFrom.includes('newsletter') ||
      subj.includes('digest') ||
      subj.includes('newsletter') ||
      subj.includes('automated') ||
      subj.includes('weekly summary')
    );
  };

  const showFocusedInboxTabs =
    mailSettings.focusedInboxEnabled &&
    activeFolder === 'inbox' &&
    !activeLabel &&
    !activeSmartFolder &&
    !hasAnySearchCriteria;

  const focusedInboxCounts = useMemo(() => {
    let focused = 0;
    let other = 0;
    for (const thread of threads) {
      if (thread.folder !== 'inbox') continue;
      if (isOtherInboxThread(thread)) {
        other += 1;
      } else {
        focused += 1;
      }
    }
    return { focused, other };
  }, [threads]);

  const filteredThreads = useMemo(() => {
    const now = new Date();
    const matched = threads.filter((thread) => {
      // When searching or applying search filters across 'all' mailboxes, include all non-trash folders
      if (hasAnySearchCriteria && searchScope === 'all') {
        if (thread.folder === 'trash') return false;
      } else if (activeSmartFolder) {
        if (!evaluateSmartFolder(thread, activeSmartFolder)) return false;
      } else if (activeLabel) {
        if (!thread.labels.includes(activeLabel) || thread.folder === 'trash') return false;
      } else if (activeFolder === 'starred') {
        if (!thread.isStarred || thread.folder === 'trash') return false;
      } else {
        if (thread.folder !== activeFolder) return false;
      }

      if (showFocusedInboxTabs) {
        const isOther = isOtherInboxThread(thread);
        if (inboxTab === 'focused' && isOther) return false;
        if (inboxTab === 'other' && !isOther) return false;
      }

      if (filterMode === 'unread' && !thread.isUnread) return false;
      if (filterMode === 'starred' && !thread.isStarred) return false;
      if (
        filterMode === 'attachments' &&
        !thread.messages.some((m) => m.attachments.length > 0)
      ) {
        return false;
      }

      if (hasSenderFilter) {
        const senderMatch = thread.messages.some(
          (m) => m.from.email.toLowerCase() === searchSenderFilter.toLowerCase()
        );
        if (!senderMatch) return false;
      }

      if (hasDateFilter) {
        const latestDate = getThreadLatestDate(thread);
        if (!latestDate) return false;
        if (searchDatePreset === '7d' || searchDatePreset === '30d' || searchDatePreset === '90d') {
          const daysLimit =
            searchDatePreset === '7d' ? 7 : searchDatePreset === '30d' ? 30 : 90;
          const cutoffMs = now.getTime() - daysLimit * 24 * 60 * 60 * 1000;
          if (latestDate.getTime() < cutoffMs) return false;
        } else if (searchDatePreset === 'custom') {
          if (searchDateStart) {
            const startMs = new Date(`${searchDateStart}T00:00:00`).getTime();
            if (!Number.isNaN(startMs) && latestDate.getTime() < startMs) return false;
          }
          if (searchDateEnd) {
            const endMs = new Date(`${searchDateEnd}T23:59:59.999`).getTime();
            if (!Number.isNaN(endMs) && latestDate.getTime() > endMs) return false;
          }
        }
      }

      if (!hasActiveSearch) return true;
      return Boolean(searchMatches[thread.id]);
    });

    if (hasActiveSearch) {
      return [...matched].sort(
        (a, b) => (searchMatches[b.id]?.score ?? 0) - (searchMatches[a.id]?.score ?? 0)
      );
    }
    return [...matched].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
  }, [
    threads,
    activeFolder,
    activeLabel,
    activeSmartFolder,
    showFocusedInboxTabs,
    inboxTab,
    filterMode,
    hasActiveSearch,
    hasAnySearchCriteria,
    hasSenderFilter,
    searchSenderFilter,
    hasDateFilter,
    searchDatePreset,
    searchDateStart,
    searchDateEnd,
    searchScope,
    searchMatches,
  ]);

  const enabledSecurityPoliciesCount = useMemo(
    () => securityPolicies.filter((p) => p.enabled).length,
    [securityPolicies]
  );

  const activePolicyKeywords = useMemo(
    () => getActivePolicyKeywordsList(securityPolicies),
    [securityPolicies]
  );

  const smartSortGroups = useMemo(
    () =>
      smartSortEnabled && !hasActiveSearch
        ? groupThreadsBySmartPriority(filteredThreads, securityPolicies)
        : [],
    [smartSortEnabled, hasActiveSearch, filteredThreads, securityPolicies]
  );

  const selectedThread = useMemo(
    () => threads.find((t) => t.id === selectedThreadId) ?? null,
    [threads, selectedThreadId]
  );

  const isSelectedThreadIncoming = useMemo(() => {
    if (!selectedThread) return false;
    if (
      selectedThread.folder === 'sent' ||
      selectedThread.folder === 'drafts' ||
      selectedThread.folder === 'scheduled' ||
      selectedThread.folder === 'trash'
    ) {
      return false;
    }
    const activeEmail = (currentUser?.email ?? CURRENT_USER.email).toLowerCase();
    const firstSender = selectedThread.messages[0]?.from.email.toLowerCase();
    return Boolean(firstSender && firstSender !== activeEmail);
  }, [selectedThread, currentUser]);

  // Sync cached Quick Category suggestions & reset quick reply state when switching selected threads
  useEffect(() => {
    quickCatAbortRef.current?.abort();
    quickCatAbortRef.current = null;
    setQuickCatLoading(false);
    setQuickCatError(null);
    setRecallPanelMessageId(null);
    setReplyMode(null);
    setReplyText('');
    setForwardTo('');
    setQuickReplyText('');
    setQuickReplyMode(mailSettings.defaultReplyMode);
    setQuickReplyReadReceipt(Boolean(mailSettings.alwaysRequestReadReceipt));
    if (quickReplyInputRef.current) {
      quickReplyInputRef.current.style.height = 'auto';
    }

    if (!selectedThreadId) {
      setQuickCatResult(null);
      setSummaryResult(null);
      setSummaryError(null);
      setSummaryLoading(false);
      return;
    }

    const cached = getCachedQuickCategory(selectedThreadId);
    setQuickCatResult(cached);
    if (quickCatDismissedForId && quickCatDismissedForId !== selectedThreadId) {
      setQuickCatDismissedForId(null);
    }

    summaryAbortRef.current?.abort();
    setSummaryLoading(false);
    setSummaryError(null);
    setSummaryCopied(false);
    const activeThreadObj = threads.find((t) => t.id === selectedThreadId) ?? null;
    setSummaryResult(activeThreadObj ? getCachedThreadSummary(activeThreadObj) : null);
    if (summaryDismissedForId && summaryDismissedForId !== selectedThreadId) {
      setSummaryDismissedForId(null);
    }
  }, [selectedThreadId]);

  useEffect(() => {
    if (!quickReplyText.trim()) {
      setQuickReplyMode(mailSettings.defaultReplyMode);
    }
  }, [mailSettings.defaultReplyMode, quickReplyText]);

  const quickReplyTargets = useMemo(() => {
    if (!selectedThread) {
      return {
        primaryRecipient: null as EmailParticipant | null,
        ccRecipients: [] as EmailParticipant[],
        totalCount: 0,
      };
    }
    const lowerMe = (currentUser?.email ?? CURRENT_USER.email).toLowerCase();
    const lastMsg = selectedThread.messages[selectedThread.messages.length - 1];
    const lastExternalMsg = [...selectedThread.messages]
      .reverse()
      .find((m) => m.from.email.toLowerCase() !== lowerMe);

    const primaryRecipient =
      lastExternalMsg?.from ??
      lastMsg?.to.find((p) => p.email.toLowerCase() !== lowerMe) ??
      lastMsg?.from ??
      null;

    const seen = new Set<string>([lowerMe]);
    if (primaryRecipient?.email) {
      seen.add(primaryRecipient.email.toLowerCase());
    }
    const ccRecipients: EmailParticipant[] = [];
    for (const msg of selectedThread.messages) {
      for (const p of [msg.from, ...msg.to, ...(msg.cc ?? [])]) {
        const key = p.email.toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          ccRecipients.push(p);
        }
      }
    }

    return {
      primaryRecipient,
      ccRecipients,
      totalCount: (primaryRecipient ? 1 : 0) + ccRecipients.length,
    };
  }, [selectedThread, currentUser]);

  useEffect(() => {
    let active = true;
    fetchAiGatewayState()
      .then((state) => {
        if (active) setAiGatewayState(state);
      })
      .catch(() => {
        // Ignore initial unauthenticated fetch
      });
    return () => {
      active = false;
      quickCatAbortRef.current?.abort();
      summaryAbortRef.current?.abort();
    };
  }, []);

  const activeSummarizeEngine = useMemo(() => {
    if (!aiGatewayState) return null;
    return (
      aiGatewayState.engines.find(
        (e) => e.id === aiGatewayState.activeSummarizeEngineId
      ) ??
      aiGatewayState.engines[0] ??
      null
    );
  }, [aiGatewayState]);

  const activeQuickCatEngine = useMemo(() => {
    if (!aiGatewayState) return null;
    return (
      aiGatewayState.engines.find(
        (e) => e.id === aiGatewayState.activeQuickCategoryEngineId
      ) ??
      aiGatewayState.engines[0] ??
      null
    );
  }, [aiGatewayState]);

  const handleSummarizeThread = async (forceRefresh = false) => {
    if (!selectedThread) return;
    summaryAbortRef.current?.abort();
    const controller = new AbortController();
    summaryAbortRef.current = controller;

    setSummaryDismissedForId(null);
    setSummaryError(null);
    setSummaryCopied(false);
    setSummaryLoading(true);

    try {
      const result = await fetchThreadSummary(selectedThread, {
        forceRefresh,
        signal: controller.signal,
        engineId: activeSummarizeEngine?.id,
      });
      if (!controller.signal.aborted) {
        setSummaryResult(result);
        threadScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to summarize this thread right now.';
      setSummaryError(message);
    } finally {
      if (!controller.signal.aborted) {
        setSummaryLoading(false);
      }
    }
  };

  const handleCopySummary = async () => {
    if (!summaryResult?.summary) return;
    try {
      await navigator.clipboard?.writeText(summaryResult.summary);
      setSummaryCopied(true);
      onNotify('Copied AI thread summary to clipboard.');
      window.setTimeout(() => setSummaryCopied(false), 1800);
    } catch {
      onNotify('Unable to copy summary to clipboard.');
    }
  };

  const handleAnalyzeQuickCategory = async (forceRefresh = false) => {
    if (!selectedThread) return;
    quickCatAbortRef.current?.abort();
    const controller = new AbortController();
    quickCatAbortRef.current = controller;

    setQuickCatDismissedForId(null);
    setQuickCatError(null);
    setQuickCatLoading(true);

    try {
      const result = await fetchQuickCategorySuggestions(selectedThread, customFolders, {
        forceRefresh,
        signal: controller.signal,
        engineId: activeQuickCatEngine?.id,
      });
      if (!controller.signal.aborted) {
        setQuickCatResult(result);
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to fetch AI folder suggestions right now.';
      setQuickCatError(message);
    } finally {
      if (!controller.signal.aborted) {
        setQuickCatLoading(false);
      }
    }
  };

  useEffect(() => {
    setCheckedIds([]);
    setShowBulkMenu(false);
    setShowBulkMoveFolders(false);
    setQuickView(null);
  }, [activeFolder, activeLabel, activeSmartFolderId, activeMailMode]);

  const clearQuickViewTimers = () => {
    if (quickViewOpenTimerRef.current !== null) {
      window.clearTimeout(quickViewOpenTimerRef.current);
      quickViewOpenTimerRef.current = null;
    }
    if (quickViewCloseTimerRef.current !== null) {
      window.clearTimeout(quickViewCloseTimerRef.current);
      quickViewCloseTimerRef.current = null;
    }
  };

  const dismissQuickViewNow = () => {
    clearQuickViewTimers();
    setQuickView(null);
  };

  const scheduleOpenQuickView = (threadId: string, rowEl: HTMLElement) => {
    if (!mailSettings.showQuickViewHover) return;
    if (typeof window === 'undefined' || window.innerWidth < 768) return;
    clearQuickViewTimers();

    const rect = rowEl.getBoundingClientRect();
    const popupWidth = 360;
    const estimatedHeight = 276;
    const spaceRight = window.innerWidth - rect.right;
    const left =
      spaceRight >= popupWidth + 24
        ? rect.right + 10
        : Math.max(12, Math.min(rect.left - popupWidth - 10, window.innerWidth - popupWidth - 16));
    const top = Math.min(
      Math.max(rect.top - 8, 64),
      Math.max(64, window.innerHeight - estimatedHeight - 16)
    );

    const delayMs = quickView ? 40 : 240;
    quickViewOpenTimerRef.current = window.setTimeout(() => {
      setQuickView({ threadId, top, left });
      quickViewOpenTimerRef.current = null;
    }, delayMs);
  };

  const scheduleCloseQuickView = () => {
    if (quickViewOpenTimerRef.current !== null) {
      window.clearTimeout(quickViewOpenTimerRef.current);
      quickViewOpenTimerRef.current = null;
    }
    if (quickViewCloseTimerRef.current !== null) {
      window.clearTimeout(quickViewCloseTimerRef.current);
    }
    quickViewCloseTimerRef.current = window.setTimeout(() => {
      setQuickView(null);
      quickViewCloseTimerRef.current = null;
    }, 140);
  };

  const cancelCloseQuickView = () => {
    if (quickViewCloseTimerRef.current !== null) {
      window.clearTimeout(quickViewCloseTimerRef.current);
      quickViewCloseTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissQuickViewNow();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearQuickViewTimers();
    };
  }, []);

  const quickViewThread = useMemo(
    () => (quickView ? threads.find((t) => t.id === quickView.threadId) ?? null : null),
    [quickView, threads]
  );

  useEffect(() => {
    if (!showBulkMenu) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (bulkMenuRef.current && !bulkMenuRef.current.contains(event.target as Node)) {
        setShowBulkMenu(false);
        setShowBulkMoveFolders(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showBulkMenu]);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const visibleThreadIds = useMemo(() => filteredThreads.map((t) => t.id), [filteredThreads]);
  const selectedThreadsList = useMemo(
    () => threads.filter((t) => checkedIds.includes(t.id)),
    [threads, checkedIds]
  );
  const allVisibleSelected =
    visibleThreadIds.length > 0 && visibleThreadIds.every((id) => checkedIds.includes(id));
  const someVisibleSelected =
    !allVisibleSelected && visibleThreadIds.some((id) => checkedIds.includes(id));

  const allSelectedPinned =
    selectedThreadsList.length > 0 && selectedThreadsList.every((t) => Boolean(t.isPinned));
  const anySelectedPinned = selectedThreadsList.some((t) => Boolean(t.isPinned));
  const allSelectedStarred =
    selectedThreadsList.length > 0 && selectedThreadsList.every((t) => t.isStarred);

  const handleToggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setCheckedIds([]);
      setShowBulkMenu(false);
      setShowBulkMoveFolders(false);
    } else {
      setCheckedIds(visibleThreadIds);
    }
  };

  const closeBulkMenuAndClear = () => {
    setShowBulkMenu(false);
    setShowBulkMoveFolders(false);
    setCheckedIds([]);
  };

  const handleBulkAction = (
    action:
      | 'read'
      | 'unread'
      | 'pin'
      | 'unpin'
      | 'star'
      | 'unstar'
      | 'archive'
      | 'spam'
      | 'trash'
  ) => {
    if (checkedIds.length === 0) return;
    if (action === 'read') {
      onBulkMarkRead(checkedIds, false);
    } else if (action === 'unread') {
      onBulkMarkRead(checkedIds, true);
    } else if (action === 'pin') {
      onBulkPinThreads(checkedIds, true);
    } else if (action === 'unpin') {
      onBulkPinThreads(checkedIds, false);
    } else if (action === 'star') {
      onBulkStarThreads(checkedIds, true);
    } else if (action === 'unstar') {
      onBulkStarThreads(checkedIds, false);
    } else if (action === 'archive') {
      onMoveThreads(checkedIds, 'archive');
    } else if (action === 'spam') {
      onMoveThreads(checkedIds, 'spam');
    } else if (action === 'trash') {
      onDeleteThreads(checkedIds);
    }
    closeBulkMenuAndClear();
  };

  const handleBulkMoveToFolder = (targetFolder: FolderId) => {
    if (checkedIds.length === 0) return;
    onMoveThreads(checkedIds, targetFolder);
    closeBulkMenuAndClear();
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFolderName.trim();
    if (!cleaned) return;
    onAddCustomFolder(cleaned);
    setNewFolderName('');
    setCreatingFolder(false);
  };

  const scrollThreadToLatestMessage = () => {
    requestAnimationFrame(() => {
      const scroller = threadScrollRef.current;
      if (!scroller) return;
      scroller.scrollTo({
        top: mailSettings.newestMessagesFirst ? 0 : scroller.scrollHeight,
        behavior: 'smooth',
      });
    });
  };

  const handleSendInlineReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !replyMode || !replyText.trim()) return;
    if (replyMode === 'forward' && !forwardTo.trim()) {
      onNotify('Enter a recipient email address to forward this thread.');
      return;
    }
    onInlineReply(
      selectedThread.id,
      replyText.trim(),
      replyMode,
      forwardTo.trim(),
      inlineReadReceipt
    );
    setReplyText('');
    setForwardTo('');
    setInlineReadReceipt(false);
    setReplyMode(null);
    scrollThreadToLatestMessage();
  };

  const handleSendQuickReply = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = quickReplyText.trim();
    if (!selectedThread || !cleaned) return;
    onInlineReply(
      selectedThread.id,
      cleaned,
      quickReplyMode,
      undefined,
      quickReplyReadReceipt
    );
    setQuickReplyText('');
    if (quickReplyInputRef.current) {
      quickReplyInputRef.current.style.height = 'auto';
    }
    scrollThreadToLatestMessage();
  };

  const handleFocusQuickReply = (mode: 'reply' | 'replyAll') => {
    setReplyMode(null);
    setQuickReplyMode(mode);
    requestAnimationFrame(() => {
      quickReplyInputRef.current?.focus();
    });
  };

  const handleExpandQuickReplyToCompose = () => {
    if (!selectedThread) return;
    const replySubject = /^re:/i.test(selectedThread.subject)
      ? selectedThread.subject
      : `Re: ${selectedThread.subject}`;
    onOpenCompose({
      to: quickReplyTargets.primaryRecipient?.email ?? '',
      cc:
        quickReplyMode === 'replyAll'
          ? quickReplyTargets.ccRecipients.map((p) => p.email).join(', ')
          : '',
      subject: replySubject,
      body: quickReplyText,
      replyToThreadId: selectedThread.id,
      requestReadReceipt: quickReplyReadReceipt,
    });
    setQuickReplyText('');
    if (quickReplyInputRef.current) {
      quickReplyInputRef.current.style.height = 'auto';
    }
  };

  const handleCreateRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleName.trim() || !newRuleValue.trim()) return;
    onAddRule({
      name: newRuleName.trim(),
      conditionField: newRuleField,
      conditionValue: newRuleValue.trim(),
      actionType: 'move',
      actionTarget: newRuleActionTarget,
      enabled: true,
    });
    setNewRuleName('');
    setNewRuleValue('');
  };

  const resetSmartFolderForm = () => {
    setEditingSmartFolderId(null);
    setSfName('');
    setSfMatchMode('all');
    setSfIncludeSpamTrash(false);
    setSfConditions([
      { id: `sfc-${Date.now()}`, field: 'senderDomain', operator: 'equals', value: '' },
    ]);
    setSfAutoClassifyEnabled(true);
    setSfAutoLabel('');
    setSfAutoFlag(false);
    setSfAutoHighImportance(false);
    setSfAutoPin(false);
  };

  const openSmartFolderCreator = () => {
    resetSmartFolderForm();
    setSettingsTab('smartFolders');
    setShowSettingsModal(true);
  };

  const openSmartFolderEditor = (sf: SmartFolder) => {
    setEditingSmartFolderId(sf.id);
    setSfName(sf.name);
    setSfMatchMode(sf.matchMode);
    setSfIncludeSpamTrash(Boolean(sf.includeSpamAndTrash));
    setSfConditions(sf.conditions.map((c) => ({ ...c })));
    setSfAutoClassifyEnabled(Boolean(sf.autoClassify?.enabled));
    setSfAutoLabel(sf.autoClassify?.applyLabel ?? '');
    setSfAutoFlag(Boolean(sf.autoClassify?.flagMatched));
    setSfAutoHighImportance(Boolean(sf.autoClassify?.markHighImportance));
    setSfAutoPin(Boolean(sf.autoClassify?.pinMatched));
    setSettingsTab('smartFolders');
    setShowSettingsModal(true);
  };

  const applyClassificationPreset = (preset: 'domain' | 'attachment' | 'bodyKeywords') => {
    const stamp = Date.now();
    if (preset === 'domain') {
      if (!sfName.trim()) setSfName('Partner Domain Mail');
      setSfMatchMode('all');
      setSfConditions([
        { id: `sfc-${stamp}-1`, field: 'senderDomain', operator: 'equals', value: 'acme-corp.com' },
      ]);
      setSfAutoClassifyEnabled(true);
    } else if (preset === 'attachment') {
      if (!sfName.trim()) setSfName('Attachment Documents');
      setSfMatchMode('all');
      setSfConditions([
        { id: `sfc-${stamp}-1`, field: 'hasAttachment', operator: 'equals', value: 'true' },
      ]);
      setSfAutoClassifyEnabled(true);
    } else {
      if (!sfName.trim()) setSfName('Audit & Security Keywords');
      setSfMatchMode('any');
      setSfConditions([
        {
          id: `sfc-${stamp}-1`,
          field: 'bodyPattern',
          operator: 'matchesAny',
          value: 'SOC 2, retention, legal hold, DKIM',
        },
      ]);
      setSfAutoClassifyEnabled(true);
      setSfAutoFlag(true);
    }
  };

  const handleSmartFolderFieldChange = (condId: string, field: SmartFolderField) => {
    setSfConditions((prev) =>
      prev.map((c) => {
        if (c.id !== condId) return c;
        if (field === 'hasAttachment' || field === 'isUnread') {
          return { ...c, field, operator: 'equals', value: 'true' };
        }
        if (field === 'authStatus') {
          return { ...c, field, operator: 'equals', value: 'pass' };
        }
        if (field === 'label') {
          return { ...c, field, operator: 'equals', value: labels[0] ?? 'Executive' };
        }
        if (field === 'senderDomain') {
          return {
            ...c,
            field,
            operator: 'equals',
            value: c.field === 'senderDomain' ? c.value : '',
          };
        }
        if (field === 'bodyPattern') {
          return {
            ...c,
            field,
            operator: 'matchesAny',
            value: c.field === 'bodyPattern' || c.field === 'body' ? c.value : '',
          };
        }
        const keepValue =
          c.field === 'from' || c.field === 'to' || c.field === 'subject' || c.field === 'body'
            ? c.value
            : '';
        return { ...c, field, operator: 'contains', value: keepValue };
      })
    );
  };

  const handleAddConditionRow = () => {
    setSfConditions((prev) => [
      ...prev,
      { id: `sfc-${Date.now()}-${prev.length}`, field: 'bodyPattern', operator: 'matchesAny', value: '' },
    ]);
  };

  const handleRemoveConditionRow = (condId: string) => {
    setSfConditions((prev) => (prev.length > 1 ? prev.filter((c) => c.id !== condId) : prev));
  };

  const handleSaveSmartFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = sfName.trim();
    const cleanedConditions = sfConditions.filter(
      (c) =>
        c.field === 'hasAttachment' ||
        c.field === 'isUnread' ||
        c.field === 'authStatus' ||
        c.value.trim().length > 0
    );
    if (!trimmedName || cleanedConditions.length === 0) {
      onNotify('Provide a Smart Folder name and at least one classification criterion.');
      return;
    }

    const existingFolder = editingSmartFolderId
      ? smartFolders.find((sf) => sf.id === editingSmartFolderId)
      : undefined;

    const autoClassify = {
      enabled: sfAutoClassifyEnabled,
      applyLabel: sfAutoLabel.trim() || undefined,
      flagMatched: sfAutoFlag,
      markHighImportance: sfAutoHighImportance,
      pinMatched: sfAutoPin,
      lastRunAt: existingFolder?.autoClassify?.lastRunAt,
      classifiedCount: existingFolder?.autoClassify?.classifiedCount,
    };

    if (editingSmartFolderId) {
      onUpdateSmartFolder({
        id: editingSmartFolderId,
        name: trimmedName,
        matchMode: sfMatchMode,
        conditions: cleanedConditions.map((c) => ({ ...c, value: c.value.trim() })),
        includeSpamAndTrash: sfIncludeSpamTrash,
        autoClassify,
      });
    } else {
      onAddSmartFolder({
        name: trimmedName,
        matchMode: sfMatchMode,
        conditions: cleanedConditions.map((c) => ({ ...c, value: c.value.trim() })),
        includeSpamAndTrash: sfIncludeSpamTrash,
        autoClassify,
      });
    }
    resetSmartFolderForm();
  };

  const activeMailboxUser = currentUser ?? CURRENT_USER;
  const quotaPct = Math.min(
    100,
    Math.round((activeMailboxUser.quotaUsedGb / activeMailboxUser.quotaLimitGb) * 100)
  );

  return (
    <div
      ref={mailContainerRef}
      className={`flex flex-1 min-h-0 overflow-hidden bg-white dark:bg-slate-950 ${
        activeResizeHandle ? 'select-none' : ''
      }`}
    >
      {/* Column 1: Mailbox Folders & Labels */}
      <aside
        className={`${
          showFolderSidebar ? 'hidden lg:flex' : 'hidden'
        } lg:w-[var(--folder-pane-w,240px)] shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40`}
      >
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {onToggleSideMenu && (
              <button
                type="button"
                onClick={onToggleSideMenu}
                className="p-1 rounded text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Hide side menubar"
                aria-label="Hide side menubar"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
              Mailbox
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveMailMode('threads');
                setShowSearchFilterMenu(false);
                requestAnimationFrame(() => searchInputRef.current?.focus());
              }}
              className="p-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Focus mailbox fuzzy search"
              aria-label="Search mailbox"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenMailSettings}
              className="p-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Mail & Display settings (reading pane, colors, density)"
              aria-label="Open mail and display settings"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className="group/rulesbtn inline-flex items-center p-1 rounded text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-all duration-200 cursor-pointer"
              title="Rules & automated inbox filters"
              aria-label="Rules"
            >
              <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/rulesbtn:max-w-[90px] group-hover/rulesbtn:opacity-100 group-hover/rulesbtn:translate-x-0 group-hover/rulesbtn:mr-1 transition-all duration-200 ease-out whitespace-nowrap">
                Rules
              </span>
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-5">
          <nav aria-label="System folders" className="space-y-0.5">
            {systemFolders.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeMailMode === 'threads' &&
                !activeLabel &&
                !activeSmartFolderId &&
                activeFolder === item.id;
              const count = folderCounts[item.id] ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveMailMode('threads');
                    onSelectLabel(null);
                    onSelectSmartFolder(null);
                    onSelectFolder(item.id);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 text-blue-800 font-semibold dark:bg-blue-950/60 dark:text-blue-200'
                      : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {count > 0 && (
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Draft Templates Module Entry */}
          <div>
            <div className="px-3 mb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Reusable Drafts
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveMailMode('templates');
                if (!selectedTemplateId && templates[0]) {
                  selectTemplateForEdit(templates[0]);
                }
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer ${
                activeMailMode === 'templates'
                  ? 'bg-blue-50 text-blue-800 font-semibold dark:bg-blue-950/60 dark:text-blue-200'
                  : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <LayoutTemplate className="w-4 h-4 shrink-0" />
                <span className="truncate">Templates</span>
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {templates.length}
              </span>
            </button>
          </div>

          {/* Smart Folders (Virtual Dynamic Views & Automatic Classification Rules) */}
          <div>
            <div className="flex items-center justify-between px-3 mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Smart Folders
              </span>
              <div className="flex items-center gap-0.5">
                {smartFolders.some((sf) => sf.autoClassify?.enabled) && (
                  <button
                    type="button"
                    onClick={() => onRunSmartFolderClassification()}
                    className="p-1 rounded text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-200 dark:hover:bg-blue-950/60 cursor-pointer"
                    title="Run all Smart Folder automatic classification rules"
                    aria-label="Run automatic classification rules"
                  >
                    <Zap className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={openSmartFolderCreator}
                  className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Create Smart Folder & Automatic Classification Rule"
                  aria-label="Create Smart Folder"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="space-y-0.5">
              {smartFolders.map((sf, sfIdx) => {
                const isActive = activeMailMode === 'threads' && activeSmartFolderId === sf.id;
                const count = smartFolderCounts[sf.id] ?? 0;
                const isAutoEnabled = Boolean(sf.autoClassify?.enabled);
                const sfTheme = getSmartFolderColorTheme(sf, sfIdx);
                return (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => {
                      setActiveMailMode('threads');
                      onSelectLabel(null);
                      onSelectSmartFolder(sf.id);
                    }}
                    title={`${describeSmartFolder(sf)} · ${describeAutoClassifyActions(sf)}`}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-800 font-semibold dark:bg-blue-950/60 dark:text-blue-200'
                        : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-2 h-2 rounded-full shrink-0 ${sfTheme.dotClass}`}
                      />
                      <span className="truncate">{sf.name}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {isAutoEnabled && (
                        <span
                          className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded border text-[9px] font-semibold uppercase tracking-wide ${sfTheme.chipClass}`}
                          title={describeAutoClassifyActions(sf)}
                        >
                          Auto
                        </span>
                      )}
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        {count}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Folders */}
          <div>
            <div className="flex items-center justify-between px-3 mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Folders
              </span>
              <button
                type="button"
                onClick={() => setCreatingFolder((prev) => !prev)}
                className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Create folder"
                aria-label="Create folder"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {creatingFolder && (
              <form onSubmit={handleCreateFolderSubmit} className="px-2 mb-2 flex gap-1">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name"
                  autoFocus
                  className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
                <button
                  type="submit"
                  className="px-2 py-1 text-xs font-medium rounded bg-blue-700 text-white hover:bg-blue-800 cursor-pointer"
                >
                  Add
                </button>
              </form>
            )}

            <div className="space-y-0.5">
              {customFolders.map((folder) => {
                const isActive =
                  activeMailMode === 'threads' &&
                  !activeLabel &&
                  !activeSmartFolderId &&
                  activeFolder === folder;
                const count = threads.filter((t) => t.folder === folder).length;
                return (
                  <button
                    key={folder}
                    type="button"
                    onClick={() => {
                      setActiveMailMode('threads');
                      onSelectLabel(null);
                      onSelectSmartFolder(null);
                      onSelectFolder(folder);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-800 font-semibold dark:bg-blue-950/60 dark:text-blue-200'
                        : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Folder className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                      <span className="truncate">{folder}</span>
                    </span>
                    {count > 0 && (
                      <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Labels */}
          <div>
            <div className="px-3 mb-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Labels
            </div>
            <div className="space-y-0.5">
              {labels.map((label) => {
                const isActive =
                  activeMailMode === 'threads' && !activeSmartFolderId && activeLabel === label;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setActiveMailMode('threads');
                      onSelectSmartFolder(null);
                      onSelectLabel(isActive ? null : label);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-800 font-semibold dark:bg-blue-950/60 dark:text-blue-200'
                        : 'text-slate-600 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Storage Quota */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-600 dark:text-slate-400 font-medium">Mailbox Quota</span>
            <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {activeMailboxUser.quotaUsedGb.toFixed(1)} / {activeMailboxUser.quotaLimitGb} GB
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
      </aside>

      {/* Drag Resize Handle: Folder Sidebar <-> Mail List */}
      {showFolderSidebar && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize folder sidebar width"
          aria-valuemin={180}
          aria-valuemax={380}
          aria-valuenow={paneSizes.folderWidth}
          tabIndex={0}
          onPointerDown={(e) => startPaneResize('folder', e)}
          onDoubleClick={() =>
            setPaneSizes((prev) => ({ ...prev, folderWidth: DEFAULT_FOLDER_PANE_WIDTH }))
          }
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              setPaneSizes((prev) => ({
                ...prev,
                folderWidth: Math.max(180, prev.folderWidth - 16),
              }));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              setPaneSizes((prev) => ({
                ...prev,
                folderWidth: Math.min(380, prev.folderWidth + 16),
              }));
            }
          }}
          title="Drag to resize folder sidebar · Double-click to reset"
          className={`hidden lg:flex w-1.5 -ml-[3px] z-20 shrink-0 cursor-col-resize items-center justify-center group transition-colors ${
            activeResizeHandle === 'folder'
              ? 'bg-blue-600/25 dark:bg-blue-500/30'
              : 'hover:bg-blue-600/15 dark:hover:bg-blue-500/20'
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-0.5 h-10 rounded-full transition-colors ${
              activeResizeHandle === 'folder'
                ? 'bg-blue-600 dark:bg-blue-400'
                : 'bg-transparent group-hover:bg-blue-500/80 dark:group-hover:bg-blue-400/80'
            }`}
          />
        </div>
      )}

      {/* Columns 2 & 3: Templates Workspace OR Thread List + Reader */}
      {activeMailMode === 'templates' ? (
        <>
          {/* Templates Column 2: Saved Draft Templates List */}
          <section
            className={`${
              selectedTemplateId ? 'hidden md:flex' : 'flex'
            } w-full md:w-[360px] xl:w-[400px] shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950`}
          >
            {/* Mobile Folder Switcher */}
            <div className="flex lg:hidden items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <select
                aria-label="Select mailbox folder"
                value="module:templates"
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'module:templates') {
                    setActiveMailMode('templates');
                    return;
                  }
                  setActiveMailMode('threads');
                  if (val.startsWith('smart:')) {
                    onSelectLabel(null);
                    onSelectSmartFolder(val.slice(6));
                  } else if (val.startsWith('label:')) {
                    onSelectSmartFolder(null);
                    onSelectLabel(val.slice(6));
                  } else {
                    onSelectSmartFolder(null);
                    onSelectLabel(null);
                    onSelectFolder(val);
                  }
                }}
                className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {systemFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
                <option value="module:templates">Templates ({templates.length})</option>
                {smartFolders.map((sf) => (
                  <option key={sf.id} value={`smart:${sf.id}`}>
                    Smart: {sf.name} ({smartFolderCounts[sf.id] ?? 0})
                  </option>
                ))}
                {customFolders.map((f) => (
                  <option key={f} value={f}>
                    Folder: {f}
                  </option>
                ))}
                {labels.map((l) => (
                  <option key={l} value={`label:${l}`}>
                    Label: {l}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={startNewTemplate}
                className="px-2.5 py-1.5 text-xs font-semibold rounded bg-blue-700 text-white whitespace-nowrap cursor-pointer"
              >
                + New
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                    Email Templates
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {templates.length} reusable{' '}
                    {templates.length === 1 ? 'draft' : 'drafts'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startNewTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Template
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  placeholder="Search templates by name, subject, body..."
                  className="w-full pl-9 pr-8 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-blue-600"
                />
                {templateSearch && (
                  <button
                    type="button"
                    onClick={() => setTemplateSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    aria-label="Clear template search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="template-cat-filter"
                  className="text-[11px] text-slate-500 dark:text-slate-400"
                >
                  Category
                </label>
                <select
                  id="template-cat-filter"
                  value={templateCategoryFilter}
                  onChange={(e) =>
                    setTemplateCategoryFilter(
                      e.target.value as 'All' | EmailTemplateCategory
                    )
                  }
                  className="flex-1 max-w-[200px] px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                >
                  <option value="All">All Categories</option>
                  {TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredTemplates.map((tpl) => {
                const isSelected = selectedTemplateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => selectTemplateForEdit(tpl)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-blue-950/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm truncate ${
                          isSelected
                            ? 'font-semibold text-blue-950 dark:text-blue-100'
                            : 'font-medium text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {tpl.name}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {tpl.usageCount} uses
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 truncate mt-1">
                      {tpl.subject}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                      <span>{tpl.category}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">Updated {tpl.updatedAt}</span>
                    </div>
                  </button>
                );
              })}

              {filteredTemplates.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                  <p>No email templates match your current filter.</p>
                  <button
                    type="button"
                    onClick={startNewTemplate}
                    className="text-blue-700 dark:text-blue-400 font-medium hover:underline cursor-pointer"
                  >
                    Create a new template
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Templates Column 3: Template Editor & Compose Launcher */}
          <main
            className={`${
              selectedTemplateId ? 'flex' : 'hidden md:flex'
            } flex-1 min-w-0 flex-col bg-white dark:bg-slate-950 overflow-hidden`}
          >
            {!selectedTemplateId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 dark:text-slate-400 space-y-3">
                <LayoutTemplate className="w-8 h-8 text-slate-300 dark:text-slate-700" />
                <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Select a template to inspect, edit, or launch in Compose
                </div>
                <button
                  type="button"
                  onClick={startNewTemplate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create New Template
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSaveTemplateForm}
                className="flex-1 flex flex-col min-h-0 overflow-hidden"
              >
                {/* Editor Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedTemplateId(null)}
                      className="md:hidden p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="Back to templates list"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-950 dark:text-white truncate">
                        {selectedTemplateId === 'new'
                          ? 'New Reusable Template'
                          : activeTemplateObj?.name ?? 'Edit Template'}
                      </h3>
                      {activeTemplateObj && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {activeTemplateObj.category} · Used {activeTemplateObj.usageCount}{' '}
                          {activeTemplateObj.usageCount === 1 ? 'time' : 'times'} · Updated{' '}
                          {activeTemplateObj.updatedAt}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {activeTemplateObj && (
                      <>
                        <button
                          type="button"
                          onClick={() => onUseTemplate(activeTemplateObj)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <PenSquare className="w-3.5 h-3.5" />
                          Use in Compose
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAddTemplate({
                              name: `${activeTemplateObj.name} (Copy)`,
                              category: activeTemplateObj.category,
                              subject: activeTemplateObj.subject,
                              body: activeTemplateObj.body,
                              defaultTo: activeTemplateObj.defaultTo,
                              defaultCc: activeTemplateObj.defaultCc,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const remaining = templates.filter(
                              (t) => t.id !== activeTemplateObj.id
                            );
                            onDeleteTemplate(activeTemplateObj.id);
                            if (remaining[0]) {
                              selectTemplateForEdit(remaining[0]);
                            } else {
                              setSelectedTemplateId(null);
                            }
                          }}
                          className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-700 hover:border-red-200 dark:text-slate-400 dark:hover:text-red-400 dark:hover:border-red-900 cursor-pointer"
                          title="Delete template"
                          aria-label="Delete template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Editor Body Fields */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="tpl-name"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Template Name
                      </label>
                      <input
                        id="tpl-name"
                        type="text"
                        required
                        value={tplName}
                        onChange={(e) => setTplName(e.target.value)}
                        placeholder="e.g. Scheduled Maintenance Notice"
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="tpl-category"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Category
                      </label>
                      <select
                        id="tpl-category"
                        value={tplCategory}
                        onChange={(e) =>
                          setTplCategory(e.target.value as EmailTemplateCategory)
                        }
                        className="w-full px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                      >
                        {TEMPLATE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="tpl-default-to"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Default Recipients (To, optional)
                      </label>
                      <input
                        id="tpl-default-to"
                        type="text"
                        value={tplDefaultTo}
                        onChange={(e) => setTplDefaultTo(e.target.value)}
                        placeholder="team@acme-corp.com"
                        className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="tpl-default-cc"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Default CC (optional)
                      </label>
                      <input
                        id="tpl-default-cc"
                        type="text"
                        value={tplDefaultCc}
                        onChange={(e) => setTplDefaultCc(e.target.value)}
                        placeholder="compliance@acme-corp.com"
                        className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="tpl-subject"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Subject Line
                    </label>
                    <input
                      id="tpl-subject"
                      type="text"
                      required
                      value={tplSubject}
                      onChange={(e) => setTplSubject(e.target.value)}
                      placeholder="[Action Required] Subject with {{placeholders}}"
                      className="w-full px-3 py-2 text-sm font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="flex-1 flex flex-col">
                    <label
                      htmlFor="tpl-body"
                      className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                    >
                      Message Body
                    </label>
                    <textarea
                      id="tpl-body"
                      rows={12}
                      value={tplBody}
                      onChange={(e) => setTplBody(e.target.value)}
                      placeholder="Draft reusable body text. Use [Placeholder] tokens where recipients or dates vary..."
                      className="w-full p-3.5 text-sm leading-relaxed rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 resize-y"
                    />
                  </div>
                </div>

                {/* Editor Footer */}
                <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 shrink-0">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Templates are immediately selectable from the Compose modal dropdown.
                  </span>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {selectedTemplateId === 'new' ? 'Create Template' : 'Save Template'}
                  </button>
                </div>
              </form>
            )}
          </main>
        </>
      ) : (
        <div
          ref={splitContainerRef}
          className={`flex-1 flex min-w-0 min-h-0 overflow-hidden ${
            mailSettings.readingPanePosition === 'bottom' ? 'flex-col' : 'flex-row'
          }`}
        >
          {/* Column 2: Thread List */}
          <section
            className={`${
              mailSettings.readingPanePosition === 'bottom'
                ? 'flex w-full h-[var(--list-pane-h,42%)] min-h-[160px] max-h-[75%] shrink-0 border-b border-slate-200 dark:border-slate-800'
                : mailSettings.readingPanePosition === 'off'
                  ? `${selectedThread ? 'hidden' : 'flex'} flex-1 w-full min-w-0`
                  : `${
                      selectedThread ? 'hidden md:flex' : 'flex'
                    } w-full md:w-[var(--list-pane-w,380px)] shrink-0 border-r border-slate-200 dark:border-slate-800`
            } flex-col bg-white dark:bg-slate-950`}
          >
            {/* Mobile Folder Switcher */}
            <div className="flex lg:hidden items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
              <select
                aria-label="Select mailbox folder"
                value={
                  activeSmartFolderId
                    ? `smart:${activeSmartFolderId}`
                    : activeLabel
                      ? `label:${activeLabel}`
                      : activeFolder
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'module:templates') {
                    setActiveMailMode('templates');
                    if (!selectedTemplateId && templates[0]) {
                      selectTemplateForEdit(templates[0]);
                    }
                    return;
                  }
                  setActiveMailMode('threads');
                  if (val.startsWith('smart:')) {
                    onSelectLabel(null);
                    onSelectSmartFolder(val.slice(6));
                  } else if (val.startsWith('label:')) {
                    onSelectSmartFolder(null);
                    onSelectLabel(val.slice(6));
                  } else {
                    onSelectSmartFolder(null);
                    onSelectLabel(null);
                    onSelectFolder(val);
                  }
                }}
                className="flex-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {systemFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
                <option value="module:templates">Templates ({templates.length})</option>
                {smartFolders.map((sf) => (
                  <option key={sf.id} value={`smart:${sf.id}`}>
                    Smart: {sf.name} ({smartFolderCounts[sf.id] ?? 0})
                  </option>
                ))}
                {customFolders.map((f) => (
                  <option key={f} value={f}>
                    Folder: {f}
                  </option>
                ))}
                {labels.map((l) => (
                  <option key={l} value={`label:${l}`}>
                    Label: {l}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                Rules
              </button>
            </div>

        {/* Outlook Automatic Replies Active Banner */}
        {mailSettings.autoReply.enabled && (
          <div className="px-3.5 py-2 border-b border-amber-200 dark:border-amber-900/70 bg-amber-50/90 dark:bg-amber-950/40 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-amber-900 dark:text-amber-200">
              <CalendarClock className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
              <span className="truncate font-medium">
                Automatic replies (Out of Office) are turned on
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onUpdateMailSettings && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateMailSettings({
                      autoReply: { ...mailSettings.autoReply, enabled: false },
                    })
                  }
                  className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Turn off
                </button>
              )}
              <button
                type="button"
                onClick={onOpenMailSettings}
                className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap cursor-pointer"
              >
                Settings
              </button>
            </div>
          </div>
        )}

        {/* Outlook Focused / Other Inbox Tabs */}
        {showFocusedInboxTabs && (
          <div
            role="tablist"
            aria-label="Focused Inbox"
            className="flex items-center border-b border-slate-200 dark:border-slate-800 px-3 pt-1.5 bg-white dark:bg-slate-950"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inboxTab === 'focused'}
              onClick={() => setInboxTab('focused')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                inboxTab === 'focused'
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Focused{' '}
              <span className="font-mono tabular-nums text-[11px] opacity-80">
                ({focusedInboxCounts.focused})
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inboxTab === 'other'}
              onClick={() => setInboxTab('other')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                inboxTab === 'other'
                  ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Other{' '}
              <span className="font-mono tabular-nums text-[11px] opacity-80">
                ({focusedInboxCounts.other})
              </span>
            </button>
          </div>
        )}

        {/* Full-Text Fuzzy Search Bar & Filter Dropdown in Search Results Pane */}
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2 relative">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <button
                type="button"
                onClick={() => searchInputRef.current?.focus()}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Focus search input"
                title="Fuzzy search subjects, senders, and bodies"
              >
                <Search className="w-4 h-4" />
              </button>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Fuzzy search: subject, sender, body..."
                className="w-full pl-9 pr-8 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-blue-600 transition-colors"
              />
              {hasActiveSearch && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Search Filter Dropdown Trigger (Date Range & Sender) */}
            <button
              type="button"
              onClick={() => setShowSearchFilterMenu((prev) => !prev)}
              aria-expanded={showSearchFilterMenu}
              aria-label="Filter search results by date range or sender"
              title="Filter search results by date range or sender"
              className={`group/filterbtn inline-flex items-center px-2 py-1.5 rounded-md border text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                showSearchFilterMenu || activeSearchFilterCount > 0
                  ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/filterbtn:max-w-[90px] group-hover/filterbtn:opacity-100 group-hover/filterbtn:translate-x-0 group-hover/filterbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                Filter
              </span>
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              {activeSearchFilterCount > 0 && (
                <span className="ml-1 font-mono tabular-nums text-[11px]">
                  ({activeSearchFilterCount})
                </span>
              )}
              <ChevronDown className="ml-1 w-3 h-3 shrink-0" />
            </button>
          </div>

          {/* Search Results Dropdown Menu: Date Range & Sender Filters */}
          {showSearchFilterMenu && (
            <div
              role="region"
              aria-label="Search filter options"
              className="p-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg space-y-3 text-xs z-30"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Search Result Filters
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchDatePreset('any');
                    setSearchDateStart('');
                    setSearchDateEnd('');
                    setSearchSenderFilter('all');
                  }}
                  className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Reset
                </button>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="search-sender-select"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Sender
                </label>
                <select
                  id="search-sender-select"
                  value={searchSenderFilter}
                  onChange={(e) => setSearchSenderFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                >
                  <option value="all">All senders</option>
                  {availableSenders.map((sender) => (
                    <option key={sender.email} value={sender.email}>
                      {sender.name} ({sender.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="search-date-select"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Date Range
                </label>
                <select
                  id="search-date-select"
                  value={searchDatePreset}
                  onChange={(e) => setSearchDatePreset(e.target.value as SearchDatePreset)}
                  className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                >
                  <option value="any">Any time</option>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                  <option value="custom">Custom date range</option>
                </select>
              </div>

              {searchDatePreset === 'custom' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="search-date-start"
                      className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5"
                    >
                      From
                    </label>
                    <input
                      id="search-date-start"
                      type="date"
                      value={searchDateStart}
                      onChange={(e) => setSearchDateStart(e.target.value)}
                      className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="search-date-end"
                      className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5"
                    >
                      To
                    </label>
                    <input
                      id="search-date-end"
                      type="date"
                      value={searchDateEnd}
                      onChange={(e) => setSearchDateEnd(e.target.value)}
                      className="w-full px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {filteredThreads.length} {filteredThreads.length === 1 ? 'result' : 'results'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSearchFilterMenu(false)}
                  className="px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2 truncate tabular-nums">
              {hasAnySearchCriteria ? (
                <span className="truncate">
                  {filteredThreads.length} {filteredThreads.length === 1 ? 'match' : 'matches'} ·{' '}
                  <button
                    type="button"
                    onClick={() =>
                      setSearchScope((prev) => (prev === 'all' ? 'folder' : 'all'))
                    }
                    className="text-blue-700 dark:text-blue-400 font-medium hover:underline cursor-pointer"
                  >
                    {searchScope === 'all'
                      ? 'All Mail'
                      : `In ${activeSmartFolder ? activeSmartFolder.name : activeLabel ?? activeFolder}`}
                  </button>
                  {hasSenderFilter && (
                    <span>
                      {' '}
                      · From{' '}
                      {availableSenders.find((s) => s.email === searchSenderFilter)?.name ??
                        searchSenderFilter}
                    </span>
                  )}
                  {hasDateFilter && (
                    <span>
                      {' '}
                      ·{' '}
                      {searchDatePreset === 'custom'
                        ? `${searchDateStart || '…'} to ${searchDateEnd || '…'}`
                        : `Last ${searchDatePreset}`}
                    </span>
                  )}
                </span>
              ) : (
                <span>
                  Fuzzy Index: {searchIndex.totalMessagesIndexed} msgs ·{' '}
                  {searchIndex.totalTokens.toLocaleString()} terms
                </span>
              )}
            </div>
            {activeSearchFilterCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSearchDatePreset('any');
                  setSearchDateStart('');
                  setSearchDateEnd('');
                  setSearchSenderFilter('all');
                }}
                className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onRebuildSearchIndex}
                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                title={`Last indexed at ${searchIndex.lastIndexedAt}`}
              >
                <RefreshCw className="w-3 h-3" />
                Reindex
              </button>
            )}
          </div>

          {activeSmartFolder && (
            <div className="flex flex-wrap items-start justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-400">
                  <span className="truncate">Smart Folder · {activeSmartFolder.name}</span>
                  {activeSmartFolder.autoClassify?.enabled && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-100/80 dark:bg-blue-950 text-[10px] font-semibold text-blue-800 dark:text-blue-300 shrink-0">
                      <Zap className="w-2.5 h-2.5" />
                      Auto-Classify
                    </span>
                  )}
                </div>
                <div className="font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {describeSmartFolder(activeSmartFolder)}
                </div>
                <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {describeAutoClassifyActions(activeSmartFolder)}
                  {activeSmartFolder.autoClassify?.lastRunAt
                    ? ` · Last run ${activeSmartFolder.autoClassify.lastRunAt}`
                    : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeSmartFolder.autoClassify?.enabled && (
                  <button
                    type="button"
                    onClick={() => onRunSmartFolderClassification(activeSmartFolder.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-950 font-medium whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-2.5 h-2.5" />
                    Run Rule
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openSmartFolderEditor(activeSmartFolder)}
                  className="text-blue-700 dark:text-blue-400 hover:underline font-medium whitespace-nowrap cursor-pointer"
                >
                  Edit Rules
                </button>
              </div>
            </div>
          )}

          {activeFolder === 'archive' && !activeLabel && !activeSmartFolder && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
              <div className="min-w-0">
                <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  Auto-Archive · {autoArchiveRules.filter((r) => r.enabled).length} active{' '}
                  {autoArchiveRules.filter((r) => r.enabled).length === 1 ? 'rule' : 'rules'}
                </div>
                <div className="font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {syncState.enabled ? `Sync ${syncState.intervalSeconds}s` : 'Sync paused'} · Last:{' '}
                  {syncState.lastSyncAt}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onTriggerSyncNow}
                  className="text-blue-700 dark:text-blue-400 hover:underline font-medium whitespace-nowrap cursor-pointer"
                >
                  Sync Now
                </button>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={onOpenAutoArchiveSettings}
                  className="text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white font-medium whitespace-nowrap cursor-pointer"
                >
                  Configure
                </button>
              </div>
            </div>
          )}

          {checkedIds.length > 0 ? (
            <div
              ref={bulkMenuRef}
              className="relative flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/40 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someVisibleSelected;
                  }}
                  onChange={handleToggleSelectAllVisible}
                  aria-label="Select all visible conversations"
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer shrink-0"
                />
                <span className="font-semibold text-blue-950 dark:text-blue-100 font-mono tabular-nums whitespace-nowrap">
                  {checkedIds.length} selected
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowBulkMenu((prev) => !prev);
                    setShowBulkMoveFolders(false);
                  }}
                  aria-expanded={showBulkMenu}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Bulk Actions</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={closeBulkMenuAndClear}
                  className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-white/80 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Clear selection"
                  title="Clear selection"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {showBulkMenu && (
                <div
                  role="menu"
                  aria-label="Bulk actions for selected conversations"
                  className="absolute right-0 top-full mt-1.5 w-60 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-30 text-xs"
                >
                  <div className="px-3 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    Read Status
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleBulkAction('read')}
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <MailOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Mark as Read</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleBulkAction('unread')}
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Mark as Unread</span>
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <div className="px-3 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    Organize
                  </div>
                  {!allSelectedPinned && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleBulkAction('pin')}
                      className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>Pin to Top</span>
                    </button>
                  )}
                  {anySelectedPinned && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleBulkAction('unpin')}
                      className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <PinOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Unpin Selected</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleBulkAction(allSelectedStarred ? 'unstar' : 'star')}
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{allSelectedStarred ? 'Remove Star' : 'Add Star'}</span>
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

                  <button
                    type="button"
                    onClick={() => setShowBulkMoveFolders((prev) => !prev)}
                    aria-expanded={showBulkMoveFolders}
                    className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-left font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <FolderInput className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>Move to Folder</span>
                    </span>
                    {showBulkMoveFolders ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>

                  {showBulkMoveFolders && (
                    <div className="max-h-44 overflow-y-auto bg-slate-50/70 dark:bg-slate-950/60 border-y border-slate-100 dark:border-slate-800 py-1">
                      {(
                        [
                          { id: 'inbox', label: 'Inbox', icon: Inbox },
                          { id: 'archive', label: 'Archive', icon: Archive },
                          { id: 'spam', label: 'Spam', icon: ShieldAlert },
                        ] as Array<{ id: FolderId; label: string; icon: typeof Inbox }>
                      ).map((sys) => {
                        const SysIcon = sys.icon;
                        return (
                          <button
                            key={sys.id}
                            type="button"
                            role="menuitem"
                            onClick={() => handleBulkMoveToFolder(sys.id)}
                            className="w-full flex items-center gap-2.5 pl-7 pr-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <SysIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate">{sys.label}</span>
                          </button>
                        );
                      })}
                      {customFolders.length > 0 && (
                        <div className="my-1 border-t border-slate-200/70 dark:border-slate-800" />
                      )}
                      {customFolders.map((folder) => (
                        <button
                          key={folder}
                          type="button"
                          role="menuitem"
                          onClick={() => handleBulkMoveToFolder(folder)}
                          className="w-full flex items-center gap-2.5 pl-7 pr-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{folder}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleBulkAction('trash')}
                    className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{activeFolder === 'trash' ? 'Delete Permanently' : 'Move to Trash'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                {filteredThreads.length > 0 && (
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={handleToggleSelectAllVisible}
                    aria-label="Select all conversations for bulk actions"
                    title="Select all visible conversations"
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer shrink-0 ml-1"
                  />
                )}
                <div className="flex-1 flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md min-w-0">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'unread', label: 'Unread' },
                      { id: 'starred', label: 'Starred' },
                      { id: 'attachments', label: 'Files' },
                    ] as Array<{ id: MailFilter; label: string }>
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterMode(tab.id)}
                      className={`flex-1 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                        filterMode === tab.id
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSmartSortEnabled((prev) => !prev)}
                  aria-pressed={smartSortEnabled}
                  title="Group messages by high-importance flags and active Admin security policy keywords"
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    smartSortEnabled
                      ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
                  <span>Smart Sort</span>
                </button>
              </div>

              {smartSortEnabled && !hasActiveSearch && (
                <div className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 text-[11px] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-300 truncate tabular-nums">
                      Priority grouped · High-Importance &amp; {enabledSecurityPoliciesCount} active{' '}
                      {enabledSecurityPoliciesCount === 1 ? 'policy' : 'policies'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSmartSortKeywords((prev) => !prev)}
                      className="text-blue-700 dark:text-blue-400 font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {showSmartSortKeywords ? 'Hide keywords' : 'Policy keywords'}
                    </button>
                  </div>
                  {showSmartSortKeywords && (
                    <div className="pt-1 border-t border-slate-200/80 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400 leading-relaxed">
                      {activePolicyKeywords.length > 0
                        ? activePolicyKeywords.join(' · ')
                        : 'No active security policies enabled in Admin Console.'}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Thread Rows */}
        <div
          onScroll={dismissQuickViewNow}
          className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80"
        >
          {filteredThreads.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No conversations match this view
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Clear active filters or start a new email thread.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterMode('all');
                }}
                className="px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (() => {
            const renderThreadRow = (
              thread: EmailThread,
              priorityAssessment?: ThreadPriorityAssessment
            ) => {
              const latest = thread.messages[thread.messages.length - 1];
              const isSelected = thread.id === selectedThreadId;
              const hasAttachments = thread.messages.some((m) => m.attachments.length > 0);
              const isChecked = checkedIds.includes(thread.id);
              const match = hasActiveSearch ? searchMatches[thread.id] : undefined;
              const previewText = match?.bodyExcerpt ?? thread.snippet;

              const latestReceipt =
                latest.from.email.toLowerCase() === activeMailboxUser.email.toLowerCase()
                  ? readReceipts[latest.id] ?? latest.readReceipt
                  : undefined;
              const latestReadCount = latestReceipt
                ? latestReceipt.recipients.filter((r) => r.status === 'read').length
                : 0;
              const latestTotalRecipients = latestReceipt?.recipients.length ?? 0;
              const hasReceiptMeta = Boolean(latestReceipt?.requested && latestTotalRecipients > 0);
              const latestReceiptState = latestReceipt
                ? getAggregateReceiptState(latestReceipt)
                : null;
              const hasRecalledMessage = thread.messages.some((m) => Boolean(m.recallRecord));
              const showPriorityHint = Boolean(
                priorityAssessment &&
                  (priorityAssessment.isHighImportance ||
                    priorityAssessment.matchedKeywords.length > 0)
              );

              const latestSenderEmail = latest.from.email.toLowerCase();
              const latestSenderDomain = latestSenderEmail.split('@')[1] ?? '';
              const isBlockedSender = mailSettings.junk.blockedSenders.some((entry) => {
                const normalized = entry.trim().toLowerCase();
                return (
                  normalized === latestSenderEmail ||
                  (latestSenderDomain && normalized === latestSenderDomain)
                );
              });
              const rowPaddingClass =
                mailSettings.density === 'compact'
                  ? 'py-1.5'
                  : mailSettings.density === 'cozy'
                    ? 'py-2'
                    : 'py-3';
              const classificationIndicators = threadClassificationMap[thread.id] ?? [];
              const primaryIndicator = classificationIndicators[0];
              const latestDocClassification =
                [...thread.messages]
                  .reverse()
                  .find((m) => Boolean(m.documentClassification))?.documentClassification;

              return (
                <div
                  key={thread.id}
                  onClick={() => {
                    dismissQuickViewNow();
                    onSelectThread(thread.id);
                  }}
                  onMouseEnter={(e) => scheduleOpenQuickView(thread.id, e.currentTarget)}
                  onMouseLeave={scheduleCloseQuickView}
                  className={`group flex items-start gap-2.5 pl-3 pr-3.5 ${rowPaddingClass} cursor-pointer transition-colors border-l-[3px] ${
                    primaryIndicator
                      ? primaryIndicator.theme.leftBarClass
                      : 'border-l-transparent'
                  } ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900/60'
                  }`}
                >
                  <div
                    className="pt-1 flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleCheck(thread.id)}
                      aria-label={`Select ${thread.subject}`}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => onToggleStar(thread.id)}
                      aria-label={thread.isStarred ? 'Remove star' : 'Star conversation'}
                      className={`p-0.5 rounded transition-colors cursor-pointer ${
                        thread.isStarred
                          ? 'text-amber-500'
                          : 'text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400'
                      }`}
                    >
                      <Star
                        className="w-3.5 h-3.5"
                        fill={thread.isStarred ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFlag(thread.id)}
                      aria-label={thread.isFlagged ? 'Remove flag' : 'Flag conversation'}
                      title={
                        thread.isFlagged
                          ? 'Flagged (protected from auto-archive & elevated in Smart Sort)'
                          : 'Flag to protect from auto-archive & elevate in Smart Sort'
                      }
                      className={`p-0.5 rounded transition-colors cursor-pointer ${
                        thread.isFlagged
                          ? 'text-orange-600 dark:text-orange-400'
                          : 'text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400'
                      }`}
                    >
                      <Flag
                        className="w-3.5 h-3.5"
                        fill={thread.isFlagged ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>

                  {mailSettings.showSenderImages && (
                    <div className="pt-0.5 shrink-0">
                      <Avatar name={latest.from.name} src={latest.from.avatar} size="xs" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-sm truncate ${
                          thread.isUnread
                            ? 'font-semibold text-slate-950 dark:text-white'
                            : 'font-medium text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {thread.isPinned && (
                          <Pin
                            className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0"
                            aria-label="Pinned conversation"
                          />
                        )}
                        {thread.importance === 'high' && (
                          <AlertTriangle
                            className="w-3 h-3 text-red-600 dark:text-red-400 shrink-0"
                            aria-label="High importance"
                          />
                        )}
                        {isBlockedSender && (
                          <Ban
                            className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0"
                            aria-label="Blocked sender"
                          />
                        )}
                        <span className="truncate">
                          {hasActiveSearch
                            ? renderHighlightedText(latest.from.name, searchQuery, match?.matchedTerm)
                            : latest.from.name}
                        </span>
                        {thread.messages.length > 1 && (
                          <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                            ({thread.messages.length})
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {thread.updatedAt}
                      </span>
                    </div>

                    <div
                      className={`text-xs truncate mt-0.5 ${
                        thread.isUnread
                          ? 'font-semibold text-slate-900 dark:text-slate-100'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {hasActiveSearch
                        ? renderHighlightedText(thread.subject, searchQuery, match?.matchedTerm)
                        : thread.subject}
                    </div>

                    {mailSettings.showSnippets && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {hasActiveSearch
                          ? renderHighlightedText(previewText, searchQuery, match?.matchedTerm)
                          : previewText}
                      </p>
                    )}

                    {(classificationIndicators.length > 0 || latestDocClassification) && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {latestDocClassification && (
                          <span
                            title={`Mail Classification (DLP): ${latestDocClassification}`}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold leading-none ${getClassificationBadgeClasses(
                              latestDocClassification
                            )}`}
                          >
                            <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                            <span>{latestDocClassification}</span>
                          </span>
                        )}
                        {classificationIndicators.slice(0, 3).map((ind) => (
                          <button
                            key={ind.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (ind.smartFolderId) {
                                setActiveMailMode('threads');
                                onSelectLabel(null);
                                onSelectSmartFolder(ind.smartFolderId);
                              }
                            }}
                            title={ind.tooltip}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium leading-none transition-opacity hover:opacity-85 ${
                              ind.smartFolderId ? 'cursor-pointer' : 'cursor-default'
                            } ${ind.theme.chipClass}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${ind.theme.dotClass}`}
                            />
                            {ind.isAutoClassify && <Zap className="w-2.5 h-2.5 shrink-0" />}
                            <span className="max-w-[140px] truncate">{ind.label}</span>
                          </button>
                        ))}
                        {classificationIndicators.length > 3 && (
                          <span
                            title={classificationIndicators
                              .slice(3)
                              .map((i) => i.tooltip)
                              .join('\n')}
                            className="text-[10px] font-mono text-slate-500 dark:text-slate-400"
                          >
                            +{classificationIndicators.length - 3} more
                          </span>
                        )}
                      </div>
                    )}

                    {(match ||
                      showPriorityHint ||
                      hasReceiptMeta ||
                      hasRecalledMessage ||
                      thread.labels.length > 0 ||
                      hasAttachments ||
                      thread.scheduledFor ||
                      thread.isFlagged ||
                      thread.importance === 'high' ||
                      thread.isMuted ||
                      thread.archivedByRuleName) && (
                      <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {match && (
                          <span className="text-blue-700 dark:text-blue-400 font-medium">
                            {match.isFuzzy ? 'Fuzzy match' : 'Matched'}{' '}
                            {match.matchedFields.join(', ')}
                            {searchScope === 'all' ? ` · ${thread.folder}` : ''}
                          </span>
                        )}
                        {showPriorityHint && priorityAssessment && (
                          <span
                            className={`font-medium truncate ${
                              priorityAssessment.tier === 'critical'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-blue-700 dark:text-blue-400'
                            }`}
                          >
                            {match && <span aria-hidden="true">· </span>}
                            {priorityAssessment.isHighImportance
                              ? priorityAssessment.highImportanceReasons.slice(0, 2).join(' · ')
                              : `Policy: ${priorityAssessment.matchedKeywords.slice(0, 3).join(', ')}`}
                          </span>
                        )}
                        {hasReceiptMeta && latestReceiptState && (() => {
                          const rowArrival = recentlyAnimatedMessages[latest.id];
                          const rowAnimClass = rowArrival
                            ? rowArrival.state === 'read'
                              ? 'animate-receipt-arrive-read receipt-badge-sheen px-1.5 py-0.5 rounded bg-blue-50/90 dark:bg-blue-950/60 ring-1 ring-blue-200/80 dark:ring-blue-800/70'
                              : rowArrival.state === 'delivered'
                                ? 'animate-receipt-arrive-delivered receipt-badge-sheen px-1.5 py-0.5 rounded bg-emerald-50/90 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 ring-1 ring-emerald-200/80 dark:ring-emerald-800/70'
                                : 'animate-receipt-arrive-pending px-1.5 py-0.5 rounded bg-amber-50/80 dark:bg-amber-950/50'
                            : '';

                          return (
                            <span className="inline-flex items-center gap-1">
                              {(match || showPriorityHint) && <span aria-hidden="true">· </span>}
                              <span
                                key={`${latest.id}-${latestReceiptState}-${rowArrival?.seq ?? 0}`}
                                className={`inline-flex items-center gap-1 font-medium transition-colors duration-300 ${
                                  rowArrival
                                    ? rowAnimClass
                                    : latestReceiptState === 'read'
                                      ? 'text-blue-700 dark:text-blue-400'
                                      : latestReceiptState === 'pending'
                                        ? 'text-amber-700 dark:text-amber-400'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                } ${
                                  rowArrival?.state === 'read'
                                    ? 'text-blue-700 dark:text-blue-300'
                                    : rowArrival?.state === 'pending'
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : ''
                                }`}
                              >
                                {latestReceiptState === 'read' ? (
                                  <CheckCheck
                                    className={`w-3 h-3 shrink-0 ${
                                      rowArrival ? 'animate-receipt-icon-confirm' : ''
                                    }`}
                                  />
                                ) : latestReceiptState === 'pending' ? (
                                  <Clock className="w-3 h-3 shrink-0 animate-receipt-pending-pulse" />
                                ) : (
                                  <Check
                                    className={`w-3 h-3 shrink-0 ${
                                      rowArrival ? 'animate-receipt-icon-confirm' : ''
                                    }`}
                                  />
                                )}
                                <span className="tabular-nums">
                                  {latestReceiptState === 'read'
                                    ? latestTotalRecipients > 1 && latestReadCount < latestTotalRecipients
                                      ? `Read (RFC 3798) ${latestReadCount}/${latestTotalRecipients}`
                                      : 'Read (RFC 3798)'
                                    : latestReceiptState === 'pending'
                                      ? 'Pending'
                                      : 'Delivered (RFC 3798)'}
                                </span>
                              </span>
                            </span>
                          );
                        })()}
                        {!showPriorityHint && thread.importance === 'high' && (
                          <span className="text-red-700 dark:text-red-400 font-medium">
                            {(match || hasReceiptMeta) && <span aria-hidden="true">· </span>}
                            High Importance
                          </span>
                        )}
                        {!showPriorityHint && thread.isFlagged && (
                          <span className="text-orange-700 dark:text-orange-400 font-medium">
                            {(match || hasReceiptMeta || thread.importance === 'high') && (
                              <span aria-hidden="true">· </span>
                            )}
                            Flagged
                          </span>
                        )}
                        {thread.isMuted && (
                          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium">
                            {(match ||
                              showPriorityHint ||
                              hasReceiptMeta ||
                              thread.isFlagged ||
                              thread.importance === 'high') && <span aria-hidden="true">· </span>}
                            <VolumeX className="w-3 h-3 shrink-0" />
                            <span>Muted</span>
                          </span>
                        )}
                        {hasRecalledMessage && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            {(match ||
                              showPriorityHint ||
                              hasReceiptMeta ||
                              thread.isFlagged ||
                              thread.importance === 'high' ||
                              thread.isMuted) && <span aria-hidden="true">· </span>}
                            <FileCheck2 className="w-3 h-3 shrink-0" />
                            <span>Recalled · Logged</span>
                          </span>
                        )}
                        {thread.folder === 'archive' && thread.archivedByRuleName && (
                          <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                            {(match ||
                              showPriorityHint ||
                              hasReceiptMeta ||
                              hasRecalledMessage ||
                              thread.isFlagged ||
                              thread.importance === 'high' ||
                              thread.isMuted) && <span aria-hidden="true">· </span>}
                            Auto-archived · {thread.archivedByRuleName}
                          </span>
                        )}
                        {thread.scheduledFor && (
                          <span className="text-blue-700 dark:text-blue-400 font-medium">
                            {(match ||
                              showPriorityHint ||
                              hasReceiptMeta ||
                              hasRecalledMessage ||
                              thread.isFlagged ||
                              thread.importance === 'high' ||
                              thread.isMuted) && <span aria-hidden="true">· </span>}
                            Scheduled {thread.scheduledFor}
                          </span>
                        )}
                        {!match &&
                          !showPriorityHint &&
                          thread.labels.map((lbl, idx) => (
                            <span key={lbl} className="inline-flex items-center gap-1.5">
                              {(idx > 0 ||
                                hasReceiptMeta ||
                                hasRecalledMessage ||
                                thread.scheduledFor ||
                                thread.isFlagged ||
                                thread.importance === 'high' ||
                                thread.isMuted ||
                                (thread.folder === 'archive' && thread.archivedByRuleName)) && (
                                <span aria-hidden="true">·</span>
                              )}
                              <span>{lbl}</span>
                            </span>
                          ))}
                        {hasAttachments && (
                          <span className="inline-flex items-center gap-1">
                            {(match ||
                              showPriorityHint ||
                              hasReceiptMeta ||
                              hasRecalledMessage ||
                              (!showPriorityHint && thread.labels.length > 0) ||
                              thread.scheduledFor ||
                              thread.isFlagged ||
                              thread.importance === 'high' ||
                              thread.isMuted ||
                              (thread.folder === 'archive' && thread.archivedByRuleName)) && (
                              <span aria-hidden="true">·</span>
                            )}
                            <Paperclip className="w-3 h-3" />
                            <span>Attachment</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            };

            if (smartSortEnabled && !hasActiveSearch) {
              return smartSortGroups.map((group) => (
                <div key={group.tier} className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  <div className="sticky top-0 z-10 px-3.5 py-1.5 bg-slate-50/95 dark:bg-slate-900/95 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 backdrop-blur-xs">
                    <span
                      className={`text-[11px] font-semibold truncate ${
                        group.tier === 'critical'
                          ? 'text-red-700 dark:text-red-400'
                          : group.tier === 'policy'
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {group.label}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {group.items.length}
                    </span>
                  </div>
                  {group.items.map(({ thread, assessment }) => renderThreadRow(thread, assessment))}
                </div>
              ));
            }

            return filteredThreads.map((thread) => renderThreadRow(thread));
          })()}
        </div>
      </section>

      {/* Drag Resize Handle: Thread List <-> Reading Pane (Horizontal when Right, Vertical when Bottom) */}
      {mailSettings.readingPanePosition === 'right' && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize message list and reading pane width"
          aria-valuemin={260}
          aria-valuemax={640}
          aria-valuenow={paneSizes.listWidth}
          tabIndex={0}
          onPointerDown={(e) => startPaneResize('listWidth', e)}
          onDoubleClick={() =>
            setPaneSizes((prev) => ({ ...prev, listWidth: DEFAULT_LIST_PANE_WIDTH }))
          }
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              setPaneSizes((prev) => ({
                ...prev,
                listWidth: Math.max(260, prev.listWidth - 20),
              }));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              setPaneSizes((prev) => ({
                ...prev,
                listWidth: Math.min(640, prev.listWidth + 20),
              }));
            }
          }}
          title="Drag to resize message list & reading pane · Double-click to reset"
          className={`hidden md:flex w-1.5 -ml-[3px] z-20 shrink-0 cursor-col-resize items-center justify-center group transition-colors ${
            activeResizeHandle === 'listWidth'
              ? 'bg-blue-600/25 dark:bg-blue-500/30'
              : 'hover:bg-blue-600/15 dark:hover:bg-blue-500/20'
          }`}
        >
          <span
            aria-hidden="true"
            className={`w-0.5 h-12 rounded-full transition-colors ${
              activeResizeHandle === 'listWidth'
                ? 'bg-blue-600 dark:bg-blue-400'
                : 'bg-transparent group-hover:bg-blue-500/80 dark:group-hover:bg-blue-400/80'
            }`}
          />
        </div>
      )}

      {mailSettings.readingPanePosition === 'bottom' && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize message list and bottom reading pane height"
          aria-valuemin={22}
          aria-valuemax={72}
          aria-valuenow={paneSizes.listHeightPct}
          tabIndex={0}
          onPointerDown={(e) => startPaneResize('listHeight', e)}
          onDoubleClick={() =>
            setPaneSizes((prev) => ({
              ...prev,
              listHeightPct: DEFAULT_LIST_PANE_HEIGHT_PCT,
            }))
          }
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setPaneSizes((prev) => ({
                ...prev,
                listHeightPct: Math.max(22, prev.listHeightPct - 4),
              }));
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              setPaneSizes((prev) => ({
                ...prev,
                listHeightPct: Math.min(72, prev.listHeightPct + 4),
              }));
            }
          }}
          title="Drag vertically to resize message list & reading pane · Double-click to reset"
          className={`flex h-1.5 -mt-[3px] w-full z-20 shrink-0 cursor-row-resize items-center justify-center group transition-colors ${
            activeResizeHandle === 'listHeight'
              ? 'bg-blue-600/25 dark:bg-blue-500/30'
              : 'hover:bg-blue-600/15 dark:hover:bg-blue-500/20'
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-0.5 w-14 rounded-full transition-colors ${
              activeResizeHandle === 'listHeight'
                ? 'bg-blue-600 dark:bg-blue-400'
                : 'bg-transparent group-hover:bg-blue-500/80 dark:group-hover:bg-blue-400/80'
            }`}
          />
        </div>
      )}

      {/* Column 3: Conversation Reading Pane */}
      <main
        className={`${
          mailSettings.readingPanePosition === 'bottom'
            ? 'flex flex-1 min-w-0 min-h-0'
            : mailSettings.readingPanePosition === 'off'
              ? `${selectedThread ? 'flex' : 'hidden'} flex-1 min-w-0 min-h-0`
              : `${selectedThread ? 'flex' : 'hidden md:flex'} flex-1 min-w-0 min-h-0`
        } flex-col bg-white dark:bg-slate-950`}
      >
        {!selectedThread ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Select a conversation to read
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
              Inspect full MIME authentication headers, reply inline, or convert messages into tracked tasks.
            </p>
          </div>
        ) : (
          <>
            {/* Reading Pane Toolbar */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectThread(null)}
                  className={`${
                    mailSettings.readingPanePosition === 'off' ? 'inline-flex' : 'md:hidden'
                  } items-center gap-1 p-1.5 rounded text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer`}
                  aria-label="Back to thread list"
                  title="Back to thread list"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveThreads([selectedThread.id], 'archive')}
                  title="Archive conversation"
                  className="group/archbtn inline-flex items-center px-2 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800 transition-all duration-200 whitespace-nowrap cursor-pointer"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/archbtn:max-w-[110px] group-hover/archbtn:opacity-100 group-hover/archbtn:translate-x-0 group-hover/archbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    Archive
                  </span>
                  <Archive className="w-3.5 h-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveThreads([selectedThread.id], 'spam')}
                  title="Report conversation as Spam"
                  className="group/spambtn inline-flex items-center px-2 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800 transition-all duration-200 whitespace-nowrap cursor-pointer"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/spambtn:max-w-[90px] group-hover/spambtn:opacity-100 group-hover/spambtn:translate-x-0 group-hover/spambtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    Spam
                  </span>
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteThreads([selectedThread.id])}
                  title="Delete conversation"
                  className="group/delbtn inline-flex items-center px-2 py-1.5 rounded text-xs font-medium text-slate-700 hover:text-red-700 hover:bg-red-50 dark:text-slate-200 dark:hover:text-red-400 dark:hover:bg-red-950/30 transition-all duration-200 whitespace-nowrap cursor-pointer"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/delbtn:max-w-[90px] group-hover/delbtn:opacity-100 group-hover/delbtn:translate-x-0 group-hover/delbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    Delete
                  </span>
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMuteThread(selectedThread.id)}
                  className={`group/mutebtn inline-flex items-center px-2 py-1.5 rounded text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedThread.isMuted
                      ? 'bg-slate-200/90 text-slate-900 hover:bg-slate-300/80 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                      : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                  title={
                    selectedThread.isMuted
                      ? 'Unmute thread and restore to Inbox'
                      : 'Mute thread: move to Archive and bypass future inbox notifications'
                  }
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/mutebtn:max-w-[120px] group-hover/mutebtn:opacity-100 group-hover/mutebtn:translate-x-0 group-hover/mutebtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    {selectedThread.isMuted ? 'Unmute' : 'Mute Thread'}
                  </span>
                  {selectedThread.isMuted ? (
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleRead(selectedThread.id)}
                  title={selectedThread.isUnread ? 'Mark Read' : 'Mark Unread'}
                  className="group/readbtn inline-flex items-center px-2 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800 transition-all duration-200 whitespace-nowrap cursor-pointer"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/readbtn:max-w-[120px] group-hover/readbtn:opacity-100 group-hover/readbtn:translate-x-0 group-hover/readbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    {selectedThread.isUnread ? 'Mark Read' : 'Mark Unread'}
                  </span>
                  <MailOpen className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    printEmailThread(selectedThread, {
                      name: activeMailboxUser.name,
                      email: activeMailboxUser.email,
                      department: activeMailboxUser.department,
                      includeBookmark: mailSettings.includeBookmarkInPrintExport,
                    });
                    onNotify(
                      `Opened print view for "${selectedThread.subject}"${
                        mailSettings.includeBookmarkInPrintExport
                          ? ' (with user bookmark)'
                          : ' (bookmark removed)'
                      }.`
                    );
                  }}
                  className="group/printbtn inline-flex items-center px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                  title="Print this email conversation"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/printbtn:max-w-[80px] group-hover/printbtn:opacity-100 group-hover/printbtn:translate-x-0 group-hover/printbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    Print
                  </span>
                  <Printer className="w-3.5 h-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const pdfFilename = exportEmailThreadToPdf(selectedThread, {
                      name: activeMailboxUser.name,
                      email: activeMailboxUser.email,
                      department: activeMailboxUser.department,
                      includeBookmark: mailSettings.includeBookmarkInPrintExport,
                    });
                    onNotify(
                      `Exported conversation as ${pdfFilename}${
                        mailSettings.includeBookmarkInPrintExport
                          ? ' (with user bookmark)'
                          : ' (bookmark removed)'
                      }.`
                    );
                  }}
                  className="group/pdfbtn inline-flex items-center px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                  title="Export this email conversation as a PDF document"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/pdfbtn:max-w-[110px] group-hover/pdfbtn:opacity-100 group-hover/pdfbtn:translate-x-0 group-hover/pdfbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    Export PDF
                  </span>
                  <FileDown className="w-3.5 h-3.5 shrink-0" />
                </button>
                {selectedThread.messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleSummarizeThread(Boolean(summaryResult))}
                    disabled={summaryLoading}
                    className="group/aibtn inline-flex items-center px-2 py-1.5 rounded bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-xs font-semibold text-white transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                    title={`Summarize thread with ${activeSummarizeEngine?.name ?? 'AI Engine'}`}
                  >
                    <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/aibtn:max-w-[130px] group-hover/aibtn:opacity-100 group-hover/aibtn:translate-x-0 group-hover/aibtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                      AI Summarize
                    </span>
                    {summaryLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    )}
                  </button>
                )}
                {selectedThread.folder !== 'drafts' && selectedThread.folder !== 'scheduled' && (
                  <button
                    type="button"
                    onClick={() => void handleAnalyzeQuickCategory(Boolean(quickCatResult))}
                    disabled={quickCatLoading}
                    className="group/catbtn inline-flex items-center px-2 py-1.5 rounded border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/70 dark:hover:bg-blue-950/70 disabled:opacity-60 text-xs font-medium text-blue-800 dark:text-blue-200 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                    title={`Analyze subject and sender with ${activeQuickCatEngine?.name ?? 'AI Engine'} to suggest top-level folders`}
                  >
                    <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/catbtn:max-w-[140px] group-hover/catbtn:opacity-100 group-hover/catbtn:translate-x-0 group-hover/catbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                      Quick Category
                    </span>
                    {quickCatLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <FolderTree className="w-3.5 h-3.5 shrink-0" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAiEnginesModal(true)}
                  className="group/aiengbtn inline-flex items-center px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                  title="Configure AI Engine API (Gemini, Claude, ChatGPT, Llama LLM, or Custom OpenAI API)"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/aiengbtn:max-w-[170px] group-hover/aiengbtn:opacity-100 group-hover/aiengbtn:translate-x-0 group-hover/aiengbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    AI Engine ·{' '}
                    {activeSummarizeEngine
                      ? getProviderMetadata(activeSummarizeEngine.provider).shortLabel
                      : 'Gemini'}
                  </span>
                  <Cpu className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onCreateTaskFromThread(selectedThread)}
                  title="Add conversation to Tasks"
                  className="group/taskbtn inline-flex items-center px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/taskbtn:max-w-[120px] group-hover/taskbtn:opacity-100 group-hover/taskbtn:translate-x-0 group-hover/taskbtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
                    Add to Tasks
                  </span>
                  <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>

            {/* Thread Content */}
            <div
              ref={threadScrollRef}
              className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-6"
            >
              {/* Subject Header */}
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-start justify-between gap-4">
                  <h1 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white leading-snug text-balance">
                    {selectedThread.subject}
                  </h1>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTogglePin(selectedThread.id)}
                      className={`p-1 rounded cursor-pointer ${
                        selectedThread.isPinned
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                      aria-label={selectedThread.isPinned ? 'Unpin conversation' : 'Pin conversation'}
                      title={
                        selectedThread.isPinned
                          ? 'Pinned to top of folder'
                          : 'Pin conversation to top'
                      }
                    >
                      <Pin
                        className="w-4 h-4"
                        fill={selectedThread.isPinned ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleStar(selectedThread.id)}
                      className={`p-1 rounded cursor-pointer ${
                        selectedThread.isStarred
                          ? 'text-amber-500'
                          : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                      aria-label="Toggle star"
                      title={
                        selectedThread.isStarred ? 'Starred' : 'Star conversation'
                      }
                    >
                      <Star
                        className="w-4 h-4"
                        fill={selectedThread.isStarred ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleHighImportance(selectedThread.id)}
                      className={`p-1 rounded cursor-pointer ${
                        selectedThread.importance === 'high'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                      aria-label={
                        selectedThread.importance === 'high'
                          ? 'Clear high importance'
                          : 'Mark high importance'
                      }
                      title={
                        selectedThread.importance === 'high'
                          ? 'High Importance (elevated to top in Smart Sort)'
                          : 'Mark as High Importance for Smart Sort priority'
                      }
                    >
                      <AlertTriangle className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFlag(selectedThread.id)}
                      className={`p-1 rounded cursor-pointer ${
                        selectedThread.isFlagged
                          ? 'text-orange-600 dark:text-orange-400'
                          : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                      aria-label="Toggle flag"
                      title={
                        selectedThread.isFlagged
                          ? 'Flagged (exempt from auto-archive & elevated in Smart Sort)'
                          : 'Flag conversation to exempt from auto-archive & elevate in Smart Sort'
                      }
                    >
                      <Flag
                        className="w-4 h-4"
                        fill={selectedThread.isFlagged ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="capitalize">{selectedThread.folder}</span>
                  {selectedThread.importance === 'high' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-red-700 dark:text-red-400">
                        High Importance
                      </span>
                    </>
                  )}
                  {selectedThread.isPinned && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        Pinned
                      </span>
                    </>
                  )}
                  {selectedThread.isFlagged && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-orange-700 dark:text-orange-400">
                        Flagged
                      </span>
                    </>
                  )}
                  {selectedThread.isMuted && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                        <VolumeX className="w-3 h-3 shrink-0" />
                        Muted{selectedThread.mutedAt ? ` (${selectedThread.mutedAt})` : ''}
                      </span>
                    </>
                  )}
                  {selectedThread.messages.some((m) => Boolean(m.recallRecord)) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <FileCheck2 className="w-3 h-3 shrink-0" />
                        Recalled · Finalized in System Logs
                      </span>
                    </>
                  )}
                  {selectedThread.folder === 'archive' && selectedThread.archivedByRuleName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Auto-archived by {selectedThread.archivedByRuleName}
                        {selectedThread.archivedAt ? ` (${selectedThread.archivedAt})` : ''}
                      </span>
                    </>
                  )}
                  {selectedThread.labels.map((label) => (
                    <span key={label} className="inline-flex items-center gap-2">
                      <span aria-hidden="true">·</span>
                      <span>{label}</span>
                    </span>
                  ))}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {selectedThread.messages.length}{' '}
                    {selectedThread.messages.length === 1 ? 'message' : 'messages'}
                  </span>
                  {selectedThread.scheduledFor && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        Scheduled for {selectedThread.scheduledFor}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* AI Thread Summary Snippet Card (Displayed at Top of Thread) */}
              {(summaryLoading || summaryResult || summaryError) &&
                summaryDismissedForId !== selectedThread.id && (
                  <div
                    role="region"
                    aria-label="AI Thread Summary"
                    className="rounded-lg border border-blue-200/90 dark:border-blue-800/80 bg-blue-50/60 dark:bg-blue-950/35 px-4 py-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-200">
                          <Sparkles className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                          AI Thread Summary
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAiEnginesModal(true)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800 bg-white/80 dark:bg-slate-900/80 hover:border-blue-500 text-[10.5px] font-mono font-medium text-blue-800 dark:text-blue-300 cursor-pointer"
                          title="Click to switch or add AI Engine API (Gemini, Claude, ChatGPT, Llama)"
                        >
                          <Cpu className="w-3 h-3 shrink-0" />
                          <span>
                            {summaryResult?.engineName ??
                              activeSummarizeEngine?.name ??
                              'Google Gemini'}
                          </span>
                        </button>
                        {summaryResult?.keyTakeaway && !summaryLoading && (
                          <>
                            <span
                              aria-hidden="true"
                              className="text-blue-300 dark:text-blue-700"
                            >
                              ·
                            </span>
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                              {summaryResult.keyTakeaway}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {summaryResult && !summaryLoading && (
                          <>
                            <span className="hidden sm:inline text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {summaryResult.messageCount}{' '}
                              {summaryResult.messageCount === 1 ? 'msg' : 'msgs'} ·{' '}
                              {summaryResult.paragraphCount}{' '}
                              {summaryResult.paragraphCount === 1 ? 'paragraph' : 'paragraphs'}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopySummary()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-slate-600 hover:text-slate-950 hover:bg-white/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                              title="Copy 2-sentence summary"
                            >
                              {summaryCopied ? (
                                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              {summaryCopied ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSummarizeThread(true)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-slate-600 hover:text-slate-950 hover:bg-white/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                              title="Regenerate 2-sentence summary"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Refresh
                            </button>
                          </>
                        )}
                        {!summaryLoading && (
                          <button
                            type="button"
                            onClick={() => setSummaryDismissedForId(selectedThread.id)}
                            className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            aria-label="Dismiss AI Thread Summary"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {summaryLoading && (
                      <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 py-0.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700 dark:text-blue-400 shrink-0" />
                        <span>
                          Analyzing {selectedThread.messages.length}{' '}
                          {selectedThread.messages.length === 1 ? 'message' : 'messages'} and body
                          paragraphs with{' '}
                          {activeSummarizeEngine?.name ?? 'AI Engine'} to generate a 2-sentence
                          summary...
                        </span>
                      </div>
                    )}

                    {summaryError && !summaryLoading && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-300">
                        <span className="flex items-center gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{summaryError}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleSummarizeThread(true)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-700 hover:bg-red-800 text-white text-[11px] font-medium cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Retry
                        </button>
                      </div>
                    )}

                    {summaryResult && !summaryLoading && (
                      <p className="text-[13px] leading-relaxed text-slate-800 dark:text-slate-100">
                        {summaryResult.summary}
                      </p>
                    )}
                  </div>
                )}

              {/* Muted Thread Notification-Bypass Banner */}
              {selectedThread.isMuted && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <VolumeX className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Thread muted in Archive
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Future replies stay archived and bypass inbox notifications and unread counters.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSimulateIncomingReply(selectedThread.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      title="Append a new incoming reply to verify it stays in Archive with no inbox notification"
                    >
                      Simulate Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMuteThread(selectedThread.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-950 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Unmute Thread
                    </button>
                  </div>
                </div>
              )}

              {/* AI Quick Category Panel for Incoming Threads */}
              {(isSelectedThreadIncoming || quickCatLoading || quickCatResult || quickCatError) &&
                quickCatDismissedForId !== selectedThread.id && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-4 py-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FolderTree className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Quick Category
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {quickCatLoading
                            ? 'Analyzing subject & sender...'
                            : quickCatResult
                              ? quickCatResult.rationale
                              : 'AI top-level folder suggestions from subject & sender'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!quickCatResult && !quickCatLoading && (
                          <button
                            type="button"
                            onClick={() => void handleAnalyzeQuickCategory(false)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            Suggest Folders
                          </button>
                        )}
                        {quickCatResult && !quickCatLoading && (
                          <button
                            type="button"
                            onClick={() => void handleAnalyzeQuickCategory(true)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                            title="Re-run folder analysis"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Refresh
                          </button>
                        )}
                        {(quickCatResult || quickCatError) && (
                          <button
                            type="button"
                            onClick={() => setQuickCatDismissedForId(selectedThread.id)}
                            className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            aria-label="Dismiss Quick Category suggestions"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {quickCatLoading && (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 py-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700 dark:text-blue-400 shrink-0" />
                        <span>
                          Inspecting subject line and sender domain to recommend top-level folders...
                        </span>
                      </div>
                    )}

                    {quickCatError && !quickCatLoading && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 px-3 py-2 text-xs text-red-800 dark:text-red-300">
                        <span className="flex items-center gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{quickCatError}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleAnalyzeQuickCategory(true)}
                          className="font-semibold underline hover:no-underline whitespace-nowrap cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    )}

                    {quickCatResult && !quickCatLoading && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
                        {quickCatResult.suggestions.map((item, idx) => {
                          const alreadyInFolder =
                            selectedThread.folder.toLowerCase() === item.folder.toLowerCase();
                          const existsInCustom = customFolders.some(
                            (f) => f.toLowerCase() === item.folder.toLowerCase()
                          );
                          return (
                            <button
                              key={item.folder}
                              type="button"
                              disabled={alreadyInFolder}
                              onClick={() =>
                                onQuickCategorizeThread(selectedThread.id, item.folder)
                              }
                              className={`text-left p-2.5 rounded-md border transition-colors ${
                                alreadyInFolder
                                  ? 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/40 opacity-70 cursor-default'
                                  : idx === 0
                                    ? 'border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 hover:bg-blue-50/70 dark:hover:bg-blue-950/40 cursor-pointer'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-950 dark:text-white truncate">
                                  {existsInCustom ? (
                                    <Folder className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                                  ) : (
                                    <FolderPlus className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                                  )}
                                  <span className="truncate">{item.folder}</span>
                                </span>
                                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                                  {alreadyInFolder
                                    ? 'Current'
                                    : existsInCustom
                                      ? 'Move'
                                      : 'Create & Move'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-snug">
                                {item.reason}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

              {/* Messages in Thread */}
              <div className="space-y-6">
                {(mailSettings.newestMessagesFirst
                  ? [...selectedThread.messages].reverse()
                  : selectedThread.messages
                ).map((msg) => {
                  const authOpen = expandedAuthId === msg.id;
                  const receiptOpen = expandedReceiptId === msg.id;
                  const authVerified =
                    msg.auth.spf === 'pass' &&
                    msg.auth.dkim === 'pass' &&
                    msg.auth.dmarc === 'pass';
                  const isSentByMe =
                    msg.from.email.toLowerCase() === activeMailboxUser.email.toLowerCase();
                  const recallRecord = msg.recallRecord;
                  const isRecalled = Boolean(recallRecord);
                  const receipt =
                    isSentByMe && !isRecalled
                      ? readReceipts[msg.id] ?? msg.readReceipt
                      : undefined;
                  const totalTracked = receipt?.recipients.length ?? 0;
                  const readRecipients = receipt
                    ? receipt.recipients.filter((r) => r.status === 'read')
                    : [];
                  const receiptDisplayState = receipt
                    ? getAggregateReceiptState(receipt)
                    : msg.readReceiptRequested && !isRecalled
                      ? 'pending'
                      : null;

                  return (
                    <article
                      key={msg.id}
                      className="pb-6 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <Avatar name={msg.from.name} src={msg.from.avatar} size="md" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {msg.from.name}
                              </span>
                              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                                {msg.from.email}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              To: {msg.to.map((r) => r.name).join(', ')}
                              {msg.cc && msg.cc.length > 0 && ` · CC: ${msg.cc.map((c) => c.email).join(', ')}`}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          {msg.documentClassification && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap shrink-0 ${getClassificationBadgeClasses(
                                msg.documentClassification
                              )}`}
                              title={`Document Classification (Basic DLP): ${msg.documentClassification}`}
                            >
                              <ShieldCheck className="w-3 h-3 shrink-0" />
                              {msg.documentClassification}
                            </span>
                          )}

                          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {msg.displayTime}
                          </span>

                          {/* Finalized Recall Status Badge */}
                          {recallRecord && (
                            <span
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/40 text-xs font-medium text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0"
                              title={`Recalled and finalized in system audit log ${recallRecord.auditLogId} at ${recallRecord.recalledAt}`}
                            >
                              <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                              <span>Recalled · Logged</span>
                            </span>
                          )}

                          {/* Visual Read Receipt Status Icon (toggles Pending -> Delivered (RFC 3798) -> Read (RFC 3798)) */}
                          {isSentByMe &&
                            !isRecalled &&
                            (Boolean(receipt?.requested && totalTracked > 0) ||
                              Boolean(msg.readReceiptRequested)) &&
                            receiptDisplayState && (() => {
                              const msgArrival = recentlyAnimatedMessages[msg.id];
                              const containerArrivalClass = msgArrival
                                ? msgArrival.state === 'read'
                                  ? 'animate-receipt-arrive-read border-blue-300 dark:border-blue-700 bg-blue-50/75 dark:bg-blue-950/50'
                                  : msgArrival.state === 'delivered'
                                    ? 'animate-receipt-arrive-delivered border-emerald-300 dark:border-emerald-700 bg-emerald-50/75 dark:bg-emerald-950/50'
                                    : 'animate-receipt-arrive-pending border-amber-300 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-950/40'
                                : receiptDisplayState === 'read'
                                  ? 'border-blue-200/80 dark:border-blue-900/70 bg-white dark:bg-slate-900'
                                  : receiptDisplayState === 'delivered'
                                    ? 'border-emerald-200/80 dark:border-emerald-900/70 bg-white dark:bg-slate-900'
                                    : 'border-amber-200/80 dark:border-amber-900/70 bg-white dark:bg-slate-900';

                              return (
                                <div
                                  key={`receipt-pill-${msg.id}-${msgArrival?.seq ?? 0}`}
                                  className={`inline-flex items-center rounded border overflow-hidden shrink-0 transition-all duration-300 ${containerArrivalClass}`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => onCycleReadReceiptStatus(msg.id, msg.to)}
                                    className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium transition-colors duration-300 whitespace-nowrap cursor-pointer ${
                                      msgArrival &&
                                      (msgArrival.state === 'read' ||
                                        msgArrival.state === 'delivered')
                                        ? 'receipt-badge-sheen'
                                        : ''
                                    } ${
                                      receiptDisplayState === 'read'
                                        ? 'text-blue-700 dark:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/40'
                                        : receiptDisplayState === 'pending'
                                          ? 'text-amber-700 dark:text-amber-400 hover:bg-amber-50/70 dark:hover:bg-amber-950/40'
                                          : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40'
                                    }`}
                                    title="Read receipt status — click to toggle between Pending, Delivered (RFC 3798), and Read (RFC 3798)"
                                    aria-label={`Read receipt status: ${
                                      receiptDisplayState === 'pending'
                                        ? 'Pending'
                                        : receiptDisplayState === 'delivered'
                                          ? 'Delivered (RFC 3798)'
                                          : 'Read (RFC 3798)'
                                    }. Click to toggle status.`}
                                  >
                                    <span
                                      key={`icon-${receiptDisplayState}-${msgArrival?.seq ?? 0}`}
                                      className={`inline-flex items-center justify-center shrink-0 ${
                                        msgArrival && receiptDisplayState !== 'pending'
                                          ? 'animate-receipt-icon-confirm'
                                          : ''
                                      }`}
                                    >
                                      {receiptDisplayState === 'read' ? (
                                        <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                                      ) : receiptDisplayState === 'pending' ? (
                                        <Clock className="w-3.5 h-3.5 shrink-0 animate-receipt-pending-pulse" />
                                      ) : (
                                        <Check className="w-3.5 h-3.5 shrink-0" />
                                      )}
                                    </span>
                                    <span className="tabular-nums">
                                      {receiptDisplayState === 'pending'
                                        ? 'Pending'
                                        : receiptDisplayState === 'delivered'
                                          ? 'Delivered (RFC 3798)'
                                          : totalTracked > 1 && readRecipients.length < totalTracked
                                            ? `Read (RFC 3798) · ${readRecipients.length}/${totalTracked}`
                                            : 'Read (RFC 3798)'}
                                    </span>
                                  </button>
                                  {receipt && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedReceiptId(receiptOpen ? null : msg.id)
                                      }
                                      aria-expanded={receiptOpen}
                                      aria-label="Inspect RFC 3798 read receipt details"
                                      title="Inspect RFC 3798 MDN receipt tracking record"
                                      className="px-1.5 py-1 border-l border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                    >
                                      {receiptOpen ? (
                                        <ChevronUp className="w-3.5 h-3.5 transition-transform duration-200" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5 transition-transform duration-200" />
                                      )}
                                    </button>
                                  )}
                                </div>
                              );
                            })()}

                          {isSentByMe && !isRecalled && selectedThread.folder !== 'drafts' && (
                            <button
                              type="button"
                              onClick={() =>
                                setRecallPanelMessageId(
                                  recallPanelMessageId === msg.id ? null : msg.id
                                )
                              }
                              aria-expanded={recallPanelMessageId === msg.id}
                              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                recallPanelMessageId === msg.id
                                  ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800/80 dark:bg-red-950/50 dark:text-red-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 hover:text-red-700 hover:border-red-200 hover:bg-red-50/60 dark:text-slate-200 dark:hover:text-red-400 dark:hover:border-red-900/70 dark:hover:bg-red-950/30'
                              }`}
                              title="Attempt to retract this sent message from the recipient's inbox if unread"
                            >
                              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                              <span>Recall Message</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setExpandedAuthId(authOpen ? null : msg.id)}
                            className={`inline-flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                              authVerified
                                ? 'text-emerald-700 dark:text-emerald-400 hover:underline'
                                : 'text-amber-700 dark:text-amber-400 hover:underline'
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{authVerified ? 'Verified TLS' : 'Auth Warning'}</span>
                            {authOpen ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Inline Recall Message Verification & Retraction Panel */}
                      {isSentByMe &&
                        !isRecalled &&
                        selectedThread.folder !== 'drafts' &&
                        recallPanelMessageId === msg.id && (() => {
                          const firstReader = readRecipients[0];
                          const isAlreadyRead = readRecipients.length > 0;
                          const recipientNames =
                            msg.to.map((r) => `${r.name} (${r.email})`).join(', ') || 'recipient';

                          return (
                            <div
                              className={`mt-3 ml-0 sm:ml-12 p-3.5 rounded-md border text-xs space-y-2.5 ${
                                isAlreadyRead
                                  ? 'border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30'
                                  : 'border-red-200 dark:border-red-900/70 bg-red-50/60 dark:bg-red-950/25'
                              }`}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                                    <RotateCcw
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        isAlreadyRead
                                          ? 'text-amber-700 dark:text-amber-400'
                                          : 'text-red-700 dark:text-red-400'
                                      }`}
                                    />
                                    <span>
                                      {isAlreadyRead
                                        ? 'Recall unavailable — message already read'
                                        : 'Recall unread message from recipient inbox'}
                                    </span>
                                  </div>
                                  {isAlreadyRead && firstReader ? (
                                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                      {firstReader.recipientName} ({firstReader.recipientEmail}) opened
                                      this message
                                      {firstReader.displayReadTime
                                        ? ` at ${firstReader.displayReadTime}`
                                        : ''}
                                      {firstReader.method ? ` · ${firstReader.method}` : ''}. Once read
                                      by a recipient, the message cannot be retracted from their inbox.
                                    </p>
                                  ) : (
                                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                      No read confirmation has been recorded for{' '}
                                      <span className="font-medium text-slate-900 dark:text-slate-100">
                                        {recipientNames}
                                      </span>
                                      . Confirming will retract this message from the recipient&apos;s
                                      inbox, purge its outbound trace, and permanently remove it from
                                      the system.
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {isAlreadyRead ? (
                                    <button
                                      type="button"
                                      onClick={() => setRecallPanelMessageId(null)}
                                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                                    >
                                      Dismiss
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setRecallPanelMessageId(null)}
                                        className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setRecallPanelMessageId(null);
                                          onRecallMessage(selectedThread.id, msg.id);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        Confirm Recall &amp; Remove
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                      {/* Expandable Read Receipt Tracking Inspector */}
                      {receiptOpen && receipt && (
                        <div className="mt-3 ml-0 sm:ml-12 p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-xs space-y-2.5 animate-receipt-inspector-in">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                Read Receipt Tracking (RFC 3798)
                              </span>
                              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                {receipt.trackingId}
                              </span>
                              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                Synced {receipt.lastSyncedAt}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => onCycleReadReceiptStatus(msg.id, msg.to)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-medium text-blue-700 dark:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Toggle Status
                              </button>
                              <button
                                type="button"
                                onClick={() => onSyncReadReceipts(msg.id)}
                                disabled={syncingReceipts}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${syncingReceipts ? 'animate-spin' : ''}`}
                                />
                                Check Status
                              </button>
                            </div>
                          </div>

                          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                            {receipt.recipients.map((rec) => {
                              const recKey = `${msg.id}::${rec.recipientEmail.toLowerCase()}`;
                              const recArrival = recentlyAnimatedRecipients[recKey];
                              const recBadgeAnimClass = recArrival
                                ? rec.status === 'read'
                                  ? 'animate-receipt-arrive-read receipt-badge-sheen'
                                  : rec.status === 'delivered'
                                    ? 'animate-receipt-arrive-delivered receipt-badge-sheen'
                                    : 'animate-receipt-arrive-pending'
                                : '';

                              return (
                                <div
                                  key={rec.recipientEmail}
                                  className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-x-2">
                                      <span className="font-medium text-slate-900 dark:text-slate-100">
                                        {rec.recipientName}
                                      </span>
                                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                        {rec.recipientEmail}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                                      {rec.status === 'read' ? (
                                        <>
                                          Opened {rec.readAt ?? rec.displayReadTime}
                                          {rec.method ? ` · ${rec.method}` : ''}
                                          {rec.clientAgent ? ` · ${rec.clientAgent}` : ''}
                                        </>
                                      ) : rec.status === 'pending' ? (
                                        'Pending outbound dispatch / MDN tracking'
                                      ) : (
                                        <>
                                          Delivered {rec.deliveredAt ?? 'just now'} · Awaiting RFC 3798 MDN confirmation
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2.5 shrink-0">
                                    <span
                                      key={`rec-badge-${recKey}-${rec.status}-${recArrival?.seq ?? 0}`}
                                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap transition-colors duration-300 ${recBadgeAnimClass} ${
                                        rec.status === 'read'
                                          ? 'border-blue-200 dark:border-blue-800/80 bg-blue-50/75 dark:bg-blue-950/45 text-blue-700 dark:text-blue-300'
                                          : rec.status === 'pending'
                                            ? 'border-amber-200 dark:border-amber-800/80 bg-amber-50/75 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                            : 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/75 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                      }`}
                                    >
                                      <span
                                        className={`inline-flex items-center justify-center shrink-0 ${
                                          recArrival && rec.status !== 'pending'
                                            ? 'animate-receipt-icon-confirm'
                                            : ''
                                        }`}
                                      >
                                        {rec.status === 'read' ? (
                                          <CheckCheck className="w-3.5 h-3.5" />
                                        ) : rec.status === 'pending' ? (
                                          <Clock className="w-3.5 h-3.5 animate-receipt-pending-pulse" />
                                        ) : (
                                          <Check className="w-3.5 h-3.5" />
                                        )}
                                      </span>
                                      <span>
                                        {rec.status === 'read'
                                          ? 'Read (RFC 3798)'
                                          : rec.status === 'pending'
                                            ? 'Pending'
                                            : 'Delivered (RFC 3798)'}
                                      </span>
                                    </span>

                                    {rec.status === 'delivered' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onSimulateRecipientRead(msg.id, rec.recipientEmail)
                                        }
                                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-medium text-blue-700 dark:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                      >
                                        Simulate Open
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Expandable SMTP / SPF / DKIM / DMARC Inspector */}
                      {authOpen && (
                        <div className="mt-3 ml-12 p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-xs font-mono space-y-1.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                            <div>
                              <span className="text-slate-500">SPF: </span>
                              <span
                                className={
                                  msg.auth.spf === 'pass'
                                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                    : 'text-red-700 dark:text-red-400 font-semibold'
                                }
                              >
                                {msg.auth.spf.toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">DKIM: </span>
                              <span
                                className={
                                  msg.auth.dkim === 'pass'
                                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                    : 'text-red-700 dark:text-red-400 font-semibold'
                                }
                              >
                                {msg.auth.dkim.toUpperCase()} (s={msg.auth.dkimSelector})
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">DMARC: </span>
                              <span
                                className={
                                  msg.auth.dmarc === 'pass'
                                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                    : 'text-red-700 dark:text-red-400 font-semibold'
                                }
                              >
                                {msg.auth.dmarc.toUpperCase()} (p={msg.auth.dmarcPolicy})
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">Transport: </span>
                              <span className="text-slate-800 dark:text-slate-200">
                                {msg.auth.tlsVersion}
                              </span>
                            </div>
                          </div>
                          <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 break-all">
                            Message-ID: {msg.auth.messageId} · Source IP: {msg.auth.sourceIp}
                          </div>
                        </div>
                      )}

                      {/* Message Body or Finalized Recall System Log Notice */}
                      {recallRecord ? (
                        <div className="mt-4 ml-0 sm:ml-12 p-4 rounded-md border border-emerald-200/90 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25 max-w-[70ch] space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                              <FileCheck2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                              <span>Message recalled — finalized in system logs</span>
                            </div>
                            <span className="text-[11px] font-mono tabular-nums text-emerald-800/80 dark:text-emerald-300/80">
                              {recallRecord.recalledAt}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            Retracted from{' '}
                            <span className="font-mono text-slate-900 dark:text-slate-100">
                              {recallRecord.retractedFrom.join(', ') || 'recipient'}
                            </span>{' '}
                            prior to read confirmation. Original message content, attachments, and
                            outbound trace have been purged from the mail store.
                          </p>
                          <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-900/60 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            <span>Audit Log ID: {recallRecord.auditLogId}</span>
                            <span aria-hidden="true">·</span>
                            <span>Action: MESSAGE_RECALLED</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              Status: Finalized
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`mt-4 ml-0 sm:ml-12 space-y-3 leading-relaxed text-slate-800 dark:text-slate-200 max-w-[70ch] ${
                            mailSettings.textSize === 'small'
                              ? 'text-xs'
                              : mailSettings.textSize === 'large'
                                ? 'text-base'
                                : 'text-sm'
                          }`}
                        >
                          {msg.bodyParagraphs.map((para, idx) => (
                            <p key={idx} className="whitespace-pre-line">
                              {para}
                            </p>
                          ))}
                        </div>
                      )}

                      {/* Attachments */}
                      {msg.attachments.length > 0 && (
                        <div className="mt-4 ml-0 sm:ml-12 flex flex-wrap gap-2">
                          {msg.attachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() =>
                                onNotify(`Verified SHA-256 and downloaded ${att.filename}`)
                              }
                              className="inline-flex items-center gap-2.5 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 text-left transition-colors cursor-pointer"
                            >
                              <Paperclip className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <div className="text-xs">
                                <div className="font-medium text-slate-900 dark:text-slate-100">
                                  {att.filename}
                                </div>
                                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  {formatBytes(att.sizeBytes)} · AV Clean
                                </div>
                              </div>
                              <Download className="w-3.5 h-3.5 text-slate-400 ml-1 shrink-0" />
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Action Buttons or Inline Reply Box */}
              {selectedThread.folder === 'drafts' ? (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const draftMsg = selectedThread.messages[0];
                      onOpenCompose({
                        to: draftMsg.to
                          .map((t) => t.email)
                          .filter(Boolean)
                          .join(', '),
                        cc: draftMsg.cc?.map((c) => c.email).join(', ') ?? '',
                        bcc: draftMsg.bcc?.map((b) => b.email).join(', ') ?? '',
                        subject: selectedThread.subject.replace(/^Draft:\s*/i, ''),
                        body: draftMsg.bodyParagraphs.join('\n\n'),
                        attachments: draftMsg.attachments,
                        scheduledFor: selectedThread.scheduledFor,
                        requestReadReceipt: Boolean(draftMsg.readReceiptRequested),
                        documentClassification: draftMsg.documentClassification,
                      });
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <FileEdit className="w-3.5 h-3.5" />
                    Resume Draft in Composer
                  </button>
                </div>
              ) : !replyMode ? (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleFocusQuickReply('reply')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                      mailSettings.defaultReplyMode === 'reply'
                        ? 'border-blue-600 bg-blue-50/70 text-blue-800 hover:bg-blue-100/70 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <Reply className="w-3.5 h-3.5" />
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFocusQuickReply('replyAll')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                      mailSettings.defaultReplyMode === 'replyAll'
                        ? 'border-blue-600 bg-blue-50/70 text-blue-800 hover:bg-blue-100/70 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <ReplyAll className="w-3.5 h-3.5" />
                    Reply All
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyMode('forward')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <Forward className="w-3.5 h-3.5" />
                    Forward
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const latestMsg =
                        selectedThread.messages[selectedThread.messages.length - 1];
                      const replySubject = /^re:/i.test(selectedThread.subject)
                        ? selectedThread.subject
                        : `Re: ${selectedThread.subject}`;
                      onOpenCompose({
                        to: latestMsg?.from.email ?? '',
                        subject: replySubject,
                        replyToThreadId: selectedThread.id,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                    title="Open full composer with Subject Line Assistant and Smart Send"
                  >
                    <PenSquare className="w-3.5 h-3.5" />
                    Reply in Composer
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSendInlineReply}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">
                      {replyMode === 'reply'
                        ? `Replying to ${selectedThread.messages[selectedThread.messages.length - 1].from.name}`
                        : replyMode === 'replyAll'
                          ? 'Replying to all participants'
                          : 'Forward conversation'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReplyMode(null)}
                      className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      aria-label="Cancel reply"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {replyMode === 'forward' && (
                    <input
                      type="email"
                      required
                      value={forwardTo}
                      onChange={(e) => setForwardTo(e.target.value)}
                      placeholder="Forward to email address..."
                      className="w-full px-3 py-1.5 text-sm rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  )}

                  <textarea
                    rows={4}
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write your response..."
                    autoFocus
                    className="w-full p-3 text-sm rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 resize-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={inlineReadReceipt}
                        onChange={(e) => setInlineReadReceipt(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                      />
                      <span>Request read receipt</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReplyMode(null)}
                        className="px-3 py-1.5 rounded text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>

            {/* Quick Reply Dock directly below thread viewer */}
            {selectedThread.folder !== 'drafts' && replyMode !== 'forward' && (
              <form
                onSubmit={handleSendQuickReply}
                className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 px-4 sm:px-6 py-3"
                aria-label="Quick Reply"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-0.5 shrink-0"
                      role="group"
                      aria-label="Quick reply mode"
                    >
                      <button
                        type="button"
                        onClick={() => setQuickReplyMode('reply')}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                          quickReplyMode === 'reply'
                            ? 'bg-blue-700 text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        <Reply className="w-3 h-3" />
                        Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickReplyMode('replyAll')}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                          quickReplyMode === 'replyAll'
                            ? 'bg-blue-700 text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        <ReplyAll className="w-3 h-3" />
                        Reply All
                      </button>
                    </div>

                    <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                      Quick Reply to{' '}
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {quickReplyTargets.primaryRecipient?.name ?? 'recipient'}
                      </span>
                      {quickReplyMode === 'replyAll' &&
                        quickReplyTargets.ccRecipients.length > 0 && (
                          <span className="text-slate-500 dark:text-slate-400">
                            {' '}
                            +{quickReplyTargets.ccRecipients.length}{' '}
                            {quickReplyTargets.ccRecipients.length === 1 ? 'other' : 'others'}
                          </span>
                        )}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <label className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={quickReplyReadReceipt}
                        onChange={(e) => setQuickReplyReadReceipt(e.target.checked)}
                        className="h-3 w-3 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                      />
                      <span>Read receipt</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleExpandQuickReplyToCompose}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-400 transition-colors cursor-pointer"
                      title="Expand into full Compose window"
                    >
                      <PenSquare className="w-3 h-3" />
                      Full Composer
                    </button>
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <div className="hidden sm:block shrink-0 pb-1">
                    <Avatar name={activeMailboxUser.name} size="xs" />
                  </div>
                  <div className="flex-1 min-w-0 relative">
                    <textarea
                      ref={quickReplyInputRef}
                      rows={1}
                      value={quickReplyText}
                      onChange={(e) => {
                        setQuickReplyText(e.target.value);
                        e.target.style.height = 'auto';
                        e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                      }}
                      onKeyDown={(e) => {
                        if (
                          e.key === 'Enter' &&
                          !e.shiftKey &&
                          !e.nativeEvent.isComposing
                        ) {
                          e.preventDefault();
                          handleSendQuickReply();
                        }
                      }}
                      placeholder={`Quick reply to ${
                        quickReplyTargets.primaryRecipient?.name ?? 'sender'
                      }... (Enter to send, Shift+Enter for new line)`}
                      aria-label="Quick reply message"
                      className="w-full px-3 py-2 text-sm leading-5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600/30 resize-none max-h-[120px] overflow-y-auto"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!quickReplyText.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 dark:disabled:text-slate-500 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    title="Send quick reply (Enter)"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </main>
        </div>
      )}

      {/* Mail Rules, Smart Folders & Signatures Modal */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Mailbox Rules, Smart Folders and Signatures"
        >
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Rules, Smart Folders &amp; Signatures
              </h2>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex gap-6 text-sm overflow-x-auto">
              <button
                type="button"
                onClick={() => setSettingsTab('rules')}
                className={`pb-2.5 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settingsTab === 'rules'
                    ? 'border-blue-700 text-blue-700 dark:text-blue-400 dark:border-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Routing Rules ({rules.length})
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab('smartFolders')}
                className={`pb-2.5 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settingsTab === 'smartFolders'
                    ? 'border-blue-700 text-blue-700 dark:text-blue-400 dark:border-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Smart Folders ({smartFolders.length})
              </button>
              <button
                type="button"
                onClick={() => setSettingsTab('signatures')}
                className={`pb-2.5 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settingsTab === 'signatures'
                    ? 'border-blue-700 text-blue-700 dark:text-blue-400 dark:border-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                Signatures ({signatures.length})
              </button>
            </div>

            <div className="p-5 max-h-[70vh] overflow-y-auto space-y-5">
              {settingsTab === 'rules' && (
                <>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rules.map((rule) => (
                      <div key={rule.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {rule.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                            If {rule.conditionField} contains &quot;{rule.conditionValue}&quot; →{' '}
                            {rule.actionType} to {rule.actionTarget}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleRule(rule.id)}
                          className={`px-3 py-1 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            rule.enabled
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {rule.enabled ? 'Active' : 'Paused'}
                        </button>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={handleCreateRuleSubmit}
                    className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Create New Sieve Routing Rule
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={newRuleName}
                        onChange={(e) => setNewRuleName(e.target.value)}
                        placeholder="Rule name (e.g. Route Invoices)"
                        className="px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex gap-2">
                        <select
                          value={newRuleField}
                          onChange={(e) =>
                            setNewRuleField(e.target.value as 'from' | 'subject' | 'to')
                          }
                          className="px-2.5 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        >
                          <option value="from">From</option>
                          <option value="subject">Subject</option>
                          <option value="to">To</option>
                        </select>
                        <input
                          type="text"
                          required
                          value={newRuleValue}
                          onChange={(e) => setNewRuleValue(e.target.value)}
                          placeholder="Match text..."
                          className="flex-1 min-w-0 px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <span>Move to folder:</span>
                        <select
                          value={newRuleActionTarget}
                          onChange={(e) => setNewRuleActionTarget(e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        >
                          {customFolders.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                          <option value="archive">Archive</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Rule
                      </button>
                    </div>
                  </form>
                </>
              )}

              {settingsTab === 'smartFolders' && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Automatic Classification Rules &amp; Smart Folders
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Classify inbox threads by sender domain, attachment presence, or keyword patterns in the email body.
                      </p>
                    </div>
                    {smartFolders.some((sf) => sf.autoClassify?.enabled) && (
                      <button
                        type="button"
                        onClick={() => onRunSmartFolderClassification()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Run All Rules
                      </button>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {smartFolders.map((sf) => {
                      const matchesCount = smartFolderCounts[sf.id] ?? 0;
                      const autoEnabled = Boolean(sf.autoClassify?.enabled);
                      return (
                        <div key={sf.id} className="py-3 flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                              <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span className="truncate">{sf.name}</span>
                              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                · {matchesCount} {matchesCount === 1 ? 'thread' : 'threads'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
                              {describeSmartFolder(sf)}
                            </div>
                            <div className="text-[11px] text-blue-700 dark:text-blue-400 mt-1 flex flex-wrap items-center gap-1.5">
                              <Zap className="w-3 h-3 shrink-0" />
                              <span>{describeAutoClassifyActions(sf)}</span>
                              {sf.autoClassify?.lastRunAt && (
                                <span className="text-slate-400 dark:text-slate-500 font-mono">
                                  · Last run {sf.autoClassify.lastRunAt}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleSmartFolderAutoClassify(sf.id)}
                              className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                                autoEnabled
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {autoEnabled ? 'Auto Active' : 'Manual'}
                            </button>
                            {autoEnabled && (
                              <button
                                type="button"
                                onClick={() => onRunSmartFolderClassification(sf.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-[11px] font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 cursor-pointer"
                                title={`Run automatic classification for ${sf.name}`}
                              >
                                <Play className="w-2.5 h-2.5" />
                                Run
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openSmartFolderEditor(sf)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingSmartFolderId === sf.id) resetSmartFolderForm();
                                onDeleteSmartFolder(sf.id);
                              }}
                              className="p-1.5 rounded text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                              aria-label={`Delete ${sf.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {smartFolders.length === 0 && (
                      <div className="py-4 text-xs text-slate-500 dark:text-slate-400">
                        No Smart Folders configured yet. Define automatic classification rules below.
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={handleSaveSmartFolder}
                    className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {editingSmartFolderId
                          ? 'Edit Smart Folder & Automatic Classification Rule'
                          : 'Create Smart Folder with Automatic Classification'}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-blue-700 dark:text-blue-400">
                        Matches {previewSmartFolderMatches}{' '}
                        {previewSmartFolderMatches === 1 ? 'conversation' : 'conversations'}
                      </span>
                    </div>

                    {/* Quick Rule Presets */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                        Quick templates:
                      </span>
                      <button
                        type="button"
                        onClick={() => applyClassificationPreset('domain')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-blue-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <Globe className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        Sender Domain
                      </button>
                      <button
                        type="button"
                        onClick={() => applyClassificationPreset('attachment')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-blue-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <Paperclip className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        Attachment Presence
                      </button>
                      <button
                        type="button"
                        onClick={() => applyClassificationPreset('bodyKeywords')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-blue-500 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        <Search className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        Body Keyword Patterns
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={sfName}
                        onChange={(e) => setSfName(e.target.value)}
                        placeholder="Smart folder name (e.g. Vendor Invoices & Attachments)"
                        className="px-3 py-2 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <span>Match:</span>
                        <div className="flex-1 flex p-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          <button
                            type="button"
                            onClick={() => setSfMatchMode('all')}
                            className={`flex-1 py-1 text-xs font-medium rounded cursor-pointer ${
                              sfMatchMode === 'all'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            ALL (AND)
                          </button>
                          <button
                            type="button"
                            onClick={() => setSfMatchMode('any')}
                            className={`flex-1 py-1 text-xs font-medium rounded cursor-pointer ${
                              sfMatchMode === 'any'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            ANY (OR)
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {sfConditions.map((cond) => {
                        const isBooleanField =
                          cond.field === 'hasAttachment' ||
                          cond.field === 'isUnread' ||
                          cond.field === 'authStatus';
                        const isBodyPattern = cond.field === 'bodyPattern';
                        const isSenderDomain = cond.field === 'senderDomain';

                        const inputPlaceholder = isSenderDomain
                          ? 'Domain(s) e.g. acme-corp.com, vendor.io'
                          : isBodyPattern
                            ? 'Comma-separated keywords or regex (e.g. invoice, SOC 2, PO#)'
                            : 'Match value (e.g. @acme-corp.com, SOC2)';

                        return (
                          <div key={cond.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                            <select
                              value={cond.field}
                              onChange={(e) =>
                                handleSmartFolderFieldChange(
                                  cond.id,
                                  e.target.value as SmartFolderField
                                )
                              }
                              className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                            >
                              <option value="senderDomain">Sender Domain</option>
                              <option value="hasAttachment">Attachment Presence</option>
                              <option value="bodyPattern">Body Keyword Pattern</option>
                              <option value="from">Sender Name / Email</option>
                              <option value="to">Recipient</option>
                              <option value="subject">Subject</option>
                              <option value="body">Body Content</option>
                              <option value="label">Label</option>
                              <option value="isUnread">Read State</option>
                              <option value="authStatus">SPF/DKIM/DMARC</option>
                            </select>

                            {!isBooleanField && (
                              <select
                                value={cond.operator}
                                onChange={(e) =>
                                  setSfConditions((prev) =>
                                    prev.map((c) =>
                                      c.id === cond.id
                                        ? {
                                            ...c,
                                            operator: e.target.value as SmartFolderOperator,
                                          }
                                        : c
                                    )
                                  )
                                }
                                className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              >
                                {isBodyPattern ? (
                                  <>
                                    <option value="matchesAny">matches any keyword</option>
                                    <option value="matchesAll">matches all keywords</option>
                                    <option value="matchesRegex">matches regex</option>
                                    <option value="notContains">excludes keywords</option>
                                  </>
                                ) : isSenderDomain ? (
                                  <>
                                    <option value="equals">is domain</option>
                                    <option value="matchesAny">matches any domain</option>
                                    <option value="contains">domain contains</option>
                                    <option value="notContains">excludes domain</option>
                                  </>
                                ) : (
                                  <>
                                    <option value="contains">contains</option>
                                    <option value="notContains">excludes</option>
                                    <option value="equals">equals</option>
                                  </>
                                )}
                              </select>
                            )}

                            {cond.field === 'hasAttachment' ? (
                              <select
                                value={cond.value}
                                onChange={(e) =>
                                  setSfConditions((prev) =>
                                    prev.map((c) =>
                                      c.id === cond.id ? { ...c, value: e.target.value } : c
                                    )
                                  )
                                }
                                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              >
                                <option value="true">Has attachment</option>
                                <option value="false">No attachments</option>
                              </select>
                            ) : cond.field === 'isUnread' ? (
                              <select
                                value={cond.value}
                                onChange={(e) =>
                                  setSfConditions((prev) =>
                                    prev.map((c) =>
                                      c.id === cond.id ? { ...c, value: e.target.value } : c
                                    )
                                  )
                                }
                                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              >
                                <option value="true">Unread</option>
                                <option value="false">Already read</option>
                              </select>
                            ) : cond.field === 'authStatus' ? (
                              <select
                                value={cond.value}
                                onChange={(e) =>
                                  setSfConditions((prev) =>
                                    prev.map((c) =>
                                      c.id === cond.id ? { ...c, value: e.target.value } : c
                                    )
                                  )
                                }
                                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              >
                                <option value="pass">All Verified (SPF + DKIM + DMARC)</option>
                                <option value="warning">Warning / Unverified</option>
                              </select>
                            ) : cond.field === 'label' ? (
                              <select
                                value={cond.value}
                                onChange={(e) =>
                                  setSfConditions((prev) =>
                                    prev.map((c) =>
                                      c.id === cond.id ? { ...c, value: e.target.value } : c
                                    )
                                  )
                                }
                                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              >
                                {labels.map((l) => (
                                  <option key={l} value={l}>
                                    {l}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={cond.value}
                                onChange={(e) =>
                                  setSfConditions((prev) =>
                                    prev.map((c) =>
                                      c.id === cond.id ? { ...c, value: e.target.value } : c
                                    )
                                  )
                                }
                                placeholder={inputPlaceholder}
                                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                              />
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemoveConditionRow(cond.id)}
                              disabled={sfConditions.length <= 1}
                              className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                              aria-label="Remove condition"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    {/* Automatic Classification Actions Box */}
                    <div className="p-3 rounded-md border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 space-y-2.5">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={sfAutoClassifyEnabled}
                          onChange={(e) => setSfAutoClassifyEnabled(e.target.checked)}
                          className="rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                        />
                        <Zap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Enable Automatic Classification for matching emails</span>
                      </label>

                      {sfAutoClassifyEnabled && (
                        <div className="pl-5 space-y-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              Auto-apply label:
                            </span>
                            <input
                              type="text"
                              list="sf-auto-label-options"
                              value={sfAutoLabel}
                              onChange={(e) => setSfAutoLabel(e.target.value)}
                              placeholder="Optional label (e.g. Compliance, Vendors)"
                              className="flex-1 min-w-[180px] px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                            />
                            <datalist id="sf-auto-label-options">
                              {labels.map((lbl) => (
                                <option key={lbl} value={lbl} />
                              ))}
                            </datalist>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-300">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={sfAutoFlag}
                                onChange={(e) => setSfAutoFlag(e.target.checked)}
                                className="rounded border-slate-300 dark:border-slate-700"
                              />
                              Flag matched threads
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={sfAutoHighImportance}
                                onChange={(e) => setSfAutoHighImportance(e.target.checked)}
                                className="rounded border-slate-300 dark:border-slate-700"
                              />
                              Mark High Importance
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={sfAutoPin}
                                onChange={(e) => setSfAutoPin(e.target.checked)}
                                className="rounded border-slate-300 dark:border-slate-700"
                              />
                              Pin to top
                            </label>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={handleAddConditionRow}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Condition
                        </button>
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sfIncludeSpamTrash}
                            onChange={(e) => setSfIncludeSpamTrash(e.target.checked)}
                            className="rounded border-slate-300 dark:border-slate-700"
                          />
                          Include Spam &amp; Trash
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        {editingSmartFolderId && (
                          <button
                            type="button"
                            onClick={resetSmartFolderForm}
                            className="px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Cancel Edit
                          </button>
                        )}
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {editingSmartFolderId ? 'Update & Classify' : 'Save & Classify'}
                        </button>
                      </div>
                    </div>
                  </form>
                </>
              )}

              {settingsTab === 'signatures' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Quick HTML source editor. Use Profile Settings to create, duplicate, or delete signatures.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSettingsModal(false);
                        onOpenSignatureSettings();
                      }}
                      className="px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Open Profile Signature Manager
                    </button>
                  </div>
                  {signatures.map((sig) => (
                    <div
                      key={sig.id}
                      className="p-4 rounded-md border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {sig.name}
                        </span>
                        {sig.isDefault && (
                          <span className="text-xs text-blue-700 dark:text-blue-400 font-medium">
                            Default Signature
                          </span>
                        )}
                      </div>
                      <textarea
                        rows={3}
                        value={sig.htmlContent}
                        onChange={(e) => {
                          const nextHtml = e.target.value;
                          onUpdateSignature({
                            ...sig,
                            htmlContent: nextHtml,
                            content: htmlToPlainText(nextHtml),
                            updatedAt: new Date().toISOString().slice(0, 10),
                          });
                        }}
                        className="w-full p-2.5 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-600"
                      />
                      <div className="p-3 rounded border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                        <SafeHtmlSignature html={sig.htmlContent} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Thread Quick-View Hover Popup */}
      {quickView && quickViewThread && (() => {
        const latestMsg = quickViewThread.messages[quickViewThread.messages.length - 1];
        const previewParagraphs = latestMsg.bodyParagraphs
          .map((p) => p.trim())
          .filter(Boolean)
          .slice(0, 3);
        const bodyLines = previewParagraphs.length > 0 ? previewParagraphs : [quickViewThread.snippet];
        const attachmentCount = quickViewThread.messages.reduce(
          (acc, m) => acc + m.attachments.length,
          0
        );
        const recipientsLine = latestMsg.to
          .map((r) => r.name || r.email)
          .filter(Boolean)
          .join(', ');

        return (
          <div
            role="dialog"
            aria-label={`Quick view: ${quickViewThread.subject}`}
            style={{ top: quickView.top, left: quickView.left }}
            onMouseEnter={cancelCloseQuickView}
            onMouseLeave={scheduleCloseQuickView}
            className="hidden md:block fixed z-40 w-[360px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden transition-opacity duration-150"
          >
            {/* Quick-View Header: Sender & Metadata */}
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={latestMsg.from.name} src={latestMsg.from.avatar} size="sm" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-950 dark:text-white truncate">
                      {latestMsg.from.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {latestMsg.from.email}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                  {quickViewThread.updatedAt}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <span className="font-medium text-blue-700 dark:text-blue-400">Quick View</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {quickViewThread.messages.length}{' '}
                  {quickViewThread.messages.length === 1 ? 'message' : 'messages'}
                </span>
                {recipientsLine && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">To: {recipientsLine}</span>
                  </>
                )}
              </div>
            </div>

            {/* Quick-View Content: Subject & First Few Lines of Body */}
            <div className="px-4 py-3 space-y-2">
              <h4 className="text-sm font-semibold text-slate-950 dark:text-white leading-snug line-clamp-2">
                {quickViewThread.subject}
              </h4>
              <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-1.5 line-clamp-5">
                {bodyLines.map((paragraph, idx) => (
                  <p key={idx} className={idx === 0 ? '' : 'text-slate-500 dark:text-slate-400'}>
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            {/* Quick-View Footer: Quiet Metadata & Instant Actions */}
            <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 truncate">
                {attachmentCount > 0 ? (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Paperclip className="w-3 h-3 shrink-0" />
                    {attachmentCount} {attachmentCount === 1 ? 'file' : 'files'}
                  </span>
                ) : (
                  <span>
                    {quickViewThread.isUnread ? 'Unread' : 'Read'}
                    {quickViewThread.isPinned ? ' · Pinned' : ''}
                  </span>
                )}
                {latestMsg.readReceiptRequested && (() => {
                  const qvReceipt = readReceipts[latestMsg.id] ?? latestMsg.readReceipt;
                  const qvState = qvReceipt ? getAggregateReceiptState(qvReceipt) : 'pending';
                  const qvArrival = recentlyAnimatedMessages[latestMsg.id];
                  return (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        key={`qv-${latestMsg.id}-${qvState}-${qvArrival?.seq ?? 0}`}
                        className={`inline-flex items-center gap-1 font-medium transition-colors duration-300 ${
                          qvArrival
                            ? qvState === 'read'
                              ? 'animate-receipt-arrive-read px-1 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60'
                              : qvState === 'delivered'
                                ? 'animate-receipt-arrive-delivered px-1 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60'
                                : 'animate-receipt-arrive-pending'
                            : ''
                        } ${
                          qvState === 'read'
                            ? 'text-blue-700 dark:text-blue-400'
                            : qvState === 'delivered'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {qvState === 'read' ? (
                          <CheckCheck
                            className={`w-3 h-3 shrink-0 ${
                              qvArrival ? 'animate-receipt-icon-confirm' : ''
                            }`}
                          />
                        ) : qvState === 'delivered' ? (
                          <Check
                            className={`w-3 h-3 shrink-0 ${
                              qvArrival ? 'animate-receipt-icon-confirm' : ''
                            }`}
                          />
                        ) : (
                          <Clock className="w-3 h-3 shrink-0 animate-receipt-pending-pulse" />
                        )}
                        <span>
                          {qvState === 'read'
                            ? 'Read Receipt'
                            : qvState === 'delivered'
                              ? 'Delivered'
                              : 'Receipt Pending'}
                        </span>
                      </span>
                    </>
                  );
                })()}
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onToggleRead(quickViewThread.id, !quickViewThread.isUnread);
                  }}
                  className="font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap cursor-pointer"
                >
                  {quickViewThread.isUnread ? 'Mark Read' : 'Mark Unread'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = quickViewThread.id;
                    dismissQuickViewNow();
                    onSelectThread(id);
                  }}
                  className="font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 whitespace-nowrap cursor-pointer"
                >
                  Open Thread
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Multi-Model AI Engine API Configuration Modal */}
      {showAiEnginesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Multi-Model AI Engine API Gateway"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
        >
          <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl">
            <AiEnginesGatewayPanel
              gatewayState={aiGatewayState}
              onGatewayStateChange={setAiGatewayState}
              onNotify={onNotify}
              isModal
              onClose={() => setShowAiEnginesModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
