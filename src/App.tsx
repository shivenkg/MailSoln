import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  CheckSquare,
  Mail,
  Moon,
  PenSquare,
  RotateCcw,
  Shield,
  Sun,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import {
  CalendarEvent,
  CalendarSource,
  ComposeDraft,
  Contact,
  EmailSignature,
  EmailThread,
  FolderId,
  MailRule,
  ManagedUser,
  MessageTraceEntry,
  ResourceMailbox,
  SearchIndexState,
  TaskItem,
  Tenant,
  WorkspaceSection,
} from './types';
import {
  CURRENT_USER,
  INITIAL_CALENDAR_EVENTS,
  INITIAL_CALENDAR_SOURCES,
  INITIAL_CONTACTS,
  INITIAL_CUSTOM_FOLDERS,
  INITIAL_LABELS,
  INITIAL_RULES,
  INITIAL_SIGNATURES,
  INITIAL_TASKS,
  INITIAL_TENANTS,
  INITIAL_THREADS,
} from './data/seedData';
import { buildSearchIndex } from './utils/searchIndex';
import { Avatar } from './components/Avatar';
import { MailView } from './components/MailView';
import { ComposeModal } from './components/ComposeModal';
import { CalendarView } from './components/CalendarView';
import { ContactsView } from './components/ContactsView';
import { TasksView } from './components/TasksView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { BlueprintView } from './components/BlueprintView';

interface PendingUndoSend {
  threadId: string;
  draft: ComposeDraft;
  secondsLeft: number;
}

const SECTION_META: Record<
  WorkspaceSection,
  { label: string; breadcrumb: string; icon: typeof Mail }
> = {
  mail: { label: 'Mail', breadcrumb: 'Webmail', icon: Mail },
  calendar: { label: 'Calendar', breadcrumb: 'Calendar & Rooms', icon: CalendarIcon },
  contacts: { label: 'Contacts', breadcrumb: 'Directory & GAL', icon: Users },
  tasks: { label: 'Tasks', breadcrumb: 'Tasks', icon: CheckSquare },
  admin: { label: 'Admin', breadcrumb: 'Enterprise Admin Console', icon: Shield },
  blueprint: { label: 'Blueprint', breadcrumb: 'Architecture & PRD', icon: BookOpen },
};

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatUtcTimestamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

const THEME_STORAGE_KEY = 'meridian.theme';

