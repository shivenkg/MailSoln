import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileJson,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  EmailThread,
  MailboxExportFormat,
  MailboxExportJob,
  MailboxExportScope,
} from '../types';
import { CURRENT_USER } from '../data/seedData';
import {
  filterThreadsForExport,
  formatExportSize,
  triggerArchiveDownload,
} from '../utils/mailboxExport';

interface MailboxExportPanelProps {
  userEmail?: string;
  threads: EmailThread[];
  exportJobs: MailboxExportJob[];
  onStartExport: (options: {
    format: MailboxExportFormat;
    scope: MailboxExportScope;
    includeAttachmentsMeta: boolean;
  }) => void;
  onDeleteExportJob: (jobId: string) => void;
  onClose: () => void;
}

export function MailboxExportPanel({
  userEmail = CURRENT_USER.email,
  threads,
  exportJobs,
  onStartExport,
  onDeleteExportJob,
  onClose,
}: MailboxExportPanelProps) {
  const [format, setFormat] = useState<MailboxExportFormat>('json');
  const [scope, setScope] = useState<MailboxExportScope>('all');
  const [includeAttachmentsMeta, setIncludeAttachmentsMeta] = useState(true);

  const previewCounts = useMemo(() => {
    const filtered = filterThreadsForExport(threads, scope);
    const messages = filtered.reduce((acc, t) => acc + t.messages.length, 0);
    return { threads: filtered.length, messages };
  }, [threads, scope]);

  const activeRunningJobs = exportJobs.filter(
    (j) => j.status === 'queued' || j.status === 'processing'
  ).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartExport({ format, scope, includeAttachmentsMeta });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Export Request Configuration */}
        <form
          onSubmit={handleSubmit}
          className="p-4 rounded-md border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Export Mailbox Archive
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Start a background export job for{' '}
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {userEmail}
                </span>
                . Jobs continue running even if you close this dialog.
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {previewCounts.threads} threads · {previewCounts.messages} messages
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Format Selector */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Archive Format
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('json')}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                    format === 'json'
                      ? 'border-blue-600 bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <FileJson className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">JSON Archive</div>
                    <div className="text-[11px] opacity-75 truncate">Structured API schema</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('mbox')}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                    format === 'mbox'
                      ? 'border-blue-600 bg-blue-50 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <FileArchive className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">MBOX (RFC 4155)</div>
                    <div className="text-[11px] opacity-75 truncate">Portable mail clients</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Scope & Metadata Options */}
            <div className="space-y-2.5">
              <div>
                <label
                  htmlFor="export-scope-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                >
                  Mailbox Folder Scope
                </label>
                <select
                  id="export-scope-select"
                  value={scope}
                  onChange={(e) => setScope(e.target.value as MailboxExportScope)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                >
                  <option value="all">All Folders (Inbox, Sent, Archive, Drafts, Spam, Trash)</option>
                  <option value="exclude_spam_trash">
                    Active Mail Only (Exclude Spam &amp; Trash)
                  </option>
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAttachmentsMeta}
                  onChange={(e) => setIncludeAttachmentsMeta(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700"
                />
                Include attachment manifests &amp; SHA-256 digests
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {activeRunningJobs > 0
                ? `${activeRunningJobs} background export ${activeRunningJobs === 1 ? 'task' : 'tasks'} currently in progress`
                : 'Exports include full SPF/DKIM/DMARC authentication headers.'}
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Start Background Export ({format.toUpperCase()})
            </button>
          </div>
        </form>

        {/* Background Export Jobs Queue & History */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Background Export Tasks &amp; Archives
            </h4>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {exportJobs.length} {exportJobs.length === 1 ? 'archive' : 'archives'}
            </span>
          </div>

          {exportJobs.length === 0 ? (
            <div className="p-6 rounded-md border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
              No mailbox archives generated in this session yet. Select JSON or MBOX above to
              schedule a background export.
            </div>
          ) : (
            <div className="rounded-md border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {exportJobs.map((job) => {
                const isRunning = job.status === 'queued' || job.status === 'processing';
                return (
                  <div
                    key={job.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 min-w-0">
                        {isRunning ? (
                          <Loader2 className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 animate-spin shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        )}
                        <span className="text-xs font-mono font-medium text-slate-900 dark:text-slate-100 truncate">
                          {job.filename}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                        <span className="uppercase font-sans font-medium text-slate-700 dark:text-slate-300">
                          {job.format}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {job.threadsCount} threads ({job.messagesCount} msgs)
                        </span>
                        {job.status === 'ready' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatExportSize(job.sizeBytes)}</span>
                          </>
                        )}
                        {job.sha256Preview && job.status === 'ready' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>sha256:{job.sha256Preview}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>
                          {job.status === 'ready'
                            ? `Ready ${job.completedAt}`
                            : `Started ${job.createdAt}`}
                        </span>
                      </div>

                      {isRunning && (
                        <div className="pt-1 space-y-1 max-w-md">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>{job.stageLabel}</span>
                            <span className="font-mono tabular-nums">{job.progressPct}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-blue-700 dark:bg-blue-500 rounded-full transition-all duration-300"
                              style={{ width: `${job.progressPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {job.status === 'ready' && job.payload && (
                        <button
                          type="button"
                          onClick={() =>
                            triggerArchiveDownload(job.filename, job.payload!, job.format)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                      )}
                      {!isRunning && (
                        <button
                          type="button"
                          onClick={() => onDeleteExportJob(job.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                          aria-label={`Remove archive ${job.filename}`}
                          title="Remove export record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer Close Bar */}
      <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 shrink-0">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Mailbox export requests are logged in the tenant compliance audit trail.
        </span>
        <button
          type="button"
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
}
