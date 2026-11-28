import { useEffect, useMemo, useState, useRef } from 'react';
import {
  ArrowLeft,
  X,
  Paperclip,
  Clock,
  Send,
  Bold,
  Italic,
  List,
  Quote,
  Code,
  Trash2,
  FileText,
  LayoutTemplate,
  BookmarkPlus,
  CheckCheck,
  Globe,
  ChevronDown,
  ChevronUp,
  PenLine,
  RefreshCw,
  Check,
} from 'lucide-react';
import {
  ComposeDraft,
  ComposeFormat,
  Contact,
  EmailAttachment,
  EmailSignature,
  EmailTemplate,
  EmailTemplateCategory,
  EmailThread,
  UserMailSettings,
} from '../types';
import { SafeHtmlSignature, htmlToPlainText } from '../utils/safeHtmlSignature';
import { computeSmartSendSuggestions } from '../utils/smartSend';
import { generateSubjectLineSuggestions } from '../utils/subjectLineAssistant';

interface ComposeModalProps {
  initialDraft: ComposeDraft;
  signatures: EmailSignature[];
  templates: EmailTemplate[];
  contacts: Contact[];
  threads: EmailThread[];
  mailSettings?: UserMailSettings;
  senderName?: string;
  senderEmail?: string;
  onClose: () => void;
  onReturnToMailbox?: (draft: ComposeDraft) => void;
  onSend: (draft: ComposeDraft) => void;
  onSaveDraft: (draft: ComposeDraft) => void;
  onDraftChange?: (draft: ComposeDraft) => void;
  onApplyTemplate?: (templateId: string) => void;
  onSaveAsTemplate: (tpl: Omit<EmailTemplate, 'id' | 'updatedAt' | 'usageCount'>) => void;
  onOpenSignatureSettings?: () => void;
}

const TEMPLATE_CATEGORIES: EmailTemplateCategory[] = [
  'Operations',
  'Security',
  'Executive',
  'Vendor & Legal',
  'General',
];

