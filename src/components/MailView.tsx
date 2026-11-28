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
} from 'lucide-react';
import {
  AutoArchiveRule,
  ComposeDraft,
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
  SmartFolder,
  SmartFolderCondition,
  SmartFolderField,
  SmartFolderOperator,
} from '../types';
import { Avatar } from './Avatar';
import { CURRENT_USER } from '../data/seedData';
import { querySearchIndex } from '../utils/searchIndex';
import { describeSmartFolder, evaluateSmartFolder } from '../utils/smartFolders';
import { getThreadLatestDate } from '../utils/autoArchiveEngine';
import { SafeHtmlSignature, htmlToPlainText } from '../utils/safeHtmlSignature';
import {
  fetchQuickCategorySuggestions,
  getCachedQuickCategory,
} from '../utils/quickCategoryClient';

const TEMPLATE_CATEGORIES: EmailTemplateCategory[] = [
  'Operations',
  'Security',
  'Executive',
  'Vendor & Legal',
  'General',
];

interface MailViewProps {
  threads: EmailThread[];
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
  activeFolder: FolderId;
  activeLabel: string | null;
  activeSmartFolderId: string | null;
  selectedThreadId: string | null;
  onSelectFolder: (folder: FolderId) => void;
  onSelectLabel: (label: string | null) => void;
  onSelectSmartFolder: (smartFolderId: string | null) => void;
  onSelectThread: (threadId: string | null) => void;
  onToggleStar: (threadId: string) => void;
  onToggleFlag: (threadId: string) => void;
  onToggleRead: (threadId: string, unread?: boolean) => void;
  onMoveThreads: (threadIds: string[], targetFolder: FolderId) => void;
  onDeleteThreads: (threadIds: string[]) => void;
  onAddCustomFolder: (name: string) => void;
  onAddSmartFolder: (folder: Omit<SmartFolder, 'id'>) => void;
  onUpdateSmartFolder: (folder: SmartFolder) => void;
  onDeleteSmartFolder: (id: string) => void;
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
  threads,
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
  activeFolder,
  activeLabel,
  activeSmartFolderId,
  selectedThreadId,
  onSelectFolder,
  onSelectLabel,
  onSelectSmartFolder,
  onSelectThread,
  onToggleStar,
  onToggleFlag,
  onToggleRead,
  onMoveThreads,
  onDeleteThreads,
  onAddCustomFolder,
  onAddSmartFolder,
  onUpdateSmartFolder,
  onDeleteSmartFolder,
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
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [expandedAuthId, setExpandedAuthId] = useState<string | null>(null);
  const [expandedReceiptId, setExpandedReceiptId] = useState<string | null>(null);
  const [replyMode, setReplyMode] = useState<'reply' | 'replyAll' | 'forward' | null>(null);
  const [replyText, setReplyText] = useState('');
  const [forwardTo, setForwardTo] = useState('');
  const [inlineReadReceipt, setInlineReadReceipt] = useState(false);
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

