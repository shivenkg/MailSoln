import { useState, useRef } from 'react';
import {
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
  Maximize2,
  Minimize2,
  FileText,
} from 'lucide-react';
import { ComposeDraft, EmailAttachment, EmailSignature } from '../types';

interface ComposeModalProps {
  initialDraft: ComposeDraft;
  signatures: EmailSignature[];
  onClose: () => void;
  onSend: (draft: ComposeDraft) => void;
  onSaveDraft: (draft: ComposeDraft) => void;
}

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
  onClose,
  onSend,
  onSaveDraft,
}: ComposeModalProps) {
  const [draft, setDraft] = useState<ComposeDraft>(initialDraft);
  const [showCcBcc, setShowCcBcc] = useState(Boolean(initialDraft.cc || initialDraft.bcc));
  const [expanded, setExpanded] = useState(false);
  const [showScheduleMenu, setShowScheduleMenu] = useState(false);
  const [validationError, setValidationError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSignature = signatures.find((s) => s.id === draft.signatureId);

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
      filename: 'Meridian-SMTP-Compliance-Summary.pdf',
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

  const handleSubmit = (scheduledFor?: string) => {
    if (!draft.to.trim()) {
      setValidationError('Enter at least one recipient email address.');
      return;
    }
    if (!draft.subject.trim()) {
      setValidationError('Add a subject line before sending.');
      return;
    }
    setValidationError('');
    const finalBody = activeSignature
      ? `${draft.body.trim()}\n\n--\n${activeSignature.content}`
      : draft.body.trim();
    onSend({
      ...draft,
      body: finalBody,
      scheduledFor,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-950/25 p-3 sm:p-5 dark:bg-slate-950/60"
      role="dialog"
      aria-modal="true"
      aria-label="Compose message"
    >
      <div
        className={`flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden transition-all duration-150 ${
          expanded
            ? 'w-full max-w-4xl h-[86vh] m-auto'
            : 'w-full max-w-2xl h-[620px] max-h-[90vh]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {draft.replyToThreadId ? 'Reply to Conversation' : 'New Message'}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={expanded ? 'Compact view' : 'Expand composer'}
              aria-label={expanded ? 'Compact view' : 'Expand composer'}
            >
              {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (draft.to.trim() || draft.subject.trim() || draft.body.trim()) {
                  onSaveDraft(draft);
                } else {
                  onClose();
                }
              }}
              className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Save draft and close"
              aria-label="Save draft and close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Address Fields */}
        <div className="px-4 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          <div className="flex items-center gap-3 py-2">
            <label htmlFor="compose-to" className="w-14 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
              To
            </label>
            <input
              id="compose-to"
              type="text"
              value={draft.to}
              onChange={(e) => setDraft((prev) => ({ ...prev, to: e.target.value }))}
              placeholder="recipient@acme-corp.com"
              className="flex-1 bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none text-sm"
            />
            {!showCcBcc && (
              <button
                type="button"
                onClick={() => setShowCcBcc(true)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
              >
                CC / BCC
              </button>
            )}
          </div>

          {showCcBcc && (
            <>
              <div className="flex items-center gap-3 py-2">
                <label htmlFor="compose-cc" className="w-14 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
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
              <div className="flex items-center gap-3 py-2">
                <label htmlFor="compose-bcc" className="w-14 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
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

          <div className="flex items-center gap-3 py-2">
            <label htmlFor="compose-subject" className="w-14 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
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
          </div>
        </div>

        {/* Formatting Toolbar */}
        <div className="flex items-center justify-between gap-2 px-4 py-1.5 border-y border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => applyFormat('**')}
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
              title="Bold"
              aria-label="Bold"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormat('_')}
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
              title="Italic"
              aria-label="Italic"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormat('\n- ', '')}
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
              title="Bullet list"
              aria-label="Bullet list"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormat('\n> ', '')}
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
              title="Quote"
              aria-label="Quote"
            >
              <Quote className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyFormat('`')}
              className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
              title="Inline code"
              aria-label="Inline code"
            >
              <Code className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <label htmlFor="compose-sig" className="hidden sm:inline whitespace-nowrap">
              Signature
            </label>
            <select
              id="compose-sig"
              value={draft.signatureId}
              onChange={(e) => setDraft((prev) => ({ ...prev, signatureId: e.target.value }))}
              className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-600"
            >
              <option value="">No signature</option>
              {signatures.map((sig) => (
                <option key={sig.id} value={sig.id}>
                  {sig.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Body Editor */}
        <div className="flex-1 flex flex-col overflow-y-auto p-4 gap-3">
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
            className="flex-1 w-full min-h-[180px] resize-none bg-transparent text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />

          {activeSignature && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 whitespace-pre-line">
              {activeSignature.content}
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
                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                    aria-label={`Remove ${att.filename}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="relative flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSubmit()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowScheduleMenu((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                Schedule
              </button>

              {showScheduleMenu && (
                <div className="absolute bottom-full left-0 mb-2 w-60 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1 z-20">
                  <div className="px-3 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    Schedule outbound delivery
                  </div>
                  {SCHEDULE_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setShowScheduleMenu(false);
                        handleSubmit(preset.value);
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
              className="p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Attach files"
              aria-label="Attach files"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleAttachSampleSpec}
              className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Attach sample PDF
            </button>
          </div>

          <div className="flex items-center gap-2">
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
              className="p-2 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              title="Discard draft"
              aria-label="Discard draft"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