const SCHEDULE_PRESETS = [
  { label: 'Tomorrow morning', value: 'Sat, Nov 28 · 8:00 AM PST' },
  { label: 'Monday morning', value: 'Mon, Nov 30 · 8:00 AM PST' },
  { label: 'Monday afternoon', value: 'Mon, Nov 30 · 1:00 PM PST' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ComposeModal({
  initialDraft,
  signatures,
  templates,
  contacts,
  threads,
  mailSettings,
  senderName,
  senderEmail,
  onClose,
  onReturnToMailbox,
  onSend,
  onSaveDraft,
  onDraftChange,
  onApplyTemplate,
  onSaveAsTemplate,
  onOpenSignatureSettings,
}: ComposeModalProps) {
  const [draft, setDraft] = useState<ComposeDraft>({
    ...initialDraft,
    requestReadReceipt: Boolean(initialDraft.requestReadReceipt),
  });
  const isInitialDraftMountRef = useRef(true);

  useEffect(() => {
    if (isInitialDraftMountRef.current) {
      isInitialDraftMountRef.current = false;
      return;
    }
    onDraftChange?.(draft);
  }, [draft, onDraftChange]);

  const [showCcBcc, setShowCcBcc] = useState(
    Boolean(initialDraft.cc || initialDraft.bcc || mailSettings?.alwaysShowBcc)
  );
  const [messageFormat, setMessageFormat] = useState<ComposeFormat>(
    mailSettings?.composeFormat ?? 'html'
  );
  const [showScheduleMenu, setShowScheduleMenu] = useState(false);
  const [showSmartSendSlots, setShowSmartSendSlots] = useState(false);
  const [showSubjectAssistant, setShowSubjectAssistant] = useState(
    Boolean(initialDraft.replyToThreadId)
  );
  const [subjectVariantSeed, setSubjectVariantSeed] = useState(0);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [showSaveTemplateBar, setShowSaveTemplateBar] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateCategory, setNewTemplateCategory] =
    useState<EmailTemplateCategory>('General');
  const [validationError, setValidationError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSignature = signatures.find((s) => s.id === draft.signatureId);
  const showSmartSuggestions = mailSettings?.showSmartSuggestions ?? true;

  const fontFamilyClass =
    mailSettings?.composeFontFamily === 'serif'
      ? 'font-serif'
      : mailSettings?.composeFontFamily === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const fontSizeClass =
    mailSettings?.composeFontSize === '13px'
      ? 'text-[13px]'
      : mailSettings?.composeFontSize === '16px'
        ? 'text-base'
        : 'text-sm';

  const smartSendAnalysis = useMemo(
    () =>
      showSmartSuggestions
        ? computeSmartSendSuggestions(draft.to, contacts, threads)
        : null,
    [showSmartSuggestions, draft.to, contacts, threads]
  );

  const subjectAssistantResult = useMemo(
    () =>
      generateSubjectLineSuggestions({
        replyToThreadId: draft.replyToThreadId,
        to: draft.to,
        currentSubject: draft.subject,
        draftBody: draft.body,
        threads,
        variantSeed: subjectVariantSeed,
      }),
    [
      draft.replyToThreadId,
      draft.to,
      draft.subject,
      draft.body,
      threads,
      subjectVariantSeed,
    ]
  );

  const topSmartSuggestion = smartSendAnalysis?.suggestions[0] ?? null;

  const handleBackToMailbox = () => {
    if (onReturnToMailbox) {
      onReturnToMailbox(draft);
      return;
    }
    if (draft.to.trim() || draft.subject.trim() || draft.body.trim()) {
      onSaveDraft(draft);
    } else {
      onClose();
    }
  };

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    if (!templateId) return;
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setDraft((prev) => ({
      ...prev,
      to: prev.to.trim() ? prev.to : tpl.defaultTo ?? '',
      cc: prev.cc.trim() ? prev.cc : tpl.defaultCc ?? '',
      subject: tpl.subject,
      body: tpl.body,
    }));
    if (tpl.defaultCc) {
      setShowCcBcc(true);
    }
    setValidationError('');
    onApplyTemplate?.(tpl.id);
  };

  const handleConfirmSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = newTemplateName.trim();
    if (!cleanedName) {
      setValidationError('Enter a name before saving this draft as a template.');
      return;
    }
    if (!draft.subject.trim() && !draft.body.trim()) {
      setValidationError('Add a subject or message body before saving a template.');
      return;
    }
    setValidationError('');
    onSaveAsTemplate({
      name: cleanedName,
      category: newTemplateCategory,
      subject: draft.subject.trim() || cleanedName,
      body: draft.body,
      defaultTo: draft.to.trim() || undefined,
      defaultCc: draft.cc.trim() || undefined,
    });
    setNewTemplateName('');
    setNewTemplateCategory('General');
    setShowSaveTemplateBar(false);
  };

  const applyFormat = (prefix: string, suffix = prefix) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = draft.body.slice(start, end) || 'text';
    const updated =
      draft.body.slice(0, start) + prefix + selected + suffix + draft.body.slice(end);
    setDraft((prev) => ({ ...prev, body: updated }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const added: EmailAttachment[] = Array.from(files).map((file, idx) => ({
      id: `att-local-${Date.now()}-${idx}`,
      filename: file.name,
      sizeBytes: file.size || 124800,
      mimeType: file.type || 'application/octet-stream',
      sha256: Math.random().toString(16).slice(2, 18).padEnd(32, '0'),
    }));
    setDraft((prev) => ({ ...prev, attachments: [...prev.attachments, ...added] }));
    e.target.value = '';
  };

  const handleAttachSampleSpec = () => {
    const sample: EmailAttachment = {
      id: `att-sample-${Date.now()}`,
      filename: 'AlphaNova-SMTP-Compliance-Summary.pdf',
      sizeBytes: 482400,
      mimeType: 'application/pdf',
      sha256: '9f86d081884c7d659a2feaa0c55ad015',
    };
    setDraft((prev) => ({ ...prev, attachments: [...prev.attachments, sample] }));
  };

  const handleRemoveAttachment = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((a) => a.id !== id),
    }));
  };

  const handleSubmit = (scheduledForOverride?: string) => {
    if (!draft.to.trim()) {
      setValidationError('Enter at least one recipient email address.');
      return;
    }
    if (!draft.subject.trim()) {
      setValidationError('Add a subject line before sending.');
      return;
    }
    setValidationError('');
    const signaturePlain = activeSignature
      ? htmlToPlainText(activeSignature.htmlContent) || activeSignature.content
      : '';
    const finalBody = signaturePlain
      ? `${draft.body.trim()}\n\n--\n${signaturePlain}`
      : draft.body.trim();
    const effectiveSchedule =
      scheduledForOverride !== undefined ? scheduledForOverride : draft.scheduledFor;
    onSend({
      ...draft,
      body: finalBody,
      scheduledFor: effectiveSchedule,
      requestReadReceipt: Boolean(draft.requestReadReceipt),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Full-size compose message workspace"
    >
      {/* Full-Width Top Compose Header */}
      <header className="h-14 shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/95">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackToMailbox}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Return to Mailbox (saves non-empty draft automatically)"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to Mailbox</span>
          </button>

          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0"
          />

          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-white truncate">
              {draft.replyToThreadId ? 'Reply to Conversation' : 'New Message'}
            </h2>
            {senderEmail && (
              <p className="hidden md:block text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                From {senderName ? `${senderName} <${senderEmail}>` : senderEmail}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 ml-auto shrink-0">
          {/* Request Read Receipt Toggle Switch (persisted in draft state) */}
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(draft.requestReadReceipt)}
            aria-label="Request Read Receipt"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                requestReadReceipt: !prev.requestReadReceipt,
              }))
            }
            title="Request an RFC 3798 read receipt when recipients open this message"
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CheckCheck
              className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                draft.requestReadReceipt
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            />
            <span className="hidden sm:inline">Request Read Receipt</span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors duration-150 ${
                draft.requestReadReceipt
                  ? 'bg-blue-700 dark:bg-blue-600'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                  draft.requestReadReceipt ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSubmit()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {draft.scheduledFor ? (
              <>
                <Clock className="w-3.5 h-3.5" />
                Schedule Send
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                Send
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Full-Size Compose Body Container */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="w-full max-w-5xl mx-auto flex-1 min-h-0 flex flex-col border-x border-slate-100 dark:border-slate-900 bg-white dark:bg-slate-950">
          {/* Address Fields */}
          <div className="px-4 sm:px-6 divide-y divide-slate-100 dark:divide-slate-800 text-sm shrink-0">
            <div className="flex items-center gap-3 py-2.5">
              <label
                htmlFor="compose-to"
                className="w-16 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0"
              >
                To
              </label>
              <input
                id="compose-to"
                type="text"
                list="alphanova-compose-recipients"
                value={draft.to}
                onChange={(e) => setDraft((prev) => ({ ...prev, to: e.target.value }))}
                placeholder="recipient@acme-corp.com"
                autoFocus
                className="flex-1 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none text-sm"
              />
              <datalist id="alphanova-compose-recipients">
                {contacts.map((c) => (
                  <option key={c.id} value={c.email}>
                    {c.name} · {c.location}
                  </option>
                ))}
              </datalist>
              {!showCcBcc && (
                <button
                  type="button"
                  onClick={() => setShowCcBcc(true)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  CC / BCC
                </button>
              )}
            </div>

            {showCcBcc && (
              <>
                <div className="flex items-center gap-3 py-2.5">
                  <label
                    htmlFor="compose-cc"
                    className="w-16 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0"
                  >
                    CC
                  </label>
                  <input
                    id="compose-cc"
                    type="text"
                    value={draft.cc}
                    onChange={(e) => setDraft((prev) => ({ ...prev, cc: e.target.value }))}
                    placeholder="Optional carbon copy recipients"
                    className="flex-1 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none text-sm"
                  />
                </div>
                <div className="flex items-center gap-3 py-2.5">
                  <label
                    htmlFor="compose-bcc"
                    className="w-16 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0"
                  >
                    BCC
                  </label>
                  <input
                    id="compose-bcc"
                    type="text"
                    value={draft.bcc}
                    onChange={(e) => setDraft((prev) => ({ ...prev, bcc: e.target.value }))}
                    placeholder="Optional blind copy recipients"
                    className="flex-1 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none text-sm"
                  />
                </div>
              </>
            )}

            <div className="flex items-center gap-3 py-2.5">
              <label
                htmlFor="compose-subject"
                className="w-16 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0"
              >
                Subject
              </label>
              <input
                id="compose-subject"
                type="text"
                value={draft.subject}
                onChange={(e) => setDraft((prev) => ({ ...prev, subject: e.target.value }))}
                placeholder="Subject line"
                className="flex-1 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none font-medium text-sm"
              />
              <button
                type="button"
                onClick={() => setShowSubjectAssistant((prev) => !prev)}
                aria-expanded={showSubjectAssistant}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showSubjectAssistant
                    ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
                title="Analyze recent thread content and draft keywords to suggest concise subject lines"
              >
                <PenLine className="w-3 h-3 shrink-0" />
                <span>Subject Assistant</span>
              </button>
            </div>
          </div>

          {/* Subject Line Assistant Drawer */}
          {showSubjectAssistant && (
            <div className="px-4 sm:px-6 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 space-y-2 text-xs shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    Subject Line Assistant
                  </span>
                  {subjectAssistantResult ? (
                    <>
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        {subjectAssistantResult.sourceLabel} · {subjectAssistantResult.intent}
                      </span>
                      <span
                        aria-hidden="true"
                        className="hidden sm:inline text-slate-300 dark:text-slate-700"
                      >
                        ·
                      </span>
                      <span className="hidden sm:inline font-mono text-[11px] text-blue-700 dark:text-blue-400 truncate">
                        Keywords: {subjectAssistantResult.keywords.join(', ')}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-500 dark:text-slate-400">
                      Keyword extraction ready
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {subjectAssistantResult && (
                    <button
                      type="button"
                      onClick={() => setSubjectVariantSeed((prev) => prev + 1)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap cursor-pointer"
                      title="Cycle alternate subject line phrasings"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Alternate
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSubjectAssistant(false)}
                    className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    aria-label="Close Subject Line Assistant"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {!subjectAssistantResult ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Select a recipient with recent thread history or write a sentence in the message
                  body to generate three concise subject line alternatives.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  {subjectAssistantResult.alternatives.map((alt) => {
                    const isApplied =
                      draft.subject.trim().toLowerCase() === alt.subject.trim().toLowerCase();
                    return (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({ ...prev, subject: alt.subject }));
                          setValidationError('');
                        }}
                        className={`w-full text-left px-3 py-2 rounded-md border transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                          isApplied
                            ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                              {alt.style}
                            </span>
                            <span className="text-[10px] font-mono tabular-nums text-slate-400">
                              {alt.subject.length} chars
                            </span>
                          </div>
                          <div className="text-xs font-medium text-slate-950 dark:text-white mt-0.5 truncate">
                            {alt.subject}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {alt.rationale}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap shrink-0 mt-0.5 ${
                            isApplied
                              ? 'text-blue-700 dark:text-blue-300'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {isApplied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Applied
                            </>
                          ) : (
                            'Use'
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Smart Send Time Suggestion Bar */}
          {smartSendAnalysis && topSmartSuggestion && (
            <div className="px-4 sm:px-6 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 text-xs shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    Smart Send
                  </span>
                  <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                    {smartSendAnalysis.recipientName}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">
                    {smartSendAnalysis.timezoneCity} ({smartSendAnalysis.recipientCurrentLocalTime})
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden sm:inline text-slate-300 dark:text-slate-700"
                  >
                    ·
                  </span>
                  <span className="hidden sm:inline text-slate-500 dark:text-slate-400 tabular-nums">
                    {smartSendAnalysis.hasHistoricalData
                      ? `Peak replies ${smartSendAnalysis.peakWindowLabel} (median ${smartSendAnalysis.medianReplyMinutes}m)`
                      : `Estimated peak ${smartSendAnalysis.peakWindowLabel}`}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const nextVal =
                        draft.scheduledFor === topSmartSuggestion.scheduledFor
                          ? undefined
                          : topSmartSuggestion.scheduledFor;
                      setDraft((prev) => ({ ...prev, scheduledFor: nextVal }));
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      draft.scheduledFor === topSmartSuggestion.scheduledFor
                        ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                    title={topSmartSuggestion.rationale}
                  >
                    <Clock className="w-3 h-3" />
                    <span className="tabular-nums">
                      {draft.scheduledFor === topSmartSuggestion.scheduledFor
                        ? `Selected · ${topSmartSuggestion.senderLocalLabel}`
                        : `Use ${topSmartSuggestion.senderLocalLabel}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSmartSendSlots((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                    aria-expanded={showSmartSendSlots}
                  >
                    <span>{showSmartSendSlots ? 'Hide slots' : 'All slots'}</span>
                    {showSmartSendSlots ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>

              {showSmartSendSlots && (
                <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {smartSendAnalysis.suggestions.map((slot) => {
                    const isSelected = draft.scheduledFor === slot.scheduledFor;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({
                            ...prev,
                            scheduledFor: isSelected ? undefined : slot.scheduledFor,
                          }));
                          setShowSmartSendSlots(false);
                        }}
                        className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {slot.label}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                              Selected
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {slot.senderLocalLabel}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          Recipient: {slot.recipientLocalLabel}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {slot.rationale}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Formatting, Format Switcher, Template & Signature Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2 border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 shrink-0">
            <div className="flex items-center gap-1">
              {messageFormat === 'html' ? (
                <>
                  <button
                    type="button"
                    onClick={() => applyFormat('**')}
                    className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Bold"
                    aria-label="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('_')}
                    className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Italic"
                    aria-label="Italic"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('\n- ', '')}
                    className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Bullet list"
                    aria-label="Bullet list"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('\n> ', '')}
                    className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Quote"
                    aria-label="Quote"
                  >
                    <Quote className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyFormat('`')}
                    className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title="Inline code"
                    aria-label="Inline code"
                  >
                    <Code className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 px-1.5">
                  Plain Text Mode
                </span>
              )}

              <span
                aria-hidden="true"
                className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1"
              />

              <button
                type="button"
                onClick={() =>
                  setMessageFormat((prev) => (prev === 'html' ? 'plain' : 'html'))
                }
                className="px-2 py-1 rounded text-[11px] font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                title="Switch between HTML and Plain Text message format"
              >
                {messageFormat === 'html' ? 'Switch to Plain Text' : 'Switch to HTML'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              {/* Template Selector Dropdown */}
              <div className="flex items-center gap-1.5">
                <LayoutTemplate className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <label htmlFor="compose-template" className="sr-only">
                  Insert template
                </label>
                <select
                  id="compose-template"
                  value={selectedTemplateId}
                  onChange={(e) => handleSelectTemplate(e.target.value)}
                  className="max-w-[190px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  <option value="">Insert template...</option>
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} ({tpl.category})
                    </option>
                  ))}
                </select>
              </div>

              {/* Signature Selector Dropdown */}
              <div className="flex items-center gap-1.5">
                <label htmlFor="compose-sig" className="hidden sm:inline whitespace-nowrap">
                  Signature
                </label>
                <select
                  id="compose-sig"
                  value={draft.signatureId}
                  onChange={(e) => setDraft((prev) => ({ ...prev, signatureId: e.target.value }))}
                  className="max-w-[180px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  <option value="">No signature</option>
                  {signatures.map((sig) => (
                    <option key={sig.id} value={sig.id}>
                      {sig.name}
                    </option>
                  ))}
                </select>
                {onOpenSignatureSettings && (
                  <button
                    type="button"
                    onClick={onOpenSignatureSettings}
                    className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Manage
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Body Editor */}
          <div className="flex-1 flex flex-col overflow-y-auto px-4 sm:px-6 py-4 gap-4">
            {validationError && (
              <div className="text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded px-3 py-2">
                {validationError}
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={draft.body}
              onChange={(e) => setDraft((prev) => ({ ...prev, body: e.target.value }))}
              placeholder="Write your message..."
              className={`flex-1 w-full min-h-[260px] resize-none bg-transparent leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none ${fontFamilyClass} ${fontSizeClass}`}
            />

            {activeSignature && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
                <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {messageFormat === 'html' ? 'HTML Signature' : 'Plain Text Signature'} ·{' '}
                  {activeSignature.name}
                </div>
                {messageFormat === 'html' ? (
                  <SafeHtmlSignature html={activeSignature.htmlContent} />
                ) : (
                  <pre className="text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {htmlToPlainText(activeSignature.htmlContent) || activeSignature.content}
                  </pre>
                )}
              </div>
            )}

            {draft.attachments.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                {draft.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                        {att.filename}
                      </span>
                      <span className="text-slate-400 tabular-nums shrink-0">
                        {formatBytes(att.sizeBytes)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachment(att.id)}
                      className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 shrink-0 cursor-pointer"
                      aria-label={`Remove ${att.filename}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Inline Save as Template Bar */}
          {showSaveTemplateBar && (
            <form
              onSubmit={handleConfirmSaveTemplate}
              className="px-4 sm:px-6 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center gap-2 shrink-0"
            >
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                Save as Template:
              </span>
              <input
                type="text"
                required
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                placeholder="Template name (e.g. Incident Postmortem)"
                autoFocus
                className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              />
              <select
                value={newTemplateCategory}
                onChange={(e) =>
                  setNewTemplateCategory(e.target.value as EmailTemplateCategory)
                }
                aria-label="Template category"
                className="px-2 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowSaveTemplateBar(false)}
                className="px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </form>
          )}

          {/* Scheduled Send Confirmation Strip */}
          {draft.scheduledFor && (
            <div className="px-4 sm:px-6 py-2 border-t border-slate-200 dark:border-slate-800 bg-blue-50/70 dark:bg-blue-950/40 flex items-center justify-between gap-2 text-xs shrink-0">
              <span className="text-blue-900 dark:text-blue-200 font-medium tabular-nums truncate">
                Queued for Smart Send · {draft.scheduledFor}
              </span>
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, scheduledFor: undefined }))}
                className="text-blue-700 dark:text-blue-300 hover:underline font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                Send immediately instead
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Full-Width Bottom Compose Action Bar */}
      <footer className="relative shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/95">
        <div className="w-full max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowScheduleMenu((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                Smart Schedule
              </button>

              {showScheduleMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-72 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1 z-20">
                  {smartSendAnalysis && (
                    <>
                      <div className="px-3 py-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-400 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <span>Smart Send · {smartSendAnalysis.timezoneAbbr}</span>
                        <span className="font-mono font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                          {smartSendAnalysis.hasHistoricalData
                            ? `~${smartSendAnalysis.medianReplyMinutes}m median`
                            : 'Timezone fit'}
                        </span>
                      </div>
                      {smartSendAnalysis.suggestions.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            setShowScheduleMenu(false);
                            if (draft.subject.trim()) {
                              handleSubmit(slot.scheduledFor);
                            } else {
                              setDraft((prev) => ({
                                ...prev,
                                scheduledFor: slot.scheduledFor,
                              }));
                            }
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer border-b border-slate-100/70 dark:border-slate-800/70 last:border-b-0"
                        >
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                            {slot.label}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                            {slot.senderLocalLabel}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            Recipient: {slot.recipientLocalLabel}
                          </div>
                        </button>
                      ))}
                    </>
                  )}
                  <div className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 border-y border-slate-100 dark:border-slate-800">
                    Standard delivery presets
                  </div>
                  {SCHEDULE_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setShowScheduleMenu(false);
                        if (draft.subject.trim()) {
                          handleSubmit(preset.value);
                        } else {
                          setDraft((prev) => ({ ...prev, scheduledFor: preset.value }));
                        }
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                        {preset.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {preset.value}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
              title="Attach files"
              aria-label="Attach files"
            >
              <Paperclip className="w-4 h-4" />
              <span className="hidden sm:inline">Attach</span>
            </button>
            <button
              type="button"
              onClick={handleAttachSampleSpec}
              className="hidden md:inline-flex items-center px-2.5 py-1.5 rounded text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Attach sample PDF
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowSaveTemplateBar((prev) => !prev);
                if (!newTemplateName && draft.subject.trim()) {
                  setNewTemplateName(draft.subject.trim().slice(0, 48));
                }
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              title="Save current draft as reusable template"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Save as Template</span>
            </button>
            <button
              type="button"
              onClick={() => onSaveDraft(draft)}
              className="px-3 py-2 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Save Draft
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap cursor-pointer"
              title="Discard draft and return to mailbox"
              aria-label="Discard draft"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">Discard</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
