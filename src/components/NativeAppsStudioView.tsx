import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Calendar as CalendarIcon,
  Copy,
  Download,
  FileCode2,
  Flag,
  Folder,
  FolderOpen,
  FolderPlus,
  Forward,
  Inbox,
  KeyRound,
  Laptop,
  Layers,
  Mail,
  MailOpen,
  Menu,
  Monitor,
  Paperclip,
  PenSquare,
  QrCode,
  RefreshCw,
  Reply,
  ReplyAll,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import {
  AuthenticatedMailboxUser,
  CalendarEvent,
  Contact,
  EmailMessage,
  EmailParticipant,
  EmailThread,
  FolderId,
  SystemFolderId,
  ThreadSummaryResult,
} from '../types';
import { fetchThreadSummary } from '../utils/threadSummaryClient';

export interface NativeAppsStudioViewProps {
  currentUser: AuthenticatedMailboxUser;
  threads: EmailThread[];
  contacts: Contact[];
  calendarEvents: CalendarEvent[];
  customFolders: string[];
  brandName: string;
  brandLogoUrl?: string;
  mailboxDomain: string;
  selectedThreadId: string | null;
  onSelectThread: (threadId: string) => void;
  onOpenCompose: (prefill?: {
    to?: string;
    cc?: string;
    subject?: string;
    body?: string;
  }) => void;
  onInlineReply: (
    threadId: string,
    body: string,
    mode: 'reply' | 'replyAll' | 'forward',
    forwardTo?: string,
    requestReadReceipt?: boolean
  ) => void;
  onToggleStar: (threadId: string) => void;
  onToggleFlag: (threadId: string) => void;
  onToggleRead: (threadId: string) => void;
  onMoveThreads: (threadIds: string[], targetFolder: FolderId) => void;
  onDeleteThreads: (threadIds: string[]) => void;
  onAddCustomFolder: (name: string) => void;
  onTriggerSyncNow: () => void;
  onNotify: (message: string) => void;
}

type StudioViewMode = 'windows_express' | 'android_mobile' | 'dual_live' | 'installers_sdk';

type AndroidNavTab = 'mail' | 'calendar' | 'contacts' | 'account';

