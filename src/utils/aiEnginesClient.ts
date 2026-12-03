import {
  AiEngineConfig,
  AiEngineGatewayState,
  AiEngineProvider,
  AiEngineSecretSlot,
  AiEngineTestResult,
} from '../types';
import { getAuthToken } from './authClient';

export interface AiProviderMetadata {
  provider: AiEngineProvider;
  label: string;
  shortLabel: string;
  vendor: string;
  defaultEndpointUrl: string;
  defaultModelId: string;
  suggestedModels: string[];
  defaultSecretSlot: AiEngineSecretSlot;
  badgeClasses: string;
  protocolNote: string;
}

export const AI_PROVIDER_CATALOG: AiProviderMetadata[] = [
  {
    provider: 'gemini',
    label: 'Google Gemini (@google/genai)',
    shortLabel: 'Gemini',
    vendor: 'Google DeepMind',
    defaultEndpointUrl: 'https://generativelanguage.googleapis.com',
    defaultModelId: 'gemini-4-hydrogen',
    suggestedModels: [
      'gemini-4-hydrogen',
      'gemini-4-neon',
      'gemini-4-carbon',
      'gemini-3.1-flash-lite',
    ],
    defaultSecretSlot: 'GEMINI_API_KEY',
    badgeClasses:
      'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800',
    protocolNote: 'Executes server-side via official @google/genai SDK with structured JSON schema.',
  },
  {
    provider: 'claude',
    label: 'Anthropic Claude (Messages API)',
    shortLabel: 'Claude',
    vendor: 'Anthropic',
    defaultEndpointUrl: 'https://api.anthropic.com/v1/messages',
    defaultModelId: 'claude-sonnet-4-5-20250929',
    suggestedModels: [
      'claude-sonnet-4-5-20250929',
      'claude-opus-4-5-20251101',
      'claude-haiku-4-5-20251001',
      'claude-3-7-sonnet-latest',
    ],
    defaultSecretSlot: 'ANTHROPIC_API_KEY',
    badgeClasses:
      'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800',
    protocolNote: 'Uses Anthropic REST /v1/messages endpoint with anthropic-version 2023-06-01.',
  },
  {
    provider: 'chatgpt',
    label: 'OpenAI ChatGPT (Chat Completions)',
    shortLabel: 'ChatGPT',
    vendor: 'OpenAI',
    defaultEndpointUrl: 'https://api.openai.com/v1/chat/completions',
    defaultModelId: 'gpt-4.1',
    suggestedModels: ['gpt-4.1', 'gpt-4.1-mini', 'gpt-4o', 'gpt-4o-mini', 'o4-mini'],
    defaultSecretSlot: 'OPENAI_API_KEY',
    badgeClasses:
      'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800',
    protocolNote: 'Uses OpenAI /v1/chat/completions with response_format: json_object.',
  },
  {
    provider: 'llama',
    label: 'Meta Llama LLM (Cloud or Local Ollama/vLLM)',
    shortLabel: 'Llama LLM',
    vendor: 'Meta / Open-Weights',
    defaultEndpointUrl: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModelId: 'llama-3.3-70b-versatile',
    suggestedModels: [
      'llama-3.3-70b-versatile',
      'meta-llama/Llama-4-Maverick-17B-128E-Instruct',
      'meta-llama/Llama-3.3-70B-Instruct-Turbo',
      'llama3.2:latest',
      'llama3.1:70b',
    ],
    defaultSecretSlot: 'LLAMA_API_KEY',
    badgeClasses:
      'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800',
    protocolNote:
      'Compatible with Groq, Together AI, Fireworks, OpenRouter, or self-hosted Ollama / vLLM.',
  },
  {
    provider: 'custom_openai',
    label: 'Custom / Other LLM (Mistral, DeepSeek, Qwen, Sovereign Gateway)',
    shortLabel: 'Custom LLM',
    vendor: 'OpenAI-Compatible REST API',
    defaultEndpointUrl: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModelId: 'mistralai/mistral-large-2411',
    suggestedModels: [
      'mistralai/mistral-large-2411',
      'deepseek/deepseek-v3',
      'qwen/qwen-2.5-72b-instruct',
      'cohere/command-r-plus',
    ],
    defaultSecretSlot: 'CUSTOM_LLM_API_KEY',
    badgeClasses:
      'bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    protocolNote:
      'Connects to any OpenAI-compatible /v1/chat/completions endpoint in cloud or private VPC.',
  },
];