  // Smart Folder Builder State
  const [editingSmartFolderId, setEditingSmartFolderId] = useState<string | null>(null);
  const [sfName, setSfName] = useState('');
  const [sfMatchMode, setSfMatchMode] = useState<'all' | 'any'>('all');
  const [sfIncludeSpamTrash, setSfIncludeSpamTrash] = useState(false);
  const [sfConditions, setSfConditions] = useState<SmartFolderCondition[]>([
    { id: 'sfc-init-1', field: 'subject', operator: 'contains', value: '' },
  ]);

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
      if (t.folder === 'inbox' && t.isUnread) map.inbox += 1;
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
    return matched;
  }, [
    threads,
    activeFolder,
    activeLabel,
    activeSmartFolder,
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
    const firstSender = selectedThread.messages[0]?.from.email.toLowerCase();
    return Boolean(firstSender && firstSender !== CURRENT_USER.email.toLowerCase());
  }, [selectedThread]);

  // Sync cached Quick Category suggestions when switching selected threads
  useEffect(() => {
    quickCatAbortRef.current?.abort();
    quickCatAbortRef.current = null;
    setQuickCatLoading(false);
    setQuickCatError(null);

    if (!selectedThreadId) {
      setQuickCatResult(null);
      return;
    }

    const cached = getCachedQuickCategory(selectedThreadId);
    setQuickCatResult(cached);
    if (quickCatDismissedForId && quickCatDismissedForId !== selectedThreadId) {
      setQuickCatDismissedForId(null);
    }
  }, [selectedThreadId]);

  useEffect(() => {
    return () => {
      quickCatAbortRef.current?.abort();
    };
  }, []);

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

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAction = (action: 'read' | 'archive' | 'spam' | 'trash') => {
    if (checkedIds.length === 0) return;
    if (action === 'read') {
      checkedIds.forEach((id) => onToggleRead(id, false));
    } else if (action === 'archive') {
      onMoveThreads(checkedIds, 'archive');
    } else if (action === 'spam') {
      onMoveThreads(checkedIds, 'spam');
    } else if (action === 'trash') {
      onDeleteThreads(checkedIds);
    }
    setCheckedIds([]);
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newFolderName.trim();
    if (!cleaned) return;
    onAddCustomFolder(cleaned);
    setNewFolderName('');
    setCreatingFolder(false);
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
      { id: `sfc-${Date.now()}`, field: 'subject', operator: 'contains', value: '' },
    ]);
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
    setSettingsTab('smartFolders');
    setShowSettingsModal(true);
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
      { id: `sfc-${Date.now()}-${prev.length}`, field: 'from', operator: 'contains', value: '' },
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
      onNotify('Provide a Smart Folder name and at least one filter criterion.');
      return;
    }

    if (editingSmartFolderId) {
      onUpdateSmartFolder({
        id: editingSmartFolderId,
        name: trimmedName,
        matchMode: sfMatchMode,
        conditions: cleanedConditions.map((c) => ({ ...c, value: c.value.trim() })),
        includeSpamAndTrash: sfIncludeSpamTrash,
      });
    } else {
      onAddSmartFolder({
        name: trimmedName,
        matchMode: sfMatchMode,
        conditions: cleanedConditions.map((c) => ({ ...c, value: c.value.trim() })),
        includeSpamAndTrash: sfIncludeSpamTrash,
      });
    }
    resetSmartFolderForm();
  };

  const quotaPct = Math.min(
    100,
    Math.round((CURRENT_USER.quotaUsedGb / CURRENT_USER.quotaLimitGb) * 100)
  );

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden bg-white dark:bg-slate-950">
      {/* Column 1: Mailbox Folders & Labels */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Mailbox
          </span>
          <div className="flex items-center gap-2">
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
              onClick={() => setShowSettingsModal(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Rules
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

          {/* Smart Folders (Virtual Dynamic Views) */}
          <div>
            <div className="flex items-center justify-between px-3 mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Smart Folders
              </span>
              <button
                type="button"
                onClick={openSmartFolderCreator}
                className="p-1 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Create Smart Folder"
                aria-label="Create Smart Folder"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-0.5">
              {smartFolders.map((sf) => {
                const isActive = activeMailMode === 'threads' && activeSmartFolderId === sf.id;
                const count = smartFolderCounts[sf.id] ?? 0;
                return (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => {
                      setActiveMailMode('threads');
                      onSelectLabel(null);
                      onSelectSmartFolder(sf.id);
                    }}
                    title={describeSmartFolder(sf)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-800 font-semibold dark:bg-blue-950/60 dark:text-blue-200'
                        : 'text-slate-700 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Filter className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                      <span className="truncate">{sf.name}</span>
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                      {count}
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
              {CURRENT_USER.quotaUsedGb.toFixed(1)} / {CURRENT_USER.quotaLimitGb} GB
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
        <>
          {/* Column 2: Thread List */}
          <section
            className={`${
              selectedThread ? 'hidden md:flex' : 'flex'
            } w-full md:w-[360px] xl:w-[400px] shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950`}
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
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showSearchFilterMenu || activeSearchFilterCount > 0
                  ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Filter</span>
              {activeSearchFilterCount > 0 && (
                <span className="font-mono tabular-nums text-[11px]">
                  ({activeSearchFilterCount})
                </span>
              )}
              <ChevronDown className="w-3 h-3" />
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
            <div className="flex items-start justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
              <div className="min-w-0">
                <div className="font-semibold text-blue-700 dark:text-blue-400 truncate">
                  Smart Folder · {activeSmartFolder.name}
                </div>
                <div className="font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {describeSmartFolder(activeSmartFolder)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => openSmartFolderEditor(activeSmartFolder)}
                className="text-blue-700 dark:text-blue-400 hover:underline font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                Edit Criteria
              </button>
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
            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-100 dark:bg-slate-900 text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                {checkedIds.length} selected
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleBulkAction('read')}
                  className="px-2 py-1 rounded text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Mark Read
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAction('archive')}
                  className="px-2 py-1 rounded text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Archive
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkAction('trash')}
                  className="px-2 py-1 rounded text-red-700 hover:bg-white dark:text-red-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md">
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
          )}
        </div>

        {/* Thread Rows */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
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
          ) : (
            filteredThreads.map((thread) => {
              const latest = thread.messages[thread.messages.length - 1];
              const isSelected = thread.id === selectedThreadId;
              const hasAttachments = thread.messages.some((m) => m.attachments.length > 0);
              const isChecked = checkedIds.includes(thread.id);
              const match = hasActiveSearch ? searchMatches[thread.id] : undefined;
              const previewText = match?.bodyExcerpt ?? thread.snippet;

              const latestReceipt =
                latest.from.email.toLowerCase() === CURRENT_USER.email.toLowerCase()
                  ? readReceipts[latest.id] ?? latest.readReceipt
                  : undefined;
              const latestReadCount = latestReceipt
                ? latestReceipt.recipients.filter((r) => r.status === 'read').length
                : 0;
              const latestTotalRecipients = latestReceipt?.recipients.length ?? 0;
              const hasReceiptMeta = Boolean(latestReceipt?.requested && latestTotalRecipients > 0);

              return (
                <div
                  key={thread.id}
                  onClick={() => onSelectThread(thread.id)}
                  className={`group flex items-start gap-2.5 px-3.5 py-3 cursor-pointer transition-colors ${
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
                          ? 'Flagged (protected from auto-archive)'
                          : 'Flag to protect from auto-archive'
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

                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-sm truncate ${
                          thread.isUnread
                            ? 'font-semibold text-slate-950 dark:text-white'
                            : 'font-medium text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {hasActiveSearch
                          ? renderHighlightedText(latest.from.name, searchQuery, match?.matchedTerm)
                          : latest.from.name}
                        {thread.messages.length > 1 && (
                          <span className="ml-1.5 text-xs font-mono tabular-nums text-slate-400">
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

                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                      {hasActiveSearch
                        ? renderHighlightedText(previewText, searchQuery, match?.matchedTerm)
                        : previewText}
                    </p>

                    {(match ||
                      hasReceiptMeta ||
                      thread.labels.length > 0 ||
                      hasAttachments ||
                      thread.scheduledFor ||
                      thread.isFlagged ||
                      thread.archivedByRuleName) && (
                      <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {match && (
                          <span className="text-blue-700 dark:text-blue-400 font-medium">
                            {match.isFuzzy ? 'Fuzzy match' : 'Matched'}{' '}
                            {match.matchedFields.join(', ')}
                            {searchScope === 'all' ? ` · ${thread.folder}` : ''}
                          </span>
                        )}
                        {hasReceiptMeta && (
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              latestReadCount > 0
                                ? 'text-blue-700 dark:text-blue-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {match && <span aria-hidden="true">· </span>}
                            {latestReadCount > 0 ? (
                              <CheckCheck className="w-3 h-3 shrink-0" />
                            ) : (
                              <Check className="w-3 h-3 shrink-0" />
                            )}
                            <span className="tabular-nums">
                              {latestReadCount === latestTotalRecipients
                                ? 'Read'
                                : latestReadCount > 0
                                  ? `Read ${latestReadCount}/${latestTotalRecipients}`
                                  : thread.folder === 'scheduled'
                                    ? 'Receipt on send'
                                    : 'Delivered'}
                            </span>
                          </span>
                        )}
                        {thread.isFlagged && (
                          <span className="text-orange-700 dark:text-orange-400 font-medium">
                            {(match || hasReceiptMeta) && <span aria-hidden="true">· </span>}
                            Flagged
                          </span>
                        )}
                        {thread.folder === 'archive' && thread.archivedByRuleName && (
                          <span className="text-slate-600 dark:text-slate-300 font-medium truncate">
                            {(match || hasReceiptMeta || thread.isFlagged) && (
                              <span aria-hidden="true">· </span>
                            )}
                            Auto-archived · {thread.archivedByRuleName}
                          </span>
                        )}
                        {thread.scheduledFor && (
                          <span className="text-blue-700 dark:text-blue-400 font-medium">
                            {(match || hasReceiptMeta || thread.isFlagged) && (
                              <span aria-hidden="true">· </span>
                            )}
                            Scheduled {thread.scheduledFor}
                          </span>
                        )}
                        {!match &&
                          thread.labels.map((lbl, idx) => (
                            <span key={lbl} className="inline-flex items-center gap-1.5">
                              {(idx > 0 ||
                                hasReceiptMeta ||
                                thread.scheduledFor ||
                                thread.isFlagged ||
                                (thread.folder === 'archive' && thread.archivedByRuleName)) && (
                                <span aria-hidden="true">·</span>
                              )}
                              <span>{lbl}</span>
                            </span>
                          ))}
                        {hasAttachments && (
                          <span className="inline-flex items-center gap-1">
                            {(match ||
                              hasReceiptMeta ||
                              thread.labels.length > 0 ||
                              thread.scheduledFor ||
                              thread.isFlagged ||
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
            })
          )}
        </div>
      </section>

      {/* Column 3: Conversation Reading Pane */}
      <main
        className={`${
          selectedThread ? 'flex' : 'hidden md:flex'
        } flex-1 min-w-0 flex-col bg-white dark:bg-slate-950`}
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
                  className="md:hidden p-1.5 rounded text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
                  aria-label="Back to thread list"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveThreads([selectedThread.id], 'archive')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  Archive
                </button>
                <button
                  type="button"
                  onClick={() => onMoveThreads([selectedThread.id], 'spam')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Spam
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteThreads([selectedThread.id])}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-slate-700 hover:text-red-700 hover:bg-red-50 dark:text-slate-200 dark:hover:text-red-400 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => onToggleRead(selectedThread.id)}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MailOpen className="w-3.5 h-3.5" />
                  {selectedThread.isUnread ? 'Mark Read' : 'Mark Unread'}
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedThread.folder !== 'drafts' && selectedThread.folder !== 'scheduled' && (
                  <button
                    type="button"
                    onClick={() => void handleAnalyzeQuickCategory(Boolean(quickCatResult))}
                    disabled={quickCatLoading}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/70 dark:hover:bg-blue-950/70 disabled:opacity-60 text-xs font-medium text-blue-800 dark:text-blue-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    title="Analyze subject and sender with AI to suggest top-level folders"
                  >
                    {quickCatLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FolderTree className="w-3.5 h-3.5" />
                    )}
                    Quick Category
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCreateTaskFromThread(selectedThread)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  Add to Tasks
                </button>
              </div>
            </div>

            {/* Thread Content */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-6">
              {/* Subject Header */}
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-start justify-between gap-4">
                  <h1 className="text-lg sm:text-xl font-semibold text-slate-950 dark:text-white leading-snug text-balance">
                    {selectedThread.subject}
                  </h1>
                  <div className="flex items-center gap-1 shrink-0">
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
                      onClick={() => onToggleFlag(selectedThread.id)}
                      className={`p-1 rounded cursor-pointer ${
                        selectedThread.isFlagged
                          ? 'text-orange-600 dark:text-orange-400'
                          : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                      }`}
                      aria-label="Toggle flag"
                      title={
                        selectedThread.isFlagged
                          ? 'Flagged (exempt from auto-archive)'
                          : 'Flag conversation to exempt from auto-archive'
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
                  {selectedThread.isFlagged && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-orange-700 dark:text-orange-400">
                        Flagged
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
                {selectedThread.messages.map((msg) => {
                  const authOpen = expandedAuthId === msg.id;
                  const receiptOpen = expandedReceiptId === msg.id;
                  const authVerified =
                    msg.auth.spf === 'pass' &&
                    msg.auth.dkim === 'pass' &&
                    msg.auth.dmarc === 'pass';
                  const isSentByMe =
                    msg.from.email.toLowerCase() === CURRENT_USER.email.toLowerCase();
                  const receipt = isSentByMe
                    ? readReceipts[msg.id] ?? msg.readReceipt
                    : undefined;
                  const totalTracked = receipt?.recipients.length ?? 0;
                  const readRecipients = receipt
                    ? receipt.recipients.filter((r) => r.status === 'read')
                    : [];
                  const allRead = totalTracked > 0 && readRecipients.length === totalTracked;
                  const someRead = readRecipients.length > 0 && !allRead;
                  const isScheduledReceipt =
                    totalTracked > 0 && receipt?.recipients.every((r) => r.status === 'pending');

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
                          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {msg.displayTime}
                          </span>

                          {/* Read Status Indicator for Sent Messages with Receipt Tracking */}
                          {isSentByMe && receipt?.requested && totalTracked > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReceiptId(receiptOpen ? null : msg.id)
                              }
                              className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                allRead || someRead
                                  ? 'text-blue-700 dark:text-blue-400 hover:underline'
                                  : 'text-slate-600 dark:text-slate-400 hover:underline'
                              }`}
                              title="Inspect read receipt delivery and open confirmations"
                            >
                              {allRead || someRead ? (
                                <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                              ) : isScheduledReceipt ? (
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <Check className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="tabular-nums">
                                {allRead
                                  ? totalTracked === 1 && readRecipients[0].displayReadTime
                                    ? `Read · ${readRecipients[0].displayReadTime}`
                                    : `Read (${readRecipients.length}/${totalTracked})`
                                  : someRead
                                    ? `Read (${readRecipients.length}/${totalTracked})`
                                    : isScheduledReceipt
                                      ? 'Receipt on send'
                                      : 'Delivered · Unread'}
                              </span>
                              {receiptOpen ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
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

                      {/* Expandable Read Receipt Tracking Inspector */}
                      {receiptOpen && receipt && (
                        <div className="mt-3 ml-0 sm:ml-12 p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-xs space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                Read Receipt Tracking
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

                          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                            {receipt.recipients.map((rec) => (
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
                                      'Awaiting scheduled outbound dispatch'
                                    ) : (
                                      <>
                                        Delivered {rec.deliveredAt ?? 'just now'} · Awaiting MDN confirmation
                                      </>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                  <span
                                    className={`inline-flex items-center gap-1 font-medium ${
                                      rec.status === 'read'
                                        ? 'text-blue-700 dark:text-blue-400'
                                        : 'text-slate-600 dark:text-slate-400'
                                    }`}
                                  >
                                    {rec.status === 'read' ? (
                                      <CheckCheck className="w-3.5 h-3.5" />
                                    ) : rec.status === 'pending' ? (
                                      <Clock className="w-3.5 h-3.5" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5" />
                                    )}
                                    <span>
                                      {rec.status === 'read'
                                        ? 'Read'
                                        : rec.status === 'pending'
                                          ? 'Scheduled'
                                          : 'Delivered'}
                                    </span>
                                  </span>

                                  {rec.status === 'delivered' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onSimulateRecipientRead(msg.id, rec.recipientEmail)
                                      }
                                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      Simulate Open
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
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

                      {/* Message Body */}
                      <div className="mt-4 ml-0 sm:ml-12 space-y-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200 max-w-[70ch]">
                        {msg.bodyParagraphs.map((para, idx) => (
                          <p key={idx} className="whitespace-pre-line">
                            {para}
                          </p>
                        ))}
                      </div>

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
                        to: draftMsg.to.map((t) => t.email).join(', '),
                        subject: selectedThread.subject.replace(/^Draft:\s*/i, ''),
                        body: draftMsg.bodyParagraphs.join('\n\n'),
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
                    onClick={() => setReplyMode('reply')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <Reply className="w-3.5 h-3.5" />
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplyMode('replyAll')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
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
          </>
        )}
      </main>
        </>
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
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {smartFolders.map((sf) => {
                      const matchesCount = smartFolderCounts[sf.id] ?? 0;
                      return (
                        <div key={sf.id} className="py-3 flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                              <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                              <span className="truncate">{sf.name}</span>
                              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                · {matchesCount} {matchesCount === 1 ? 'thread' : 'threads'}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">
                              {describeSmartFolder(sf)}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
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
                        No Smart Folders configured yet. Define dynamic filter criteria below.
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={handleSaveSmartFolder}
                    className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {editingSmartFolderId ? 'Edit Smart Folder Criteria' : 'Create Virtual Smart Folder'}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-blue-700 dark:text-blue-400">
                        Matches {previewSmartFolderMatches}{' '}
                        {previewSmartFolderMatches === 1 ? 'conversation' : 'conversations'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={sfName}
                        onChange={(e) => setSfName(e.target.value)}
                        placeholder="Smart folder name (e.g. Q4 Audit Attachments)"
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
                              <option value="from">Sender</option>
                              <option value="to">Recipient</option>
                              <option value="subject">Subject</option>
                              <option value="body">Body Content</option>
                              <option value="label">Label</option>
                              <option value="hasAttachment">Attachment</option>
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
                                <option value="contains">contains</option>
                                <option value="notContains">excludes</option>
                                <option value="equals">equals</option>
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
                                placeholder="Match value (e.g. @acme-corp.com, SOC2)"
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
                          {editingSmartFolderId ? 'Update Smart Folder' : 'Save Smart Folder'}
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
    </div>
  );
}