function loadSavedTheme(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

export default function App() {
  const [section, setSection] = useState<WorkspaceSection>('mail');
  const [darkMode, setDarkMode] = useState<boolean>(loadSavedTheme);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Mail state + In-memory OpenSearch-style full-text search index
  const [threads, setThreads] = useState<EmailThread[]>(INITIAL_THREADS);
  const [searchIndex, setSearchIndex] = useState<SearchIndexState>(() =>
    buildSearchIndex(INITIAL_THREADS, 0)
  );
  const [customFolders, setCustomFolders] = useState<string[]>(INITIAL_CUSTOM_FOLDERS);
  const [labels] = useState<string[]>(INITIAL_LABELS);
  const [rules, setRules] = useState<MailRule[]>(INITIAL_RULES);
  const [signatures, setSignatures] = useState<EmailSignature[]>(INITIAL_SIGNATURES);
  const [activeFolder, setActiveFolder] = useState<FolderId>('inbox');
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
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

  // Multi-Tenant Admin state
  const [tenants, setTenants] = useState<Tenant[]>(INITIAL_TENANTS);
  const [activeTenantId, setActiveTenantId] = useState<string>(INITIAL_TENANTS[0].id);

  // Notifications & Undo Send
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [pendingUndo, setPendingUndo] = useState<PendingUndoSend | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [darkMode]);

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

  const unreadInboxCount = threads.filter((t) => t.folder === 'inbox' && t.isUnread).length;
  const openTaskCount = tasks.filter((t) => !t.completed).length;

  // Mail Handlers
  const handleSelectThread = (threadId: string | null) => {
    setSelectedThreadId(threadId);
    if (threadId) {
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, isUnread: false } : t))
      );
    }
  };

  const handleToggleStar = (threadId: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, isStarred: !t.isStarred } : t))
    );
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

  const handleMoveThreads = (threadIds: string[], targetFolder: FolderId) => {
    const idSet = new Set(threadIds);
    setThreads((prev) =>
      prev.map((t) => (idSet.has(t.id) ? { ...t, folder: targetFolder } : t))
    );
    if (selectedThreadId && idSet.has(selectedThreadId)) {
      setSelectedThreadId(null);
    }
    notify(
      `Moved ${threadIds.length} ${threadIds.length === 1 ? 'conversation' : 'conversations'} to ${targetFolder}.`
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
    const defaultSig = signatures.find((s) => s.isDefault)?.id ?? '';
    setComposeDraft({
      to: prefill?.to ?? '',
      cc: prefill?.cc ?? '',
      bcc: prefill?.bcc ?? '',
      subject: prefill?.subject ?? '',
      body: prefill?.body ?? '',
      signatureId: prefill?.signatureId ?? defaultSig,
      attachments: prefill?.attachments ?? [],
      replyToThreadId: prefill?.replyToThreadId,
    });
  };

  const handleSendMessage = (draft: ComposeDraft) => {
    const newThreadId = `thr-${Date.now()}`;
    const recipients = draft.to
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((email) => ({ name: email.split('@')[0], email }));
    const nowDisplay = formatNowTime();
    const isScheduled = Boolean(draft.scheduledFor);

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
          id: `msg-${Date.now()}`,
          from: {
            name: CURRENT_USER.name,
            email: CURRENT_USER.email,
            avatar: CURRENT_USER.avatar,
            title: CURRENT_USER.title,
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
            messageId: `<${Date.now()}@mx1.acme-corp.com>`,
            returnPath: CURRENT_USER.email,
            sourceIp: '198.51.100.40',
          },
        },
      ],
    };

    setThreads((prev) => [newThread, ...prev]);
    setComposeDraft(null);

    // Log outbound trace in Acme tenant
    setTenants((prev) =>
      prev.map((ten) =>
        ten.id === 'ten-acme'
          ? {
              ...ten,
              traces: [
                {
                  id: `trc-${Date.now()}`,
                  messageId: newThread.messages[0].auth.messageId,
                  timestamp: new Date().toTimeString().slice(0, 8),
                  sender: CURRENT_USER.email,
                  recipient: recipients[0]?.email ?? draft.to,
                  subject: draft.subject,
                  direction: 'Outbound',
                  status: 'Delivered',
                  tls: 'TLSv1.3 (MTA-STS)',
                  latencyMs: 148,
                  spf: 'pass',
                  dkim: 'pass',
                  dmarc: 'pass',
                },
                ...ten.traces,
              ],
            }
          : ten
      )
    );

    if (isScheduled) {
      notify(`Scheduled delivery for ${draft.scheduledFor}.`);
    } else {
      setPendingUndo({ threadId: newThreadId, draft, secondsLeft: 5 });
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
    const draftThread: EmailThread = {
      id: `thr-draft-${Date.now()}`,
      subject: draft.subject ? `Draft: ${draft.subject}` : 'Draft: (No Subject)',
      folder: 'drafts',
      labels: [],
      isUnread: false,
      isStarred: false,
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
            ? [{ name: draft.to, email: draft.to }]
            : [{ name: '(No recipient)', email: '' }],
          sentAt: new Date().toISOString(),
          displayTime: `Draft saved ${formatNowTime()}`,
          bodyParagraphs: [draft.body],
          attachments: draft.attachments,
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
    notify('Saved to Drafts.');
  };

  const handleInlineReply = (
    threadId: string,
    body: string,
    mode: 'reply' | 'replyAll' | 'forward',
    forwardTo?: string
  ) => {
    const nowDisplay = formatNowTime();
    setThreads((prev) =>
      prev.map((thread) => {
        if (thread.id !== threadId) return thread;
        const lastMsg = thread.messages[thread.messages.length - 1];
        const toList =
          mode === 'forward' && forwardTo
            ? [{ name: forwardTo.split('@')[0], email: forwardTo }]
            : [lastMsg.from];
        return {
          ...thread,
          snippet: body.slice(0, 120),
          updatedAt: nowDisplay,
          messages: [
            ...thread.messages,
            {
              id: `msg-${Date.now()}`,
              from: {
                name: CURRENT_USER.name,
                email: CURRENT_USER.email,
                avatar: CURRENT_USER.avatar,
                title: CURRENT_USER.title,
              },
              to: toList,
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
                messageId: `<${Date.now()}@mx1.acme-corp.com>`,
                returnPath: CURRENT_USER.email,
                sourceIp: '198.51.100.40',
              },
            },
          ],
        };
      })
    );
    notify(mode === 'forward' ? `Forwarded to ${forwardTo}.` : 'Reply sent via TLS 1.3.');
  };

  const handleCreateTaskFromThread = (thread: EmailThread) => {
    const newTask: TaskItem = {
      id: `tsk-${Date.now()}`,
      title: `Follow up: ${thread.subject}`,
      notes: thread.snippet,
      dueDate: '2026-11-30',
      priority: 'normal',
      completed: false,
      linkedThreadId: thread.id,
      linkedSubject: thread.subject,
      assignee: CURRENT_USER.name,
    };
    setTasks((prev) => [newTask, ...prev]);
    notify('Created linked follow-up task.');
  };

  // Admin Handlers
  const appendAudit = (
    ten: Tenant,
    action: string,
    target: string
  ): Tenant['auditLogs'] => [
    {
      id: `aud-${Date.now()}`,
      timestamp: formatUtcTimestamp(),
      actor: CURRENT_USER.email,
      action,
      target,
      ipAddress: '198.51.100.40',
      outcome: 'Success',
    },
    ...ten.auditLogs,
  ];

  const handleAddDomain = (tenantId: string, domainFqdn: string) => {
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const selector = `m${new Date().getFullYear()}k1`;
        const newDomain = {
          id: `dom-${Date.now()}`,
          domain: domainFqdn,
          isPrimary: false,
          status: 'pending' as const,
          mailboxesCount: 0,
          dkimRotationDays: 90,
          addedAt: new Date().toISOString().slice(0, 10),
          records: [
            {
              id: `dns-mx-${Date.now()}`,
              type: 'MX' as const,
              purpose: 'MX' as const,
              host: '@',
              value: 'mx1.meridian-edge.net',
              priority: 10,
              status: 'pending' as const,
            },
            {
              id: `dns-spf-${Date.now()}`,
              type: 'TXT' as const,
              purpose: 'SPF' as const,
              host: '@',
              value: 'v=spf1 include:_spf.meridian-edge.net -all',
              status: 'pending' as const,
            },
            {
              id: `dns-dkim-${Date.now()}`,
              type: 'TXT' as const,
              purpose: 'DKIM' as const,
              host: `${selector}._domainkey`,
              value: 'v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA5wX4...',
              status: 'pending' as const,
            },
            {
              id: `dns-dmarc-${Date.now()}`,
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
    user: Omit<ManagedUser, 'id' | 'lastLogin' | 'quotaUsedGb' | 'aliases'>
  ) => {
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        const created: ManagedUser = {
          ...user,
          id: `usr-${Date.now()}`,
          lastLogin: 'Never (Invite Sent)',
          quotaUsedGb: 0.0,
          aliases: [],
        };
        return {
          ...ten,
          seatsUsed: ten.seatsUsed + 1,
          users: [created, ...ten.users],
          auditLogs: appendAudit(ten, 'MAILBOX_PROVISIONED', `mailbox:${user.email}`),
        };
      })
    );
    notify(`Provisioned mailbox ${user.email}.`);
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
    const newResId = `res-${Date.now()}`;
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
    // 1. Update message trace disposition
    setTenants((prev) =>
      prev.map((ten) => {
        if (ten.id !== tenantId) return ten;
        return {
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

  const handleResetDemo = () => {
    setThreads(INITIAL_THREADS);
    setCustomFolders(INITIAL_CUSTOM_FOLDERS);
    setRules(INITIAL_RULES);
    setSignatures(INITIAL_SIGNATURES);
    setCalendarSources(INITIAL_CALENDAR_SOURCES);
    setCalendarEvents(INITIAL_CALENDAR_EVENTS);
    setContacts(INITIAL_CONTACTS);
    setTasks(INITIAL_TASKS);
    setTenants(INITIAL_TENANTS);
    setActiveTenantId(INITIAL_TENANTS[0].id);
    setActiveFolder('inbox');
    setActiveLabel(null);
    setSelectedThreadId(INITIAL_THREADS[0]?.id ?? null);
    setShowProfileMenu(false);
    notify('Workspace reset to default enterprise dataset.');
  };

  const activeTenant = tenants.find((t) => t.id === activeTenantId) ?? tenants[0];
  const activeTenantName = activeTenant?.name ?? CURRENT_USER.tenantName;
  const activeTenantResources = activeTenant?.resources ?? [];

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Workspace Header — Strictly Clean Enterprise Bar */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-6 px-4 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 z-20">
        {/* Zone 1: Brand Wordmark & Contextual Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSection('mail')}
            className="font-display text-base font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Meridian
          </button>
          <span className="text-slate-300 dark:text-slate-700 select-none" aria-hidden="true">
            /
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
            {activeTenantName}
          </span>
          <span
            className="text-slate-300 dark:text-slate-700 select-none hidden sm:inline"
            aria-hidden="true"
          >
            /
          </span>
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
            {SECTION_META[section].breadcrumb}
          </span>
        </div>

        {/* Zone 2: Primary Action + Account Profile */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenCompose()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PenSquare className="w-3.5 h-3.5" />
            Compose
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className="flex items-center gap-2 p-1 pr-2 rounded-md hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
              aria-label="Account settings and theme"
            >
              <Avatar name={CURRENT_USER.name} src={CURRENT_USER.avatar} size="sm" />
              <span className="hidden md:inline text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                {CURRENT_USER.name}
              </span>
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-64 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg py-2 z-40">
                <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="text-sm font-semibold text-slate-950 dark:text-white">
                    {CURRENT_USER.name}
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {CURRENT_USER.email}
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                    OIDC Passkey Session · Super Admin
                  </div>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDarkMode((prev) => !prev);
                      setShowProfileMenu(false);
                    }}
                    className="w-full flex items-center justify-between px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                      {darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Workspace State
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Frame: Left App Rail + Active Module */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Left Navigation Rail */}
        <nav
          aria-label="Workspace modules"
          className="hidden sm:flex w-[68px] shrink-0 flex-col items-center py-3 gap-1.5 border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70"
        >
          {(Object.keys(SECTION_META) as WorkspaceSection[]).map((key) => {
            const meta = SECTION_META[key];
            const Icon = meta.icon;
            const active = section === key;
            const badge =
              key === 'mail'
                ? unreadInboxCount
                : key === 'tasks'
                  ? openTaskCount
                  : 0;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`relative w-13 py-2 flex flex-col items-center justify-center gap-1 rounded-md transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                    : 'text-slate-600 hover:text-slate-950 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-medium whitespace-nowrap">{meta.label}</span>
                {badge > 0 && (
                  <span className="absolute top-1 right-1.5 text-[10px] font-mono font-semibold tabular-nums text-blue-700 dark:text-blue-300">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Module Viewport */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {section === 'mail' && (
            <MailView
              threads={threads}
              searchIndex={searchIndex}
              customFolders={customFolders}
              labels={labels}
              rules={rules}
              signatures={signatures}
              activeFolder={activeFolder}
              activeLabel={activeLabel}
              selectedThreadId={selectedThreadId}
              onSelectFolder={setActiveFolder}
              onSelectLabel={setActiveLabel}
              onSelectThread={handleSelectThread}
              onToggleStar={handleToggleStar}
              onToggleRead={handleToggleRead}
              onMoveThreads={handleMoveThreads}
              onDeleteThreads={handleDeleteThreads}
              onAddCustomFolder={(name) => {
                if (!customFolders.includes(name)) {
                  setCustomFolders((prev) => [...prev, name]);
                  notify(`Created IMAP folder "${name}".`);
                }
              }}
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
              onUpdateSignature={(sig) =>
                setSignatures((prev) => prev.map((s) => (s.id === sig.id ? sig : s)))
              }
              onRebuildSearchIndex={handleRebuildSearchIndex}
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
              onToggleTask={(taskId) =>
                setTasks((prev) =>
                  prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t))
                )
              }
              onAddTask={(task) => {
                setTasks((prev) => [{ ...task, id: `tsk-${Date.now()}` }, ...prev]);
                notify('Task added.');
              }}
              onDeleteTask={(taskId) => {
                setTasks((prev) => prev.filter((t) => t.id !== taskId));
                notify('Task removed.');
              }}
              onOpenLinkedThread={(threadId) => {
                setSection('mail');
                setActiveFolder('inbox');
                setActiveLabel(null);
                handleSelectThread(threadId);
              }}
            />
          )}

          {section === 'admin' && (
            <AdminConsoleView
              tenants={tenants}
              activeTenantId={activeTenantId}
              calendarEvents={calendarEvents}
              onSelectTenant={setActiveTenantId}
              onAddDomain={handleAddDomain}
              onVerifyDomainDns={handleVerifyDomainDns}
              onProvisionUser={handleProvisionUser}
              onUpdateUserStatus={handleUpdateUserStatus}
              onAddResource={handleAddResource}
              onUpdateResource={handleUpdateResource}
              onDeleteResource={handleDeleteResource}
              onOpenCalendar={() => setSection('calendar')}
              onReleaseQuarantine={handleReleaseQuarantine}
              onPurgeQuarantine={handlePurgeQuarantine}
              onTogglePolicy={handleTogglePolicy}
              onNotify={notify}
            />
          )}

          {section === 'blueprint' && <BlueprintView onNotify={notify} />}
        </div>
      </div>

      {/* Mobile Bottom Module Bar */}
      <nav
        aria-label="Mobile workspace modules"
        className="flex sm:hidden h-14 shrink-0 items-center justify-around border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-1"
      >
        {(Object.keys(SECTION_META) as WorkspaceSection[]).map((key) => {
          const meta = SECTION_META[key];
          const Icon = meta.icon;
          const active = section === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded ${
                active
                  ? 'text-blue-700 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px]">{meta.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Compose Modal */}
      {composeDraft && (
        <ComposeModal
          initialDraft={composeDraft}
          signatures={signatures}
          onClose={() => setComposeDraft(null)}
          onSend={handleSendMessage}
          onSaveDraft={handleSaveDraft}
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

      {/* Standard Notification Toast */}
      {toastMessage && !pendingUndo && (
        <div
          role="status"
          className="fixed bottom-16 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 shadow-lg text-xs"
        >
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
      )}
    </div>
  );
}
