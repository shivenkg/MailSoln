import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Cpu,
  Globe,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiEngineConfig,
  AiEngineGatewayState,
  AiEngineProvider,
  AiEngineSecretSlot,
  AiEngineTestResult,
} from '../types';
import {
  AI_PROVIDER_CATALOG,
  SECRET_SLOT_OPTIONS,
  deleteAiEngineConfig,
  fetchAiGatewayState,
  getProviderMetadata,
  saveAiEngineConfig,
  testAiEngineConnection,
  updateAiEngineRouting,
} from '../utils/aiEnginesClient';

interface AiEnginesGatewayPanelProps {
  gatewayState: AiEngineGatewayState | null;
  onGatewayStateChange: (nextState: AiEngineGatewayState) => void;
  onNotify: (message: string) => void;
  isModal?: boolean;
  onClose?: () => void;
}

export function AiEnginesGatewayPanel({
  gatewayState,
  onGatewayStateChange,
  onNotify,
  isModal = false,
  onClose,
}: AiEnginesGatewayPanelProps) {
  const [loading, setLoading] = useState(!gatewayState);
  const [error, setError] = useState<string | null>(null);
  const [testingEngineId, setTestingEngineId] = useState<string | null>(null);
  const [lastTestResult, setLastTestResult] = useState<AiEngineTestResult | null>(null);
  const [savingRouting, setSavingRouting] = useState(false);

  // Add / Edit form state
  const [showEditorForm, setShowEditorForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formProvider, setFormProvider] = useState<AiEngineProvider>('gemini');
  const [formName, setFormName] = useState('Google Gemini 4 Hydrogen');
  const [formModelId, setFormModelId] = useState('gemini-4-hydrogen');
  const [formEndpointUrl, setFormEndpointUrl] = useState(
    'https://generativelanguage.googleapis.com'
  );
  const [formSecretSlot, setFormSecretSlot] =
    useState<AiEngineSecretSlot>('GEMINI_API_KEY');
  const [formTimeoutMs, setFormTimeoutMs] = useState<number>(18000);
  const [formDescription, setFormDescription] = useState('');
  const [formSetAsActive, setFormSetAsActive] = useState(true);
  const [savingForm, setSavingForm] = useState(false);

  const loadGateway = async () => {
    setLoading(true);
    setError(null);
    try {
      const state = await fetchAiGatewayState();
      onGatewayStateChange(state);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load AI Engine API Gateway configuration.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!gatewayState) {
      void loadGateway();
    }
  }, []);

  const handleSelectProviderTemplate = (provider: AiEngineProvider) => {
    const meta = getProviderMetadata(provider);
    setFormProvider(provider);
    if (!editingId) {
      setFormName(`${meta.shortLabel} (${meta.defaultModelId})`);
      setFormModelId(meta.defaultModelId);
      setFormEndpointUrl(meta.defaultEndpointUrl);
      setFormSecretSlot(meta.defaultSecretSlot);
      setFormDescription(meta.protocolNote);
    }
  };

  const openAddNewEngine = (presetProvider: AiEngineProvider = 'claude') => {
    const meta = getProviderMetadata(presetProvider);
    setEditingId(undefined);
    setFormProvider(presetProvider);
    setFormName(`${meta.shortLabel} (${meta.defaultModelId})`);
    setFormModelId(meta.defaultModelId);
    setFormEndpointUrl(meta.defaultEndpointUrl);
    setFormSecretSlot(meta.defaultSecretSlot);
    setFormTimeoutMs(18000);
    setFormDescription(meta.protocolNote);
    setFormSetAsActive(true);
    setShowEditorForm(true);
  };

  const openEditEngine = (engine: AiEngineConfig) => {
    setEditingId(engine.id);
    setFormProvider(engine.provider);
    setFormName(engine.name);
    setFormModelId(engine.modelId);
    setFormEndpointUrl(engine.endpointUrl);
    setFormSecretSlot(engine.secretSlot);
    setFormTimeoutMs(engine.timeoutMs || 18000);
    setFormDescription(engine.description || '');
    setFormSetAsActive(
      gatewayState?.activeSummarizeEngineId === engine.id &&
        gatewayState?.activeQuickCategoryEngineId === engine.id
    );
    setShowEditorForm(true);
  };

  const handleSaveEngine = async (e: FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    setError(null);
    try {
      const { savedEngine, gateway } = await saveAiEngineConfig({
        id: editingId,
        name: formName.trim(),
        provider: formProvider,
        modelId: formModelId.trim(),
        endpointUrl: formEndpointUrl.trim(),
        secretSlot: formSecretSlot,
        timeoutMs: formTimeoutMs,
        description: formDescription.trim(),
        enabled: true,
        setAsActiveForAll: formSetAsActive,
      });
      onGatewayStateChange(gateway);
      setShowEditorForm(false);
      onNotify(
        `${editingId ? 'Updated' : 'Added'} AI engine connector "${savedEngine.name}" (${savedEngine.modelId}).`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to save AI engine connector.'
      );
    } finally {
      setSavingForm(false);
    }
  };

  const handleSetRouting = async (params: {
    activeSummarizeEngineId?: string;
    activeQuickCategoryEngineId?: string;
    autoFailoverToGemini?: boolean;
  }) => {
    setSavingRouting(true);
    setError(null);
    try {
      const next = await updateAiEngineRouting(params);
      onGatewayStateChange(next);
      onNotify('Updated active AI Engine API routing.');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to update AI Engine routing.'
      );
    } finally {
      setSavingRouting(false);
    }
  };

  const handleTestEngine = async (engine: AiEngineConfig) => {
    setTestingEngineId(engine.id);
    setError(null);
    try {
      const result = await testAiEngineConnection(engine.id);
      setLastTestResult(result);
      const refreshed = await fetchAiGatewayState();
      onGatewayStateChange(refreshed);
      onNotify(result.message);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : `Connection test failed for ${engine.name}.`
      );
    } finally {
      setTestingEngineId(null);
    }
  };

  const handleDeleteEngine = async (engine: AiEngineConfig) => {
    setError(null);
    try {
      const next = await deleteAiEngineConfig(engine.id);
      onGatewayStateChange(next);
      onNotify(`Removed custom AI engine connector "${engine.name}".`);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to remove AI engine connector.'
      );
    }
  };

  const activeProviderMeta = getProviderMetadata(formProvider);
  const engines = gatewayState?.engines ?? [];

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                Multi-Model AI Engine API Gateway (Gemini · Claude · ChatGPT · Llama LLM · Custom OpenAI)
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
                <Sparkles className="w-3 h-3" />
                {engines.length} Engines Configured
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Connect and route mailbox AI Thread Summarization and Quick Category folder triage to Google Gemini, Anthropic Claude, OpenAI ChatGPT, Meta Llama (Groq / Together / Ollama / vLLM), or any OpenAI-compatible LLM API.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadGateway()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => openAddNewEngine('claude')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add AI Engine API</span>
          </button>
          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
              aria-label="Close AI Engine API Manager"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-5 space-y-4 text-xs">
        {/* Quick Add Provider Preset Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
            Quick-add AI Engine API preset:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {AI_PROVIDER_CATALOG.map((meta) => (
              <button
                key={meta.provider}
                type="button"
                onClick={() => openAddNewEngine(meta.provider)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-blue-500 dark:hover:border-blue-400 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <Plus className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                <span>{meta.shortLabel}</span>
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950 text-red-800 dark:text-red-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Active Task Routing Bar */}
        {gatewayState && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                Active Engine · AI Thread Summarization
              </label>
              <select
                disabled={savingRouting}
                value={gatewayState.activeSummarizeEngineId}
                onChange={(e) =>
                  void handleSetRouting({ activeSummarizeEngineId: e.target.value })
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {engines.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.name} ({eng.modelId})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                Active Engine · AI Quick Category Triage
              </label>
              <select
                disabled={savingRouting}
                value={gatewayState.activeQuickCategoryEngineId}
                onChange={(e) =>
                  void handleSetRouting({
                    activeQuickCategoryEngineId: e.target.value,
                  })
                }
                className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium text-slate-900 dark:text-slate-100"
              >
                {engines.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.name} ({eng.modelId})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                High-Availability Failover Policy
              </span>
              <label className="inline-flex items-center gap-2 mt-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={savingRouting}
                  checked={gatewayState.autoFailoverToGemini}
                  onChange={(e) =>
                    void handleSetRouting({
                      autoFailoverToGemini: e.target.checked,
                    })
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-700 text-blue-700 focus:ring-blue-600"
                />
                <span className="text-xs text-slate-700 dark:text-slate-200">
                  Auto-failover to Google Gemini if external LLM is unreachable
                </span>
              </label>
            </div>
          </div>
        )}

        {/* Add / Edit AI Engine Connector Form (Calibrated for Both Light & Dark Themes) */}
        {showEditorForm && (
          <form
            onSubmit={handleSaveEngine}
            className="p-5 rounded-lg border-2 border-blue-600 dark:border-blue-500 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 space-y-4 shadow-md"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-950 dark:text-white">
                  {editingId
                    ? 'Edit AI Engine API Connector'
                    : 'Add New AI Engine API Connector (Gemini, Claude, ChatGPT, Llama, or Custom LLM)'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {activeProviderMeta.protocolNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditorForm(false)}
                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
                aria-label="Close connector editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Provider Family Buttons */}
            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-2">
                1. Select AI Engine Provider Family
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {AI_PROVIDER_CATALOG.map((meta) => {
                  const selected = formProvider === meta.provider;
                  return (
                    <button
                      key={meta.provider}
                      type="button"
                      onClick={() => handleSelectProviderTemplate(meta.provider)}
                      className={`px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-blue-600 dark:border-blue-400 bg-blue-700 text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 hover:border-blue-500 dark:hover:border-blue-400'
                      }`}
                    >
                      <div
                        className={`text-xs font-bold ${
                          selected ? 'text-white' : 'text-slate-950 dark:text-white'
                        }`}
                      >
                        {meta.shortLabel}
                      </div>
                      <div
                        className={`text-[11px] truncate mt-0.5 ${
                          selected
                            ? 'text-blue-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {meta.vendor}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                  2. Connector Display Name
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Anthropic Claude Sonnet 4.5"
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-950 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                  3. Model Identifier
                </label>
                <input
                  type="text"
                  required
                  value={formModelId}
                  onChange={(e) => setFormModelId(e.target.value)}
                  placeholder={activeProviderMeta.defaultModelId}
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-slate-950 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {activeProviderMeta.suggestedModels.map((mod) => {
                    const isCurrentModel = formModelId === mod;
                    return (
                      <button
                        key={mod}
                        type="button"
                        onClick={() => setFormModelId(mod)}
                        className={`px-2 py-0.5 rounded border text-[10.5px] font-mono transition-colors cursor-pointer ${
                          isCurrentModel
                            ? 'border-blue-600 dark:border-blue-400 bg-blue-700 text-white font-semibold'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:border-blue-500 dark:hover:border-blue-400'
                        }`}
                      >
                        {mod}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                  4. Server Secret Binding (Settings &gt; Secrets)
                </label>
                <select
                  value={formSecretSlot}
                  onChange={(e) =>
                    setFormSecretSlot(e.target.value as AiEngineSecretSlot)
                  }
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-slate-950 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
                >
                  {SECRET_SLOT_OPTIONS.map((opt) => {
                    const isConfigured =
                      gatewayState?.secretSlotsStatus?.[opt.slot] ?? false;
                    return (
                      <option key={opt.slot} value={opt.slot}>
                        {opt.slot}{' '}
                        {opt.slot === 'NONE_LOCAL'
                          ? '(Local No-Auth)'
                          : isConfigured
                            ? '(Configured on Server)'
                            : '(Set in Settings > Secrets)'}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                  5. API Endpoint URL
                </label>
                <input
                  type="text"
                  required
                  value={formEndpointUrl}
                  onChange={(e) => setFormEndpointUrl(e.target.value)}
                  placeholder={activeProviderMeta.defaultEndpointUrl}
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-slate-950 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
                />
                {formProvider === 'llama' && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px]">
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      Llama Endpoint Presets:
                    </span>
                    {[
                      {
                        label: 'Groq Cloud',
                        url: 'https://api.groq.com/openai/v1/chat/completions',
                      },
                      {
                        label: 'Together AI',
                        url: 'https://api.together.xyz/v1/chat/completions',
                      },
                      {
                        label: 'OpenRouter',
                        url: 'https://openrouter.ai/api/v1/chat/completions',
                      },
                      {
                        label: 'Local Ollama',
                        url: 'http://127.0.0.1:11434/v1/chat/completions',
                      },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setFormEndpointUrl(preset.url)}
                        className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:border-blue-500 text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                  Timeout (ms)
                </label>
                <input
                  type="number"
                  min={3000}
                  max={60000}
                  step={1000}
                  value={formTimeoutMs}
                  onChange={(e) => setFormTimeoutMs(Number(e.target.value) || 18000)}
                  className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-slate-950 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100 mb-1.5">
                Description / Notes
              </label>
              <input
                type="text"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Purpose, compliance region, or routing note..."
                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-950 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSetAsActive}
                  onChange={(e) => setFormSetAsActive(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-700 text-blue-700 focus:ring-blue-600"
                />
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  Set as active engine for AI Thread Summarization &amp; Quick Category immediately
                </span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowEditorForm(false)}
                  className="px-3.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-semibold cursor-pointer"
                >
                  {savingForm ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>{editingId ? 'Save Engine Changes' : 'Save AI Engine API'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Last Live Connection Test Output */}
        {lastTestResult && (
          <div
            className={`px-3.5 py-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
              lastTestResult.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {lastTestResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <div className="min-w-0">
                <span className="font-semibold">{lastTestResult.engineName}</span>
                <span className="mx-1.5">·</span>
                <span>{lastTestResult.message}</span>
                {lastTestResult.sampleOutput && (
                  <span className="ml-2 font-mono text-[11px] opacity-80">
                    {lastTestResult.sampleOutput}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastTestResult(null)}
              className="text-[11px] font-medium underline cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* Engines Registry Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <th className="py-2.5 px-3">AI Engine &amp; Provider</th>
                <th className="py-2.5 px-3">Model ID &amp; Endpoint</th>
                <th className="py-2.5 px-3">Server Secret Slot</th>
                <th className="py-2.5 px-3">Active Roles</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-950">
              {engines.map((engine) => {
                const meta = getProviderMetadata(engine.provider);
                const isSummarizeActive =
                  gatewayState?.activeSummarizeEngineId === engine.id;
                const isQuickCatActive =
                  gatewayState?.activeQuickCategoryEngineId === engine.id;
                const isTesting = testingEngineId === engine.id;

                return (
                  <tr
                    key={engine.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                  >
                    <td className="py-2.5 px-3 align-top">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-semibold ${meta.badgeClasses}`}
                        >
                          {meta.shortLabel}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {engine.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
                        {engine.description}
                      </p>
                    </td>

                    <td className="py-2.5 px-3 align-top font-mono">
                      <div className="text-slate-900 dark:text-slate-100 font-semibold">
                        {engine.modelId}
                      </div>
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate max-w-xs flex items-center gap-1 mt-0.5">
                        <Globe className="w-3 h-3 shrink-0" />
                        <span className="truncate">{engine.endpointUrl}</span>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-top">
                      <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                        <Server className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{engine.secretSlot}</span>
                      </div>
                      <div className="mt-0.5">
                        {engine.secretSlot === 'NONE_LOCAL' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-700 dark:text-blue-300">
                            <ShieldCheck className="w-3 h-3" />
                            Local VPC / No Secret Needed
                          </span>
                        ) : engine.secretConfigured ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" />
                            Server Secret Ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                            <AlertCircle className="w-3 h-3" />
                            Set in Settings &gt; Secrets
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-3 align-top">
                      <div className="flex flex-wrap items-center gap-1">
                        {isSummarizeActive && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200 border border-blue-200 dark:border-blue-800 text-[10px] font-semibold">
                            <Sparkles className="w-2.5 h-2.5" />
                            Summarize Active
                          </span>
                        )}
                        {isQuickCatActive && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold">
                            <Check className="w-2.5 h-2.5" />
                            Quick Category Active
                          </span>
                        )}
                        {!isSummarizeActive && !isQuickCatActive && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleSetRouting({
                                activeSummarizeEngineId: engine.id,
                                activeQuickCategoryEngineId: engine.id,
                              })
                            }
                            className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 text-[10.5px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            Use for All AI Tasks
                          </button>
                        )}
                      </div>
                      {engine.lastTestMessage && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate max-w-[210px]">
                          {engine.lastTestMessage}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-3 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleTestEngine(engine)}
                          disabled={isTesting}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                          title="Run live server-side API connection test"
                        >
                          {isTesting ? (
                            <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                          ) : (
                            <Play className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                          )}
                          <span>Test API</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditEngine(engine)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                          title="Edit model ID, endpoint URL, or secret slot"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        {!engine.isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteEngine(engine)}
                            className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-red-700 hover:border-red-300 dark:hover:text-red-400 cursor-pointer"
                            title="Delete custom AI engine connector"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