export const SECRET_SLOT_OPTIONS: Array<{
  slot: AiEngineSecretSlot;
  label: string;
  description: string;
}> = [
  {
    slot: 'GEMINI_API_KEY',
    label: 'GEMINI_API_KEY (Server Secret)',
    description: 'Google Gemini API secret injected via AI Studio Settings > Secrets',
  },
  {
    slot: 'ANTHROPIC_API_KEY',
    label: 'ANTHROPIC_API_KEY (Server Secret)',
    description: 'Anthropic Claude API secret configured in server environment / Secrets',
  },
  {
    slot: 'OPENAI_API_KEY',
    label: 'OPENAI_API_KEY (Server Secret)',
    description: 'OpenAI ChatGPT API secret configured in server environment / Secrets',
  },
  {
    slot: 'LLAMA_API_KEY',
    label: 'LLAMA_API_KEY (Server Secret)',
    description: 'Meta Llama cloud provider secret (Groq, Together AI, Fireworks, OpenRouter)',
  },
  {
    slot: 'CUSTOM_LLM_API_KEY',
    label: 'CUSTOM_LLM_API_KEY (Server Secret)',
    description: 'Custom OpenAI-compatible LLM gateway bearer secret',
  },
  {
    slot: 'NONE_LOCAL',
    label: 'No Secret Required (Local Ollama / Private VPC vLLM)',
    description: 'For local http://127.0.0.1:11434 or internal VPC endpoints without bearer auth',
  },
];

export function getProviderMetadata(provider: AiEngineProvider): AiProviderMetadata {
  return (
    AI_PROVIDER_CATALOG.find((p) => p.provider === provider) ?? AI_PROVIDER_CATALOG[0]
  );
}

function buildAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function fetchAiGatewayState(): Promise<AiEngineGatewayState> {
  const response = await fetch('/api/ai/engines', {
    method: 'GET',
    headers: buildAuthHeaders(),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    const msg =
      payload && typeof payload.error === 'string'
        ? payload.error
        : `Unable to load AI Engine Gateway configuration (HTTP ${response.status}).`;
    throw new Error(msg);
  }
  return payload as AiEngineGatewayState;
}

export async function updateAiEngineRouting(params: {
  activeSummarizeEngineId?: string;
  activeQuickCategoryEngineId?: string;
  autoFailoverToGemini?: boolean;
}): Promise<AiEngineGatewayState> {
  const response = await fetch('/api/ai/engines/routing', {
    method: 'PUT',
    headers: buildAuthHeaders(),
    body: JSON.stringify(params),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    const msg =
      payload && typeof payload.error === 'string'
        ? payload.error
        : 'Unable to update AI Engine routing.';
    throw new Error(msg);
  }
  return payload as AiEngineGatewayState;
}

export async function saveAiEngineConfig(params: {
  id?: string;
  name: string;
  provider: AiEngineProvider;
  modelId: string;
  endpointUrl: string;
  secretSlot: AiEngineSecretSlot;
  enabled?: boolean;
  description?: string;
  timeoutMs?: number;
  setAsActiveForAll?: boolean;
}): Promise<{ savedEngine: AiEngineConfig; gateway: AiEngineGatewayState }> {
  const response = await fetch('/api/ai/engines', {
    method: 'POST',
    headers: buildAuthHeaders(),
    body: JSON.stringify(params),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    const msg =
      payload && typeof payload.error === 'string'
        ? payload.error
        : 'Unable to save AI Engine API connector.';
    throw new Error(msg);
  }
  return payload as { savedEngine: AiEngineConfig; gateway: AiEngineGatewayState };
}

export async function deleteAiEngineConfig(engineId: string): Promise<AiEngineGatewayState> {
  const response = await fetch(`/api/ai/engines/${encodeURIComponent(engineId)}`, {
    method: 'DELETE',
    headers: buildAuthHeaders(),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    const msg =
      payload && typeof payload.error === 'string'
        ? payload.error
        : 'Unable to delete AI Engine connector.';
    throw new Error(msg);
  }
  return payload as AiEngineGatewayState;
}

export async function testAiEngineConnection(engineId: string): Promise<AiEngineTestResult> {
  const response = await fetch('/api/ai/engines/test', {
    method: 'POST',
    headers: buildAuthHeaders(),
    body: JSON.stringify({ engineId }),
  });
  const payload = await response.json().catch(() => null);
  if (!payload) {
    throw new Error(`Unable to test AI engine connection (HTTP ${response.status}).`);
  }
  return payload as AiEngineTestResult;
}