const WINDOWS_SYSTEM_FOLDERS: Array<{
  id: SystemFolderId;
  label: string;
  oeName: string;
}> = [
  { id: 'inbox', label: 'Inbox', oeName: 'Inbox' },
  { id: 'sent', label: 'Sent', oeName: 'Sent Items' },
  { id: 'drafts', label: 'Drafts', oeName: 'Drafts' },
  { id: 'scheduled', label: 'Outbox / Scheduled', oeName: 'Outbox' },
  { id: 'archive', label: 'Archive', oeName: 'Archive Vault' },
  { id: 'spam', label: 'Junk', oeName: 'Junk E-mail' },
  { id: 'trash', label: 'Trash', oeName: 'Deleted Items' },
  { id: 'starred', label: 'Starred', oeName: 'VIP / Starred' },
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return '2 KB';
  const kb = Math.max(1, Math.round(bytes / 1024));
  if (kb < 1024) return `${kb} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function getMessageBodyText(msg: EmailMessage): string {
  return (msg.bodyParagraphs || []).join('\n\n');
}

function getMessageTime(msg: EmailMessage): string {
  return msg.displayTime || msg.sentAt || '';
}

function getThreadParticipants(thread: EmailThread): EmailParticipant[] {
  const map = new Map<string, EmailParticipant>();
  thread.messages.forEach((m) => {
    if (m.from?.email) {
      map.set(m.from.email.toLowerCase(), m.from);
    }
    (m.to || []).forEach((p) => {
      if (p?.email) {
        map.set(p.email.toLowerCase(), p);
      }
    });
  });
  return Array.from(map.values());
}

function estimateThreadSizeBytes(thread: EmailThread): number {
  const msgBytes = thread.messages.reduce((acc, m) => {
    const bodyLen = getMessageBodyText(m).length * 2 + 1400;
    const attLen = (m.attachments || []).reduce((sum, a) => sum + (a.sizeBytes || 24000), 0);
    return acc + bodyLen + attLen;
  }, 0);
  return Math.max(2048, msgBytes);
}

export const NativeAppsStudioView: React.FC<NativeAppsStudioViewProps> = ({
  currentUser,
  threads,
  contacts,
  calendarEvents,
  customFolders,
  brandName,
  brandLogoUrl,
  mailboxDomain,
  selectedThreadId,
  onSelectThread,
  onOpenCompose,
  onInlineReply,
  onToggleStar,
  onToggleFlag,
  onToggleRead,
  onMoveThreads,
  onDeleteThreads,
  onAddCustomFolder,
  onTriggerSyncNow,
  onNotify,
}) => {
  const effectiveDomain = useMemo(() => {
    if (mailboxDomain && mailboxDomain.trim()) return mailboxDomain.trim().toLowerCase();
    const parts = (currentUser.email || '').split('@');
    return (parts[1] || 'alphanova.mail').toLowerCase();
  }, [mailboxDomain, currentUser.email]);

  const effectiveBrand = brandName?.trim() || 'AlphaNova Mail';

  // Top mode selector
  const [viewMode, setViewMode] = useState<StudioViewMode>('windows_express');

  // Windows Outlook Express state
  const [winFolder, setWinFolder] = useState<FolderId>('inbox');
  const [winSearchQuery, setWinSearchQuery] = useState('');
  const [showWinFindBar, setShowWinFindBar] = useState(false);
  const [winFilterMode, setWinFilterMode] = useState<'all' | 'unread' | 'attachments' | 'flagged'>('all');
  const [activeWinMenu, setActiveWinMenu] = useState<
    'file' | 'edit' | 'view' | 'tools' | 'message' | 'help' | null
  >(null);
  const [showWinAccountModal, setShowWinAccountModal] = useState(false);
  const [showWinHeadersModal, setShowWinHeadersModal] = useState(false);
  const [winQuickReply, setWinQuickReply] = useState('');
  const [isWinSyncing, setIsWinSyncing] = useState(false);
  const [newWinFolderName, setNewWinFolderName] = useState('');
  const [showNewWinFolderInput, setShowNewWinFolderInput] = useState(false);

  // Android Native App state
  const [androidTab, setAndroidTab] = useState<AndroidNavTab>('mail');
  const [androidFolder, setAndroidFolder] = useState<FolderId>('inbox');
  const [androidDrawerOpen, setAndroidDrawerOpen] = useState(false);
  const [androidSearch, setAndroidSearch] = useState('');
  const [androidChip, setAndroidChip] = useState<'all' | 'unread' | 'starred' | 'attachments'>('all');
  const [androidOpenThreadId, setAndroidOpenThreadId] = useState<string | null>(null);
  const [androidReplyText, setAndroidReplyText] = useState('');
  const [showAndroidComposeSheet, setShowAndroidComposeSheet] = useState(false);
  const [androidComposeTo, setAndroidComposeTo] = useState('');
  const [androidComposeSubject, setAndroidComposeSubject] = useState('');
  const [androidComposeBody, setAndroidComposeBody] = useState('');

  // Shared AI Thread Summary cache
  const [summariesByThreadId, setSummariesByThreadId] = useState<Record<string, ThreadSummaryResult>>({});
  const [summarizingThreadId, setSummarizingThreadId] = useState<string | null>(null);

  // Filter threads for Windows Outlook Express
  const winFolderThreads = useMemo(() => {
    return threads.filter((t) => {
      if (winFolder === 'starred') {
        if (!t.isStarred || t.folder === 'trash' || t.folder === 'spam') return false;
      } else if (t.folder !== winFolder) {
        return false;
      }
      if (winFilterMode === 'unread' && !t.isUnread) return false;
      if (winFilterMode === 'flagged' && !t.isFlagged && !t.isStarred) return false;
      if (
        winFilterMode === 'attachments' &&
        !t.messages.some((m) => (m.attachments?.length || 0) > 0)
      ) {
        return false;
      }
      if (winSearchQuery.trim()) {
        const q = winSearchQuery.toLowerCase();
        const participants = getThreadParticipants(t);
        const matchSubject = t.subject.toLowerCase().includes(q);
        const matchParticipant = participants.some(
          (p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
        );
        const matchBody = t.messages.some((m) =>
          getMessageBodyText(m).toLowerCase().includes(q)
        );
        if (!matchSubject && !matchParticipant && !matchBody) return false;
      }
      return true;
    });
  }, [threads, winFolder, winFilterMode, winSearchQuery]);

  const activeWinThread = useMemo(() => {
    if (selectedThreadId) {
      const found = winFolderThreads.find((t) => t.id === selectedThreadId);
      if (found) return found;
    }
    return winFolderThreads[0] || null;
  }, [winFolderThreads, selectedThreadId]);

  // Filter threads for Android Native Client
  const androidThreads = useMemo(() => {
    return threads.filter((t) => {
      if (androidFolder === 'starred') {
        if (!t.isStarred || t.folder === 'trash' || t.folder === 'spam') return false;
      } else if (t.folder !== androidFolder) {
        return false;
      }
      if (androidChip === 'unread' && !t.isUnread) return false;
      if (androidChip === 'starred' && !t.isStarred) return false;
      if (
        androidChip === 'attachments' &&
        !t.messages.some((m) => (m.attachments?.length || 0) > 0)
      ) {
        return false;
      }
      if (androidSearch.trim()) {
        const q = androidSearch.toLowerCase();
        const participants = getThreadParticipants(t);
        const matchSubject = t.subject.toLowerCase().includes(q);
        const matchParticipant = participants.some(
          (p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
        );
        const matchSnippet = t.snippet.toLowerCase().includes(q);
        if (!matchSubject && !matchParticipant && !matchSnippet) return false;
      }
      return true;
    });
  }, [threads, androidFolder, androidChip, androidSearch]);

  const activeAndroidThread = useMemo(() => {
    if (!androidOpenThreadId) return null;
    return threads.find((t) => t.id === androidOpenThreadId) || null;
  }, [threads, androidOpenThreadId]);

  // Folder counts helper
  const folderCounts = useMemo(() => {
    const counts: Record<string, { total: number; unread: number }> = {};
    WINDOWS_SYSTEM_FOLDERS.forEach((f) => {
      counts[f.id] = { total: 0, unread: 0 };
    });
    customFolders.forEach((cf) => {
      counts[cf] = { total: 0, unread: 0 };
    });

    threads.forEach((t) => {
      if (!counts[t.folder]) {
        counts[t.folder] = { total: 0, unread: 0 };
      }
      counts[t.folder].total += 1;
      if (t.isUnread) counts[t.folder].unread += 1;
      if (t.isStarred && t.folder !== 'trash' && t.folder !== 'spam') {
        counts.starred.total += 1;
        if (t.isUnread) counts.starred.unread += 1;
      }
    });
    return counts;
  }, [threads, customFolders]);

  // Trigger Send/Receive in Windows Express / Android
  const handleSendReceiveSync = () => {
    setIsWinSyncing(true);
    onTriggerSyncNow();
    window.setTimeout(() => {
      setIsWinSyncing(false);
      onNotify(
        `Send/Receive complete on imaps://mx1.${effectiveDomain}:993 — All folders synchronized.`
      );
    }, 650);
  };

  // Run AI Thread Summary inside Windows Express or Android Native App
  const handleSummarizeThread = async (thread: EmailThread) => {
    if (!thread || summarizingThreadId === thread.id) return;
    setSummarizingThreadId(thread.id);
    try {
      const result = await fetchThreadSummary(thread);
      setSummariesByThreadId((prev) => ({ ...prev, [thread.id]: result }));
      onNotify(`AI Thread Summary generated via ${result.engineName || result.model}.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to summarize thread right now.'
      );
    } finally {
      setSummarizingThreadId(null);
    }
  };

  // Send quick reply from Windows Express Reading Pane
  const handleSendWinQuickReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWinThread || !winQuickReply.trim()) return;
    onInlineReply(activeWinThread.id, winQuickReply.trim(), 'replyAll');
    setWinQuickReply('');
    onNotify(`Sent reply from ${effectiveBrand} Express (Windows Native Client).`);
  };

  // Send quick reply from Android Native Reader
  const handleSendAndroidQuickReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAndroidThread || !androidReplyText.trim()) return;
    onInlineReply(activeAndroidThread.id, androidReplyText.trim(), 'replyAll');
    setAndroidReplyText('');
    onNotify(`Sent reply from ${effectiveBrand} for Android.`);
  };

  // Download file helper
  const downloadTextArtifact = (filename: string, content: string, mimeType = 'text/plain') => {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${filename} for ${currentUser.email}.`);
  };

  // Artifact generators tailored to current user & domain
  const generateWindowsRegistryProfile = () => {
    return `Windows Registry Editor Version 5.00
; ${effectiveBrand} Express — Windows Native Mail & Outlook Express Account Provisioning
; Generated for: ${currentUser.name} <${currentUser.email}>
; Domain: ${effectiveDomain}

[HKEY_CURRENT_USER\\Software\\Microsoft\\Internet Account Manager\\Accounts\\AlphaNova_${effectiveDomain.replace(/[^a-zA-Z0-9]/g, '_')}]
"Account Name"="${effectiveBrand} (${currentUser.email})"
"Connection Type"=dword:00000000
"IMAP Server"="mx1.${effectiveDomain}"
"IMAP Port"=dword:000003e1
"IMAP Secure Connection"=dword:00000001
"IMAP User Name"="${currentUser.email}"
"IMAP Root Folder"=""
"IMAP Polling"=dword:00000001
"SMTP Server"="smtp.${effectiveDomain}"
"SMTP Port"=dword:0000024b
"SMTP Secure Connection"=dword:00000001
"SMTP Display Name"="${currentUser.name}"
"SMTP Email Address"="${currentUser.email}"
"SMTP User Name"="${currentUser.email}"
"SMTP Use Sicily"=dword:00000002
`;
  };

  const generateAutoconfigXml = () => {
    return `<?xml version="1.0" encoding="UTF-8"?>
<clientConfig version="1.1">
  <emailProvider id="${effectiveDomain}">
    <domain>${effectiveDomain}</domain>
    <displayName>${effectiveBrand} Enterprise Mail</displayName>
    <displayShortName>${effectiveBrand}</displayShortName>
    <incomingServer type="imap">
      <hostname>mx1.${effectiveDomain}</hostname>
      <port>993</port>
      <socketType>SSL</socketType>
      <authentication>OAuth2</authentication>
      <authentication>password-cleartext</authentication>
      <username>${currentUser.email}</username>
    </incomingServer>
    <outgoingServer type="smtp">
      <hostname>smtp.${effectiveDomain}</hostname>
      <port>587</port>
      <socketType>STARTTLS</socketType>
      <authentication>OAuth2</authentication>
      <authentication>password-cleartext</authentication>
      <username>${currentUser.email}</username>
    </outgoingServer>
  </emailProvider>
</clientConfig>`;
  };

  const generateWindowsElectronNativePackager = () => {
    return `# ${effectiveBrand} Express for Windows (WinUI 3 / Electron Native Desktop Shell)
# Auto-configured for Tenant Domain: ${effectiveDomain}
# End-User Mailbox: ${currentUser.email}

$ErrorActionPreference = "Stop"
Write-Host "Building ${effectiveBrand} Express Windows Native Desktop Client..." -ForegroundColor Cyan

$AppDir = Join-Path $PSScriptRoot "AlphaNovaExpress-Win64"
New-Item -ItemType Directory -Force -Path $AppDir | Out-Null

$PackageJson = @'
{
  "name": "alphanova-express-windows",
  "productName": "${effectiveBrand} Express",
  "version": "6.5.0",
  "description": "Outlook Express Classic Native Windows Email Client for ${effectiveBrand}",
  "main": "main.js",
  "scripts": {
    "start": "electron .",
    "dist:msi": "electron-builder --win msi nsis --x64"
  },
  "dependencies": {
    "imapflow": "^1.0.162",
    "nodemailer": "^6.9.15",
    "keytar": "^7.9.0"
  }
}
'@
Set-Content -Path (Join-Path $AppDir "package.json") -Value $PackageJson -Encoding UTF8

$MainJs = @'
const { app, BrowserWindow, Menu, Tray, ipcMain } = require("electron");

function createOutlookExpressWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: "${effectiveBrand} Express - ${currentUser.email}",
    backgroundColor: "#d4d0c8",
    autoHideMenuBar: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: true
    }
  });

  // Connects to ${effectiveBrand} Enterprise Mail Cluster with Windows Native Outlook Express mode
  win.loadURL("${window.location.origin}/?client=windows-express&user=${encodeURIComponent(currentUser.email)}");
}

app.whenReady().then(createOutlookExpressWindow);
'@
Set-Content -Path (Join-Path $AppDir "main.js") -Value $MainJs -Encoding UTF8

Write-Host "Created Windows Native Desktop source bundle in $AppDir" -ForegroundColor Green
Write-Host "Run 'npm install && npm run dist:msi' to produce the signed Windows .MSI installer." -ForegroundColor Yellow
`;
  };

  const generateAndroidKotlinProject = () => {
    return `// ============================================================================
// ${effectiveBrand} for Android — Native Kotlin + Jetpack Compose (Material 3)
// Package: com.alphanova.mail.android
// Pre-provisioned Domain: ${effectiveDomain} (${currentUser.email})
// Supports: JMAP (RFC 8621) + IMAP4rev2 IDLE Push + SMTP Submission + AI Summarize
// ============================================================================

package com.alphanova.mail.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

data class AccountConfig(
    val displayName: String = "${currentUser.name}",
    val emailAddress: String = "${currentUser.email}",
    val domain: String = "${effectiveDomain}",
    val brandName: String = "${effectiveBrand}",
    val imapHost: String = "mx1.${effectiveDomain}",
    val imapPort: Int = 993,
    val smtpHost: String = "smtp.${effectiveDomain}",
    val smtpPort: Int = 587,
    val jmapSessionUrl: String = "https://mail.${effectiveDomain}/.well-known/jmap"
)

data class MobileMailThread(
    val id: String,
    val sender: String,
    val subject: String,
    val snippet: String,
    val timestamp: String,
    val unread: Boolean,
    val starred: Boolean
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val config = AccountConfig()
        setContent {
            MaterialTheme {
                AlphaNovaAndroidApp(config = config)
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AlphaNovaAndroidApp(config: AccountConfig) {
    var selectedFolder by remember { mutableStateOf("INBOX") }
    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(text = config.brandName, style = MaterialTheme.typography.titleMedium)
                        Text(
                            text = "\${config.emailAddress} • IMAPS 993 TLS 1.3",
                            style = MaterialTheme.typography.labelSmall
                        )
                    }
                }
            )
        },
        floatingActionButton = {
            ExtendedFloatingActionButton(
                onClick = { /* Open Material 3 Compose Sheet */ }
            ) {
                Text("Compose")
            }
        }
    ) { innerPadding ->
        Column(modifier = Modifier.padding(innerPadding).fillMaxSize()) {
            Text(
                text = "Connected to \${config.imapHost}:\${config.imapPort} (IDLE Push Active)",
                modifier = Modifier.padding(16.dp),
                style = MaterialTheme.typography.bodySmall
            )
        }
    }
}
`;
  };

  const generateAndroidMdmPayload = () => {
    return JSON.stringify(
      {
        schema: 'com.alphanova.mail.android.managed_configuration.v2',
        brandName: effectiveBrand,
        tenantDomain: effectiveDomain,
        userIdentity: {
          name: currentUser.name,
          email: currentUser.email,
          role: currentUser.role,
          department: currentUser.department,
        },
        protocols: {
          imap: {
            host: `mx1.${effectiveDomain}`,
            port: 993,
            tls: 'TLSv1.3',
            idlePush: true,
            auth: 'XOAUTH2_OR_APP_TOKEN',
          },
          smtp: {
            host: `smtp.${effectiveDomain}`,
            port: 587,
            tls: 'STARTTLS_STRICT',
          },
          jmap: {
            endpoint: `https://mail.${effectiveDomain}/jmap/`,
            webPushVapid: true,
          },
          caldavCarddav: {
            endpoint: `https://dav.${effectiveDomain}/principals/${currentUser.email}/`,
          },
        },
        securityPolicies: {
          requireBiometricUnlock: true,
          enforceTls13: true,
          verifySpfDkimDmarc: true,
        },
      },
      null,
      2
    );
  };

  // ============================================================================
  // RENDER HELPERS: WINDOWS OUTLOOK EXPRESS NATIVE CLIENT
  // ============================================================================
  const renderWindowsOutlookExpressClient = () => {
    const activeSummary = activeWinThread ? summariesByThreadId[activeWinThread.id] : null;
    const latestMessage =
      activeWinThread && activeWinThread.messages.length > 0
        ? activeWinThread.messages[activeWinThread.messages.length - 1]
        : null;
    const currentFolderMeta =
      WINDOWS_SYSTEM_FOLDERS.find((f) => f.id === winFolder) || {
        id: winFolder,
        label: String(winFolder),
        oeName: String(winFolder),
      };
    const currentStats = folderCounts[winFolder] || { total: 0, unread: 0 };

    return (
      <div
        onClick={() => {
          if (activeWinMenu) setActiveWinMenu(null);
        }}
        className="flex-1 flex flex-col min-h-0 rounded-xl border-2 border-slate-400 dark:border-slate-700 bg-[#ece9d8] dark:bg-slate-900 shadow-2xl overflow-hidden select-none"
      >
        {/* 1. Classic Windows Native Window Title Bar */}
        <div className="h-8 px-2.5 bg-gradient-to-r from-[#0a246a] via-[#1d4ed8] to-[#3b82f6] dark:from-blue-950 dark:via-blue-900 dark:to-indigo-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {brandLogoUrl ? (
              <img
                src={brandLogoUrl}
                alt={effectiveBrand}
                className="w-4 h-4 rounded-xs object-contain bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-4 h-4 rounded-xs bg-white/20 border border-white/40 flex items-center justify-center shrink-0">
                <Mail className="w-3 h-3 text-white" />
              </div>
            )}
            <span className="text-xs font-bold tracking-tight truncate">
              {effectiveBrand} Express — [{currentFolderMeta.oeName}] — {currentUser.email}
            </span>
            <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/15 text-[10px] font-mono">
              Win32 / WinUI Native IMAP4rev2
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowWinAccountModal(true)}
              title="Open Internet Accounts Properties (IMAP/SMTP Server Configuration)"
              className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[10px] font-semibold text-white transition-colors cursor-pointer"
            >
              Server Config (993/587)
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextArtifact(
                  `${effectiveBrand.toLowerCase().replace(/\s+/g, '-')}-outlook-express.reg`,
                  generateWindowsRegistryProfile()
                )
              }
              title="Download Windows Registry (.reg) Outlook Express Account Setup"
              className="px-2 py-0.5 rounded bg-emerald-500/30 hover:bg-emerald-500/40 border border-emerald-300/40 text-[10px] font-semibold text-white flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Download className="w-2.5 h-2.5" />
              <span>.REG Profile</span>
            </button>
          </div>
        </div>

        {/* 2. Classic Windows Native Menu Bar (File | Edit | View | Tools | Message | Help) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative h-7 px-2 bg-[#f5f4ee] dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 flex items-center justify-between text-xs text-slate-900 dark:text-slate-100 shrink-0"
        >
          <div className="flex items-center gap-0.5">
            {(
              [
                { id: 'file', label: 'File' },
                { id: 'edit', label: 'Edit' },
                { id: 'view', label: 'View' },
                { id: 'tools', label: 'Tools' },
                { id: 'message', label: 'Message' },
                { id: 'help', label: 'Help' },
              ] as const
            ).map((menu) => (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setActiveWinMenu((prev) => (prev === menu.id ? null : menu.id))
                  }
                  className={`px-2.5 py-1 rounded-xs text-xs font-medium transition-colors cursor-pointer ${
                    activeWinMenu === menu.id
                      ? 'bg-blue-700 text-white'
                      : 'hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <span className="underline">{menu.label[0]}</span>
                  {menu.label.slice(1)}
                </button>

                {activeWinMenu === menu.id && (
                  <div className="absolute left-0 top-full mt-0.5 w-60 rounded-sm border border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-900 shadow-xl py-1 z-50 text-xs text-slate-900 dark:text-slate-100">
                    {menu.id === 'file' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            onOpenCompose();
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>New Mail Message</span>
                          <span className="text-[10px] font-mono opacity-75">Ctrl+N</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            setShowNewWinFolderInput(true);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>New IMAP Folder...</span>
                          <span className="text-[10px] font-mono opacity-75">Ctrl+Shift+E</span>
                        </button>
                        <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            downloadTextArtifact(
                              `autoconfig-${effectiveDomain}.xml`,
                              generateAutoconfigXml(),
                              'application/xml'
                            );
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          Export Autoconfig XML...
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            window.print();
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>Print Message...</span>
                          <span className="text-[10px] font-mono opacity-75">Ctrl+P</span>
                        </button>
                      </>
                    )}

                    {menu.id === 'edit' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            if (activeWinThread) {
                              onToggleRead(activeWinThread.id);
                            }
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>Mark as Read / Unread</span>
                          <span className="text-[10px] font-mono opacity-75">Ctrl+Q</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            setShowWinFindBar((prev) => !prev);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>Find Message in Folder...</span>
                          <span className="text-[10px] font-mono opacity-75">Ctrl+Shift+F</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            if (activeWinThread) {
                              onDeleteThreads([activeWinThread.id]);
                            }
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>Delete Selected Message</span>
                          <span className="text-[10px] font-mono opacity-75">Del</span>
                        </button>
                      </>
                    )}

                    {menu.id === 'view' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            setWinFilterMode('all');
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          Show All Messages
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            setWinFilterMode('unread');
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          Show Unread Messages Only
                        </button>
                        <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            setShowWinHeadersModal(true);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>Message Source &amp; RFC Headers</span>
                          <span className="text-[10px] font-mono opacity-75">Ctrl+F3</span>
                        </button>
                      </>
                    )}

                    {menu.id === 'tools' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            handleSendReceiveSync();
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>Send and Receive All</span>
                          <span className="text-[10px] font-mono opacity-75">F5</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            if (activeWinThread) {
                              void handleSummarizeThread(activeWinThread);
                            }
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          AI Summarize Current Message
                        </button>
                        <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            setShowWinAccountModal(true);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          Accounts &amp; IMAP/SMTP Properties...
                        </button>
                      </>
                    )}

                    {menu.id === 'message' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            onOpenCompose();
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          New Message...
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            if (activeWinThread && latestMessage) {
                              onOpenCompose({
                                to: latestMessage.from.email,
                                subject: activeWinThread.subject.startsWith('Re:')
                                  ? activeWinThread.subject
                                  : `Re: ${activeWinThread.subject}`,
                              });
                            }
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white flex items-center justify-between cursor-pointer"
                        >
                          <span>Reply to Sender</span>
                          <span className="text-[10px] font-mono opacity-75">Ctrl+R</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            if (activeWinThread) {
                              onToggleFlag(activeWinThread.id);
                            }
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          Flag Message
                        </button>
                      </>
                    )}

                    {menu.id === 'help' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            setShowWinAccountModal(true);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          About {effectiveBrand} Express v6.5
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveWinMenu(null);
                            setViewMode('installers_sdk');
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-blue-700 hover:text-white cursor-pointer"
                        >
                          Download Native Windows .MSI Packager
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              imaps://mx1.{effectiveDomain}:993
            </span>
          </div>
        </div>

        {/* 3. Classic Outlook Express Tactile Toolbar */}
        <div className="px-2 py-1.5 bg-[#f5f4ee] dark:bg-slate-800/95 border-b border-slate-300 dark:border-slate-700 flex flex-wrap items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onOpenCompose()}
            title="Create a new mail message (Ctrl+N)"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all cursor-pointer"
          >
            <PenSquare className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <span className="text-[10px] font-semibold mt-0.5">Create Mail</span>
          </button>

          <div className="h-7 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          <button
            type="button"
            disabled={!activeWinThread}
            onClick={() => {
              if (!activeWinThread || !latestMessage) return;
              onOpenCompose({
                to: latestMessage.from.email,
                subject: activeWinThread.subject.startsWith('Re:')
                  ? activeWinThread.subject
                  : `Re: ${activeWinThread.subject}`,
              });
            }}
            title="Reply to Sender (Ctrl+R)"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-40 transition-all cursor-pointer"
          >
            <Reply className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <span className="text-[10px] font-semibold mt-0.5">Reply</span>
          </button>

          <button
            type="button"
            disabled={!activeWinThread}
            onClick={() => {
              if (!activeWinThread || !latestMessage) return;
              const participants = getThreadParticipants(activeWinThread);
              const allEmails = participants
                .map((p) => p.email)
                .filter((email) => email.toLowerCase() !== currentUser.email.toLowerCase())
                .join(', ');
              onOpenCompose({
                to: allEmails || latestMessage.from.email,
                subject: activeWinThread.subject.startsWith('Re:')
                  ? activeWinThread.subject
                  : `Re: ${activeWinThread.subject}`,
              });
            }}
            title="Reply to All Recipients"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-40 transition-all cursor-pointer"
          >
            <ReplyAll className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <span className="text-[10px] font-semibold mt-0.5">Reply All</span>
          </button>

          <button
            type="button"
            disabled={!activeWinThread}
            onClick={() => {
              if (!activeWinThread || !latestMessage) return;
              onOpenCompose({
                subject: activeWinThread.subject.startsWith('Fwd:')
                  ? activeWinThread.subject
                  : `Fwd: ${activeWinThread.subject}`,
                body: `\n\n----- Original Message -----\nFrom: ${latestMessage.from.name} <${latestMessage.from.email}>\nSubject: ${activeWinThread.subject}\n\n${getMessageBodyText(latestMessage)}`,
              });
            }}
            title="Forward Selected Message"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-40 transition-all cursor-pointer"
          >
            <Forward className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <span className="text-[10px] font-semibold mt-0.5">Forward</span>
          </button>

          <div className="h-7 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          <button
            type="button"
            onClick={handleSendReceiveSync}
            title="Send and Receive All Messages (F5)"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 transition-all cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 text-emerald-700 dark:text-emerald-400 ${
                isWinSyncing ? 'animate-spin' : ''
              }`}
            />
            <span className="text-[10px] font-semibold mt-0.5">Send/Recv</span>
          </button>

          <button
            type="button"
            disabled={!activeWinThread}
            onClick={() => {
              if (!activeWinThread) return;
              onMoveThreads([activeWinThread.id], 'archive');
              onNotify(`Moved "${activeWinThread.subject}" to Archive Vault.`);
            }}
            title="Move Selected Message to Archive Vault"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-40 transition-all cursor-pointer"
          >
            <Archive className="w-4 h-4 text-amber-700 dark:text-amber-400" />
            <span className="text-[10px] font-semibold mt-0.5">Archive</span>
          </button>

          <button
            type="button"
            disabled={!activeWinThread}
            onClick={() => {
              if (!activeWinThread) return;
              onDeleteThreads([activeWinThread.id]);
            }}
            title="Delete Selected Message"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-40 transition-all cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-700 dark:text-rose-400" />
            <span className="text-[10px] font-semibold mt-0.5">Delete</span>
          </button>

          <div className="h-7 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

          <button
            type="button"
            onClick={() => setShowWinFindBar((prev) => !prev)}
            title="Find Message in Folder"
            className={`flex flex-col items-center justify-center px-2.5 py-1 rounded border transition-all cursor-pointer ${
              showWinFindBar
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300'
                : 'border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100'
            }`}
          >
            <Search className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <span className="text-[10px] font-semibold mt-0.5">Find</span>
          </button>

          <button
            type="button"
            disabled={!activeWinThread}
            onClick={() => setShowWinHeadersModal(true)}
            title="Inspect RFC 5322 Headers & SPF/DKIM/DMARC Properties"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-slate-400 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 disabled:opacity-40 transition-all cursor-pointer"
          >
            <FileCode2 className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            <span className="text-[10px] font-semibold mt-0.5">Headers</span>
          </button>

          <button
            type="button"
            disabled={!activeWinThread}
            onClick={() => {
              if (activeWinThread) {
                void handleSummarizeThread(activeWinThread);
              }
            }}
            title="Generate AI Thread Summary using Configured AI Engine"
            className="flex flex-col items-center justify-center px-2.5 py-1 rounded border border-transparent hover:border-violet-400 dark:hover:border-violet-600 hover:bg-violet-50 dark:hover:bg-violet-950/60 text-slate-900 dark:text-slate-100 disabled:opacity-40 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-violet-700 dark:text-violet-400" />
            <span className="text-[10px] font-semibold mt-0.5">AI Summary</span>
          </button>

          {/* Right side quick filter pills */}
          <div className="ml-auto flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unread', label: 'Unread' },
                { id: 'attachments', label: 'Files' },
                { id: 'flagged', label: 'Flagged' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setWinFilterMode(f.id)}
                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  winFilterMode === f.id
                    ? 'bg-blue-700 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Find Bar */}
        {showWinFindBar && (
          <div className="px-3 py-1.5 bg-[#e4e1d0] dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 flex items-center gap-2 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Look for:
            </span>
            <input
              type="text"
              value={winSearchQuery}
              onChange={(e) => setWinSearchQuery(e.target.value)}
              placeholder={`Search messages in ${currentFolderMeta.oeName} (sender, subject, body)...`}
              className="flex-1 max-w-md px-2.5 py-1 rounded-xs border border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs text-slate-950 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
            {winSearchQuery && (
              <button
                type="button"
                onClick={() => setWinSearchQuery('')}
                className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        )}

        {/* 4. Classic Outlook Express Main 3-Pane Split Workspace */}
        <div className="flex-1 flex min-h-0 overflow-hidden bg-[#d4d0c8] dark:bg-slate-950 p-1 gap-1">
          {/* LEFT PANE: Folders Tree (Upper) + Quick Contacts / Address Book (Lower) */}
          <div className="w-56 sm:w-60 flex flex-col gap-1 shrink-0 min-h-0">
            {/* Upper: Folder Tree */}
            <div className="flex-1 flex flex-col min-h-0 border border-slate-400 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-2.5 py-1 bg-[#e4e1d0] dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  Folders
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewWinFolderInput((prev) => !prev)}
                  title="Create New IMAP Folder"
                  className="p-0.5 rounded hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>

              {showNewWinFolderInput && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newWinFolderName.trim()) {
                      onAddCustomFolder(newWinFolderName.trim());
                      setNewWinFolderName('');
                      setShowNewWinFolderInput(false);
                    }
                  }}
                  className="p-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-1"
                >
                  <input
                    type="text"
                    value={newWinFolderName}
                    onChange={(e) => setNewWinFolderName(e.target.value)}
                    placeholder="New folder name..."
                    className="flex-1 min-w-0 px-2 py-0.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="px-2 py-0.5 rounded bg-blue-700 text-white text-[10px] font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                </form>
              )}

              <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 text-xs">
                <div className="flex items-center gap-1.5 px-1.5 py-1 font-bold text-slate-900 dark:text-white">
                  <Monitor className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span className="truncate">{effectiveBrand} Express</span>
                </div>

                <div className="pl-2 space-y-0.5">
                  <div className="flex items-center gap-1.5 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    <FolderOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="truncate">IMAP ({effectiveDomain})</span>
                  </div>

                  <div className="pl-3 space-y-0.5">
                    {WINDOWS_SYSTEM_FOLDERS.map((folder) => {
                      const active = winFolder === folder.id;
                      const stat = folderCounts[folder.id] || { total: 0, unread: 0 };
                      return (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => setWinFolder(folder.id)}
                          className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-xs text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0a246a] dark:bg-blue-700 text-white font-bold'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            {active ? (
                              <FolderOpen className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            ) : (
                              <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            )}
                            <span className="truncate">{folder.oeName}</span>
                          </span>
                          {stat.unread > 0 ? (
                            <span
                              className={`text-[10px] font-mono font-bold ${
                                active ? 'text-amber-200' : 'text-blue-700 dark:text-blue-400'
                              }`}
                            >
                              ({stat.unread})
                            </span>
                          ) : stat.total > 0 ? (
                            <span
                              className={`text-[10px] font-mono ${
                                active ? 'text-white/80' : 'text-slate-400'
                              }`}
                            >
                              [{stat.total}]
                            </span>
                          ) : null}
                        </button>
                      );
                    })}

                    {customFolders.map((cf) => {
                      const active = winFolder === cf;
                      const stat = folderCounts[cf] || { total: 0, unread: 0 };
                      return (
                        <button
                          key={cf}
                          type="button"
                          onClick={() => setWinFolder(cf)}
                          className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-xs text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0a246a] dark:bg-blue-700 text-white font-bold'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span className="truncate">{cf}</span>
                          </span>
                          {stat.total > 0 && (
                            <span className="text-[10px] font-mono opacity-80">
                              ({stat.total})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Lower: Classic Outlook Express Contacts / Address Book Pane */}
            <div className="h-44 flex flex-col border border-slate-400 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shrink-0">
              <div className="px-2.5 py-1 bg-[#e4e1d0] dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                  <Users className="w-3 h-3 text-blue-700 dark:text-blue-400" />
                  <span>Contacts ({contacts.length})</span>
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Click to Mail</span>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {contacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onOpenCompose({ to: c.email })}
                    title={`Compose mail to ${c.name} <${c.email}>`}
                    className="w-full px-2.5 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {c.name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {c.email}
                      </div>
                    </div>
                    <Mail className="w-3 h-3 text-blue-600 dark:text-blue-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT PANE: Upper Message List Table + Lower Message Reading Pane */}
          <div className="flex-1 flex flex-col gap-1 min-w-0 min-h-0">
            {/* Folder Banner Header (Classic Outlook Express Blue Banner) */}
            <div className="h-7 px-3 bg-gradient-to-r from-[#5a7edc] to-[#8eb2f0] dark:from-slate-800 dark:to-slate-900 border border-slate-400 dark:border-slate-700 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Inbox className="w-3.5 h-3.5" />
                <span>{currentFolderMeta.oeName}</span>
              </div>
              <div className="text-[11px] font-mono">
                {winFolderThreads.length} message(s) shown · {currentStats.unread} unread
              </div>
            </div>

            {/* UPPER RIGHT: Classic Outlook Express Message List Grid */}
            <div className="h-52 sm:h-60 flex flex-col border border-slate-400 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shrink-0">
              {/* Table Header */}
              <div className="grid grid-cols-12 px-2 py-1 bg-[#e4e1d0] dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 shrink-0">
                <div className="col-span-1 flex items-center gap-1.5">
                  <span title="Priority">!</span>
                  <Paperclip className="w-3 h-3" />
                  <Flag className="w-3 h-3" />
                </div>
                <div className="col-span-3 truncate pr-2 border-l border-slate-300 dark:border-slate-700 pl-2">
                  From
                </div>
                <div className="col-span-5 truncate pr-2 border-l border-slate-300 dark:border-slate-700 pl-2">
                  Subject
                </div>
                <div className="col-span-2 truncate pr-2 border-l border-slate-300 dark:border-slate-700 pl-2">
                  Received
                </div>
                <div className="col-span-1 text-right border-l border-slate-300 dark:border-slate-700 pl-1">
                  Size
                </div>
              </div>

              {/* Message Rows */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {winFolderThreads.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-4 text-xs text-slate-500 dark:text-slate-400">
                    <MailOpen className="w-6 h-6 mb-1 opacity-50" />
                    <span>There are no items to show in this view of "{currentFolderMeta.oeName}".</span>
                  </div>
                ) : (
                  winFolderThreads.map((thread) => {
                    const isSelected = activeWinThread?.id === thread.id;
                    const lastMsg = thread.messages[thread.messages.length - 1];
                    const hasAttachment = thread.messages.some(
                      (m) => (m.attachments?.length || 0) > 0
                    );
                    const sizeStr = formatBytes(estimateThreadSizeBytes(thread));

                    return (
                      <div
                        key={thread.id}
                        onClick={() => onSelectThread(thread.id)}
                        className={`grid grid-cols-12 items-center px-2 py-1 text-xs cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#0a246a] dark:bg-blue-700 text-white'
                            : thread.isUnread
                              ? 'bg-blue-50/40 dark:bg-slate-900 font-bold text-slate-950 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {/* Icons cell: Priority + Attachment + Flag + Envelope */}
                        <div className="col-span-1 flex items-center gap-1">
                          <span
                            className={`text-[11px] font-bold w-2.5 ${
                              thread.importance === 'high'
                                ? isSelected
                                  ? 'text-rose-200'
                                  : 'text-rose-600 dark:text-rose-400'
                                : 'opacity-0'
                            }`}
                          >
                            !
                          </span>
                          {hasAttachment ? (
                            <Paperclip className="w-3 h-3 shrink-0 opacity-85" />
                          ) : (
                            <span className="w-3" />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFlag(thread.id);
                            }}
                            title="Toggle Flag"
                            className="cursor-pointer"
                          >
                            <Flag
                              className={`w-3 h-3 ${
                                thread.isFlagged || thread.isStarred
                                  ? isSelected
                                    ? 'text-amber-300 fill-amber-300'
                                    : 'text-rose-600 fill-rose-600'
                                  : 'opacity-25'
                              }`}
                            />
                          </button>
                          {thread.isUnread ? (
                            <Mail className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                          ) : (
                            <MailOpen className="w-3.5 h-3.5 shrink-0 opacity-60" />
                          )}
                        </div>

                        {/* From */}
                        <div className="col-span-3 truncate pr-2 pl-2">
                          {lastMsg?.from.name || 'Unknown'}
                        </div>

                        {/* Subject */}
                        <div className="col-span-5 truncate pr-2 pl-2 flex items-center gap-1.5">
                          <span className="truncate">{thread.subject}</span>
                          {thread.messages.length > 1 && (
                            <span
                              className={`text-[10px] font-mono px-1 rounded ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {thread.messages.length}
                            </span>
                          )}
                        </div>

                        {/* Received */}
                        <div className="col-span-2 truncate pr-2 pl-2 font-mono text-[11px]">
                          {thread.updatedAt}
                        </div>

                        {/* Size */}
                        <div className="col-span-1 text-right font-mono text-[11px]">
                          {sizeStr}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* LOWER RIGHT: Classic Outlook Express Reading Pane */}
            <div className="flex-1 flex flex-col min-h-0 border border-slate-400 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
              {!activeWinThread || !latestMessage ? (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  <Monitor className="w-8 h-8 mb-2 opacity-40" />
                  <div className="font-semibold text-slate-700 dark:text-slate-200">
                    {effectiveBrand} Express Reading Pane
                  </div>
                  <p className="mt-1 max-w-md">
                    Select a message from the "{currentFolderMeta.oeName}" list above to read its contents, verify SPF/DKIM headers, or reply inline.
                  </p>
                </div>
              ) : (
                <>
                  {/* Classic Outlook Express Grey Beveled Header Block */}
                  <div className="px-3 py-2 bg-[#ece9d8] dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-xs shrink-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700 dark:text-slate-300 w-14 shrink-0">
                            From:
                          </span>
                          <span className="font-semibold text-slate-950 dark:text-white truncate">
                            {latestMessage.from.name} &lt;{latestMessage.from.email}&gt;
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700 dark:text-slate-300 w-14 shrink-0">
                            Date:
                          </span>
                          <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                            {getMessageTime(latestMessage)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700 dark:text-slate-300 w-14 shrink-0">
                            To:
                          </span>
                          <span className="text-slate-800 dark:text-slate-200 truncate">
                            {latestMessage.to.map((p) => `${p.name} <${p.email}>`).join(', ')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700 dark:text-slate-300 w-14 shrink-0">
                            Subject:
                          </span>
                          <span className="font-bold text-slate-950 dark:text-white truncate">
                            {activeWinThread.subject}
                          </span>
                        </div>
                      </div>

                      {/* Security & AI Summary Actions */}
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-[10px] font-mono font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            SPF:{latestMessage.auth.spf.toUpperCase()} · DKIM:{latestMessage.auth.dkim.toUpperCase()}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleSummarizeThread(activeWinThread)}
                            disabled={summarizingThreadId === activeWinThread.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-700 hover:bg-violet-800 text-white text-[10px] font-semibold transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>
                              {summarizingThreadId === activeWinThread.id
                                ? 'Summarizing...'
                                : 'AI Summary'}
                            </span>
                          </button>
                        </div>

                        {latestMessage.attachments && latestMessage.attachments.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            {latestMessage.attachments.map((att) => (
                              <span
                                key={att.id}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[10px] font-mono text-slate-800 dark:text-slate-200"
                              >
                                <Paperclip className="w-2.5 h-2.5 text-blue-600" />
                                {att.filename} ({formatBytes(att.sizeBytes)})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Optional AI Summary Banner inside Windows Reading Pane */}
                  {activeSummary && (
                    <div className="px-3.5 py-2 bg-violet-50 dark:bg-slate-950 border-b border-violet-200 dark:border-violet-900/70 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-violet-900 dark:text-violet-300 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          AI Executive Summary ({activeSummary.engineName || activeSummary.model})
                        </span>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-violet-200/70 dark:bg-violet-900/60 text-violet-900 dark:text-violet-200">
                          {activeSummary.messageCount} msg(s)
                        </span>
                      </div>
                      <p className="mt-1 text-slate-800 dark:text-slate-200 font-medium">
                        {activeSummary.summary}
                      </p>
                      {activeSummary.keyTakeaway && (
                        <p className="mt-1 text-[11px] font-semibold text-violet-900 dark:text-violet-300">
                          Key Takeaway: {activeSummary.keyTakeaway}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Message Body Scroll Area */}
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-4 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-text">
                    {activeWinThread.messages.map((msg, idx) => (
                      <div
                        key={msg.id}
                        className={`${
                          idx > 0
                            ? 'pt-3 border-t border-dashed border-slate-200 dark:border-slate-800'
                            : ''
                        }`}
                      >
                        {activeWinThread.messages.length > 1 && (
                          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            <span>
                              Message #{idx + 1} · {msg.from.name} &lt;{msg.from.email}&gt;
                            </span>
                            <span>{getMessageTime(msg)}</span>
                          </div>
                        )}
                        <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-line font-sans text-slate-900 dark:text-slate-100">
                          {getMessageBodyText(msg)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick Inline Reply Bar at bottom of Outlook Express Reading Pane */}
                  <form
                    onSubmit={handleSendWinQuickReply}
                    className="p-2 bg-[#f5f4ee] dark:bg-slate-800 border-t border-slate-300 dark:border-slate-700 flex items-center gap-2 shrink-0"
                  >
                    <input
                      type="text"
                      value={winQuickReply}
                      onChange={(e) => setWinQuickReply(e.target.value)}
                      placeholder={`Quick Reply to ${latestMessage.from.name} <${latestMessage.from.email}>...`}
                      className="flex-1 px-2.5 py-1.5 rounded-xs border border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-950 text-xs text-slate-950 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-600"
                    />
                    <button
                      type="submit"
                      disabled={!winQuickReply.trim()}
                      className="px-3 py-1.5 rounded-xs bg-[#0a246a] hover:bg-blue-800 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Reply</span>
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 5. Classic Windows Outlook Express Status Bar */}
        <div className="h-6 px-2.5 bg-[#ece9d8] dark:bg-slate-800 border-t border-slate-400 dark:border-slate-700 flex items-center justify-between text-[11px] text-slate-800 dark:text-slate-200 shrink-0">
          <div className="flex items-center gap-3 truncate">
            <span className="font-semibold">
              {winFolderThreads.length} message(s), {currentStats.unread} unread
            </span>
            <span className="text-slate-400">|</span>
            <span className="font-mono truncate">
              Authenticated: {currentUser.email} (@{effectiveDomain})
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
              <Wifi className="w-3 h-3" />
              Working Online (IMAPS 993 / TLS 1.3)
            </span>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // RENDER HELPERS: ANDROID NATIVE MOBILE APPLICATION (MATERIAL 3)
  // ============================================================================
  const renderAndroidNativeClient = () => {
    const unreadInbox = folderCounts.inbox?.unread || 0;
    const activeAndroidSummary =
      activeAndroidThread && summariesByThreadId[activeAndroidThread.id]
        ? summariesByThreadId[activeAndroidThread.id]
        : null;

    return (
      <div className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 min-h-0 overflow-y-auto p-2 sm:p-4 bg-slate-100 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800">
        {/* Android Smartphone Hardware Frame */}
        <div className="relative w-full max-w-[400px] h-[720px] rounded-[42px] border-[10px] border-slate-900 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden shrink-0">
          {/* Android Status Bar + Camera Punch-Hole */}
          <div className="h-7 px-5 bg-slate-950 text-white flex items-center justify-between text-[11px] font-mono shrink-0">
            <span>09:41</span>
            <div className="w-16 h-3.5 rounded-full bg-black border border-slate-800" />
            <div className="flex items-center gap-1.5">
              <span>5G</span>
              <Wifi className="w-3 h-3 text-emerald-400" />
              <span>98%</span>
            </div>
          </div>

          {/* Slide-out Material 3 Navigation Drawer inside Phone */}
          {androidDrawerOpen && (
            <div className="absolute inset-0 top-7 z-40 flex">
              <div className="w-68 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl">
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {brandLogoUrl ? (
                        <img
                          src={brandLogoUrl}
                          alt={effectiveBrand}
                          className="w-7 h-7 rounded-lg object-contain bg-white p-0.5 border border-slate-200"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-blue-700 text-white flex items-center justify-center font-bold text-xs">
                          AN
                        </div>
                      )}
                      <div>
                        <div className="text-xs font-bold text-slate-950 dark:text-white">
                          {effectiveBrand}
                        </div>
                        <div className="text-[10px] font-mono text-blue-700 dark:text-blue-400">
                          Android Native v15.4
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAndroidDrawerOpen(false)}
                      className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="mt-2 text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                    {currentUser.email}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {WINDOWS_SYSTEM_FOLDERS.map((f) => {
                    const active = androidFolder === f.id;
                    const stat = folderCounts[f.id] || { total: 0, unread: 0 };
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setAndroidFolder(f.id);
                          setAndroidOpenThreadId(null);
                          setAndroidTab('mail');
                          setAndroidDrawerOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Folder className="w-4 h-4" />
                          <span>{f.label}</span>
                        </span>
                        {stat.unread > 0 && (
                          <span className="text-[11px] font-mono font-bold">
                            {stat.unread}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div
                onClick={() => setAndroidDrawerOpen(false)}
                className="flex-1 bg-black/40 backdrop-blur-xs"
              />
            </div>
          )}

          {/* In-Phone Material 3 Compose Bottom Sheet */}
          {showAndroidComposeSheet && (
            <div className="absolute inset-0 top-7 z-40 bg-white dark:bg-slate-900 flex flex-col">
              <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAndroidComposeSheet(false)}
                    className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-bold text-slate-950 dark:text-white">
                    Compose Mail
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAndroidComposeSheet(false);
                      onOpenCompose({
                        to: androidComposeTo,
                        subject: androidComposeSubject,
                        body: androidComposeBody,
                      });
                    }}
                    title="Expand in Full Rich HTML Composer"
                    className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Full Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAndroidComposeSheet(false);
                      onOpenCompose({
                        to: androidComposeTo,
                        subject: androidComposeSubject,
                        body: androidComposeBody,
                      });
                    }}
                    className="px-3 py-1 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>Send</span>
                  </button>
                </div>
              </div>
              <div className="p-3 space-y-2.5 flex-1 flex flex-col">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  From: {currentUser.email}
                </div>
                <input
                  type="email"
                  value={androidComposeTo}
                  onChange={(e) => setAndroidComposeTo(e.target.value)}
                  placeholder="To: recipient@domain.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-950 dark:text-white"
                />
                <input
                  type="text"
                  value={androidComposeSubject}
                  onChange={(e) => setAndroidComposeSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-950 dark:text-white"
                />
                <textarea
                  value={androidComposeBody}
                  onChange={(e) => setAndroidComposeBody(e.target.value)}
                  placeholder="Write message from Android native client..."
                  className="w-full flex-1 p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-950 dark:text-white resize-none"
                />
              </div>
            </div>
          )}

          {/* MAIN ANDROID SCREEN BODY */}
          {androidTab === 'mail' && !activeAndroidThread && (
            <>
              {/* Material 3 Search Bar Header */}
              <div className="p-3 pb-2 bg-white dark:bg-slate-900 shrink-0">
                <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setAndroidDrawerOpen(true)}
                    title="Open Folder Drawer"
                    className="p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Menu className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={androidSearch}
                    onChange={(e) => setAndroidSearch(e.target.value)}
                    placeholder={`Search in ${effectiveBrand}...`}
                    className="flex-1 min-w-0 bg-transparent text-xs text-slate-950 dark:text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSendReceiveSync}
                    title="Sync Now"
                    className="p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-blue-700 dark:text-blue-400 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isWinSyncing ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                {/* Folder Title & Filter Chips */}
                <div className="mt-2.5 flex items-center justify-between px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {String(androidFolder)} ({androidThreads.length})
                  </span>
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                    IMAP IDLE Push
                  </span>
                </div>

                <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(
                    [
                      { id: 'all', label: 'All Mail' },
                      { id: 'unread', label: `Unread (${unreadInbox})` },
                      { id: 'starred', label: 'Starred' },
                      { id: 'attachments', label: 'Files' },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setAndroidChip(chip.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        androidChip === chip.id
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Android Thread List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 px-2">
                {androidThreads.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-xs text-slate-500 dark:text-slate-400">
                    <Smartphone className="w-8 h-8 mb-2 opacity-40" />
                    <span>No messages in {String(androidFolder)}.</span>
                  </div>
                ) : (
                  androidThreads.map((thread) => {
                    const lastMsg = thread.messages[thread.messages.length - 1];
                    const senderName = lastMsg?.from.name || 'Sender';
                    const initials = senderName
                      .split(' ')
                      .map((w: string) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();

                    return (
                      <div
                        key={thread.id}
                        onClick={() => {
                          setAndroidOpenThreadId(thread.id);
                          onSelectThread(thread.id);
                        }}
                        className={`p-2.5 rounded-2xl my-0.5 flex items-start gap-3 transition-colors cursor-pointer ${
                          thread.isUnread
                            ? 'bg-blue-50/60 dark:bg-slate-800/90'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center text-xs font-bold shrink-0">
                          {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-xs truncate ${
                                thread.isUnread
                                  ? 'font-bold text-slate-950 dark:text-white'
                                  : 'font-medium text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {senderName}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                              {thread.updatedAt}
                            </span>
                          </div>
                          <div
                            className={`text-xs truncate mt-0.5 ${
                              thread.isUnread
                                ? 'font-bold text-slate-900 dark:text-white'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {thread.subject}
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {thread.snippet}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStar(thread.id);
                              }}
                              className="shrink-0 cursor-pointer"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  thread.isStarred
                                    ? 'text-amber-400 fill-amber-400'
                                    : 'text-slate-400'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Material 3 Extended FAB (Compose) */}
              <button
                type="button"
                onClick={() => {
                  setAndroidComposeTo('');
                  setAndroidComposeSubject('');
                  setAndroidComposeBody('');
                  setShowAndroidComposeSheet(true);
                }}
                className="absolute right-4 bottom-18 px-4 py-2.5 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white shadow-xl flex items-center gap-2 text-xs font-bold transition-transform active:scale-95 cursor-pointer"
              >
                <PenSquare className="w-4 h-4" />
                <span>Compose</span>
              </button>
            </>
          )}

          {/* ANDROID THREAD READER VIEW */}
          {androidTab === 'mail' && activeAndroidThread && (
            <div className="flex-1 flex flex-col min-h-0 bg-white dark:bg-slate-900">
              {/* Top Reader Action Bar */}
              <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => setAndroidOpenThreadId(null)}
                  className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleSummarizeThread(activeAndroidThread)}
                    title="AI Summarize Thread"
                    className="px-2.5 py-1 rounded-full bg-violet-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {summarizingThreadId === activeAndroidThread.id ? '...' : 'AI Summary'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onMoveThreads([activeAndroidThread.id], 'archive');
                      setAndroidOpenThreadId(null);
                    }}
                    title="Archive"
                    className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Archive className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteThreads([activeAndroidThread.id]);
                      setAndroidOpenThreadId(null);
                    }}
                    title="Delete"
                    className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-rose-600 dark:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Conversation */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-950 dark:text-white leading-snug">
                    {activeAndroidThread.subject}
                  </h3>
                  <button
                    type="button"
                    onClick={() => onToggleStar(activeAndroidThread.id)}
                    className="p-1 shrink-0 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        activeAndroidThread.isStarred
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-400'
                      }`}
                    />
                  </button>
                </div>

                {activeAndroidSummary && (
                  <div className="p-2.5 rounded-xl bg-violet-50 dark:bg-slate-950 border border-violet-200 dark:border-violet-900 text-xs">
                    <div className="font-bold text-violet-900 dark:text-violet-300 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI Mobile Digest ({activeAndroidSummary.engineName || activeAndroidSummary.model})</span>
                    </div>
                    <p className="mt-1 text-slate-800 dark:text-slate-200">
                      {activeAndroidSummary.summary}
                    </p>
                  </div>
                )}

                {activeAndroidThread.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                          {msg.from.name}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                          {msg.from.email}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                        {getMessageTime(msg)}
                      </span>
                    </div>
                    <div className="text-xs leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-line">
                      {getMessageBodyText(msg)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Bottom Quick Mobile Reply Bar */}
              <form
                onSubmit={handleSendAndroidQuickReply}
                className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={androidReplyText}
                  onChange={(e) => setAndroidReplyText(e.target.value)}
                  placeholder="Reply from Android..."
                  className="flex-1 px-3 py-1.5 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-950 dark:text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!androidReplyText.trim()}
                  className="p-2 rounded-full bg-blue-700 disabled:opacity-40 text-white cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

          {/* ANDROID CALENDAR TAB */}
          {androidTab === 'calendar' && (
            <div className="flex-1 flex flex-col min-h-0 p-3 overflow-y-auto space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                  CalDAV Schedule ({calendarEvents.length})
                </h3>
                <span className="text-[10px] font-mono text-blue-700 dark:text-blue-400">
                  dav.{effectiveDomain}
                </span>
              </div>
              {calendarEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1"
                >
                  <div className="text-xs font-bold text-slate-950 dark:text-white">
                    {ev.title}
                  </div>
                  <div className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                    {ev.date} · {ev.startTime} – {ev.endTime}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {ev.location}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ANDROID CONTACTS TAB */}
          {androidTab === 'contacts' && (
            <div className="flex-1 flex flex-col min-h-0 p-3 overflow-y-auto space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                  CardDAV Directory ({contacts.length})
                </h3>
                <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                  Synced
                </span>
              </div>
              {contacts.map((c) => (
                <div
                  key={c.id}
                  onClick={() => {
                    setAndroidComposeTo(c.email);
                    setAndroidComposeSubject('');
                    setAndroidComposeBody('');
                    setShowAndroidComposeSheet(true);
                  }}
                  className="p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-950 dark:text-white truncate">
                      {c.name}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {c.email}
                    </div>
                  </div>
                  <Mail className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                </div>
              ))}
            </div>
          )}

          {/* ANDROID ACCOUNT & PUSH SETTINGS TAB */}
          {androidTab === 'account' && (
            <div className="flex-1 flex flex-col min-h-0 p-3.5 overflow-y-auto space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-blue-700 text-white space-y-1">
                <div className="font-bold text-sm">{currentUser.name}</div>
                <div className="font-mono text-[11px] opacity-90">{currentUser.email}</div>
                <div className="text-[10px] uppercase tracking-wider opacity-80">
                  {effectiveBrand} Android Enterprise Profile
                </div>
              </div>

              <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-1.5">
                <div className="font-bold text-slate-950 dark:text-white">
                  Active Protocols (@{effectiveDomain})
                </div>
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-500">IMAPS IDLE:</span>
                  <span className="text-slate-900 dark:text-white">mx1.{effectiveDomain}:993</span>
                </div>
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-500">Submission:</span>
                  <span className="text-slate-900 dark:text-white">smtp.{effectiveDomain}:587</span>
                </div>
                <div className="flex justify-between font-mono text-[11px]">
                  <span className="text-slate-500">JMAP Push:</span>
                  <span className="text-emerald-700 dark:text-emerald-400">RFC 8621 Active</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  downloadTextArtifact(
                    `MainActivity-${effectiveDomain}.kt`,
                    generateAndroidKotlinProject()
                  )
                }
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Android Kotlin Source</span>
              </button>
            </div>
          )}

          {/* Material 3 Bottom Navigation Bar */}
          <div className="h-14 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 grid grid-cols-4 items-center shrink-0">
            {(
              [
                { id: 'mail', label: 'Mail', icon: Mail, badge: unreadInbox },
                { id: 'calendar', label: 'Calendar', icon: CalendarIcon, badge: 0 },
                { id: 'contacts', label: 'Contacts', icon: Users, badge: 0 },
                { id: 'account', label: 'Account', icon: Smartphone, badge: 0 },
              ] as const
            ).map((nav) => {
              const Icon = nav.icon;
              const active = androidTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    setAndroidTab(nav.id);
                    if (nav.id !== 'mail') setAndroidOpenThreadId(null);
                  }}
                  className="flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                >
                  <div
                    className={`relative px-3.5 py-0.5 rounded-full transition-colors ${
                      active
                        ? 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {nav.badge > 0 && (
                      <span className="absolute -top-1 -right-1 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold">
                        {nav.badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] ${
                      active
                        ? 'font-bold text-slate-950 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {nav.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Companion Android Provisioning & QR Info Card (shown alongside phone on desktop) */}
        {viewMode === 'android_mobile' && (
          <div className="w-full max-w-md space-y-4">
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    {effectiveBrand} for Android (Native Material 3)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    End-User Mobile Email, Calendar &amp; Contacts for @{effectiveDomain}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                This interactive Android native client is connected live to your{' '}
                <span className="font-mono font-semibold text-slate-950 dark:text-white">
                  {currentUser.email}
                </span>{' '}
                mailbox. Tap any email thread to read, run 1-tap AI Thread Summary, reply inline, or compose new emails.
              </p>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Package ID:</span>
                  <span className="text-slate-950 dark:text-white font-semibold">
                    com.alphanova.mail.android
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">IMAPS Push Host:</span>
                  <span className="text-slate-950 dark:text-white">mx1.{effectiveDomain}:993</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">SMTP Submission:</span>
                  <span className="text-slate-950 dark:text-white">smtp.{effectiveDomain}:587</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">JMAP Endpoint:</span>
                  <span className="text-emerald-700 dark:text-emerald-400">
                    https://mail.{effectiveDomain}/jmap
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextArtifact(
                      `AlphaNovaMail-Android-${effectiveDomain}.kt`,
                      generateAndroidKotlinProject()
                    )
                  }
                  className="px-3 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Kotlin Compose Project</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextArtifact(
                      `android-mdm-${effectiveDomain}.json`,
                      generateAndroidMdmPayload(),
                      'application/json'
                    )
                  }
                  className="px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Android MDM Config</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ============================================================================
  // RENDER HELPERS: NATIVE INSTALLERS, SOURCE CODE & AUTO-CONFIG SDK VIEW
  // ============================================================================
  const renderInstallersAndSdkView = () => {
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Windows Native Outlook Express Edition Packager */}
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-700 text-white text-xs font-bold">
                  <Monitor className="w-3.5 h-3.5" />
                  Windows 10 / 11 / Server x64
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  v6.5.0 · WinUI 3 / Electron + Win32
                </span>
              </div>

              <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                {effectiveBrand} Express for Windows (Outlook Express Native Client)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Classic high-speed Outlook Express 3-pane desktop architecture pre-configured for{' '}
                <span className="font-mono font-semibold text-slate-950 dark:text-white">
                  {currentUser.email}
                </span>
                . Includes local MBOX/EML caching, IMAPS 993 + Submission 587 auto-discovery, RFC 5322 header inspection, and AI Thread Summary integration.
              </p>

              <div className="p-3 rounded-xl bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto">
                <div className="text-emerald-400">
                  # Pre-configured Windows Native Server Endpoints
                </div>
                <div>Incoming IMAP4rev2 : mx1.{effectiveDomain}:993 (SSL/TLS 1.3)</div>
                <div>Outgoing Submission: smtp.{effectiveDomain}:587 (STARTTLS)</div>
                <div>Account Username   : {currentUser.email}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextArtifact(
                    `Build-AlphaNovaExpress-Win64.ps1`,
                    generateWindowsElectronNativePackager()
                  )
                }
                className="px-3 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Win64 Builder (.PS1)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextArtifact(
                    `OutlookExpress-${effectiveDomain}.reg`,
                    generateWindowsRegistryProfile()
                  )
                }
                className="px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Registry (.REG)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextArtifact(
                    `autoconfig-${effectiveDomain}.xml`,
                    generateAutoconfigXml(),
                    'application/xml'
                  )
                }
                className="px-3 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>Autoconfig (.XML)</span>
              </button>
            </div>
          </div>

          {/* Card 2: Android Native Mobile Application Packager */}
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-700 text-white text-xs font-bold">
                  <Smartphone className="w-3.5 h-3.5" />
                  Android 10 – 15 (Kotlin + Jetpack Compose)
                </span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  v15.4.0 · Material You
                </span>
              </div>

              <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                {effectiveBrand} for Android (Native Mobile End-User App)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Native Kotlin + Jetpack Compose Android application with Material 3 design, persistent IMAP IDLE push notifications, JMAP fast sync, CalDAV/CardDAV integration, and 1-tap AI Thread Summarization for{' '}
                <span className="font-mono font-semibold text-slate-950 dark:text-white">
                  @{effectiveDomain}
                </span>
                .
              </p>

              <div className="p-3 rounded-xl bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto">
                <div className="text-emerald-400">
                  // Android Deep-Link Instant Account Provisioning URI
                </div>
                <div>
                  alphanova://provision?email={encodeURIComponent(currentUser.email)}&amp;domain=
                  {encodeURIComponent(effectiveDomain)}&amp;imap=mx1.{effectiveDomain}:993
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  downloadTextArtifact(
                    `MainActivity-${effectiveDomain}.kt`,
                    generateAndroidKotlinProject()
                  )
                }
                className="px-3 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Kotlin App (.KT)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextArtifact(
                    `android-enterprise-mdm-${effectiveDomain}.json`,
                    generateAndroidMdmPayload(),
                    'application/json'
                  )
                }
                className="px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>MDM Policy (.JSON)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(
                    `alphanova://provision?email=${encodeURIComponent(currentUser.email)}&domain=${encodeURIComponent(effectiveDomain)}&imap=mx1.${effectiveDomain}:993&smtp=smtp.${effectiveDomain}:587`
                  );
                  onNotify('Copied Android deep-link provisioning URI to clipboard.');
                }}
                className="px-3 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Deep-Link</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white dark:bg-slate-950 p-2.5 sm:p-4 gap-3 overflow-hidden">
      {/* Top Studio Switcher Header */}
      <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-700 text-white flex items-center justify-center shadow-xs shrink-0">
            <Laptop className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate">
                {effectiveBrand} Native Applications — End-User Email Access
              </h2>
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-[10px] font-mono font-semibold">
                @{effectiveDomain}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
              Live Windows Native Desktop Client (Outlook Express Edition) &amp; Android Native Mobile Application for{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {currentUser.email}
              </span>
            </p>
          </div>
        </div>

        {/* Mode Switcher Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('windows_express')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === 'windows_express'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Windows Native (Outlook Express)</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('android_mobile')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === 'android_mobile'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android Native App</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('dual_live')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === 'dual_live'
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Side-by-Side (Windows + Android)</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('installers_sdk')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === 'installers_sdk'
                ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Installers &amp; Auto-Config</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'windows_express' && renderWindowsOutlookExpressClient()}
      {viewMode === 'android_mobile' && renderAndroidNativeClient()}
      {viewMode === 'dual_live' && (
        <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-3 min-h-0 overflow-hidden">
          <div className="xl:col-span-8 flex flex-col min-h-0 overflow-hidden">
            {renderWindowsOutlookExpressClient()}
          </div>
          <div className="xl:col-span-4 flex flex-col min-h-0 overflow-hidden">
            {renderAndroidNativeClient()}
          </div>
        </div>
      )}
      {viewMode === 'installers_sdk' && renderInstallersAndSdkView()}

      {/* Windows Internet Accounts Properties Modal (Tools > Accounts) */}
      {showWinAccountModal && (
        <div
          onClick={() => setShowWinAccountModal(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg border-2 border-slate-400 dark:border-slate-700 bg-[#ece9d8] dark:bg-slate-900 shadow-2xl overflow-hidden text-xs"
          >
            <div className="h-8 px-3 bg-gradient-to-r from-[#0a246a] to-[#3b82f6] text-white flex items-center justify-between font-bold">
              <span>Internet Accounts — mail.{effectiveDomain} Properties</span>
              <button
                type="button"
                onClick={() => setShowWinAccountModal(false)}
                className="p-0.5 rounded hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-slate-900 dark:text-slate-100">
              <div className="p-3 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 space-y-2">
                <div className="font-bold text-blue-700 dark:text-blue-400">
                  User Information ({effectiveBrand})
                </div>
                <div className="grid grid-cols-3 gap-2 items-center">
                  <span className="text-slate-600 dark:text-slate-400">Display Name:</span>
                  <span className="col-span-2 font-semibold">{currentUser.name}</span>
                  <span className="text-slate-600 dark:text-slate-400">E-mail Address:</span>
                  <span className="col-span-2 font-mono">{currentUser.email}</span>
                </div>
              </div>

              <div className="p-3 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 space-y-2">
                <div className="font-bold text-blue-700 dark:text-blue-400">
                  Servers &amp; Ports (SSL / TLS 1.3 Enforced)
                </div>
                <div className="grid grid-cols-3 gap-2 items-center font-mono">
                  <span className="text-slate-600 dark:text-slate-400 font-sans">
                    Incoming mail (IMAP):
                  </span>
                  <span className="col-span-2">mx1.{effectiveDomain} (Port 993 SSL)</span>
                  <span className="text-slate-600 dark:text-slate-400 font-sans">
                    Outgoing mail (SMTP):
                  </span>
                  <span className="col-span-2">smtp.{effectiveDomain} (Port 587 STARTTLS)</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextArtifact(
                      `OutlookExpress-${effectiveDomain}.reg`,
                      generateWindowsRegistryProfile()
                    )
                  }
                  className="px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export .REG Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowWinAccountModal(false)}
                  className="px-4 py-1.5 rounded border border-slate-400 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold cursor-pointer"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Windows RFC 5322 Message Source & Headers Modal */}
      {showWinHeadersModal && activeWinThread && (
        <div
          onClick={() => setShowWinHeadersModal(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-lg border-2 border-slate-400 dark:border-slate-700 bg-[#ece9d8] dark:bg-slate-900 shadow-2xl overflow-hidden text-xs"
          >
            <div className="h-8 px-3 bg-gradient-to-r from-[#0a246a] to-[#3b82f6] text-white flex items-center justify-between font-bold">
              <span>Message Source &amp; RFC 5322 Headers — {activeWinThread.subject}</span>
              <button
                type="button"
                onClick={() => setShowWinHeadersModal(false)}
                className="p-0.5 rounded hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              {(() => {
                const msg =
                  activeWinThread.messages[activeWinThread.messages.length - 1];
                return (
                  <pre className="p-3 rounded border border-slate-400 dark:border-slate-700 bg-slate-950 text-emerald-400 font-mono text-[11px] overflow-x-auto leading-relaxed">
{`Return-Path: <${msg.auth.returnPath}>
Received: from ${msg.auth.sourceIp} (EHLO mx1.${effectiveDomain})
        by mx1.${effectiveDomain} with ESMTPS (TLSv1.3 cipher=TLS_AES_256_GCM_SHA384);
        ${getMessageTime(msg)}
Authentication-Results: mx1.${effectiveDomain};
        spf=${msg.auth.spf} smtp.mailfrom=${msg.auth.returnPath};
        dkim=${msg.auth.dkim} header.d=${effectiveDomain} header.s=${msg.auth.dkimSelector};
        dmarc=${msg.auth.dmarc} (p=${msg.auth.dmarcPolicy})
Message-ID: ${msg.auth.messageId}
From: "${msg.from.name}" <${msg.from.email}>
To: ${msg.to.map((p) => `"${p.name}" <${p.email}>`).join(', ')}
Subject: ${activeWinThread.subject}
X-Mailer: ${effectiveBrand} Express for Windows v6.5 (WinUI3/IMAP4rev2)`}
                  </pre>
                );
              })()}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowWinHeadersModal(false)}
                  className="px-4 py-1.5 rounded bg-blue-700 text-white font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
