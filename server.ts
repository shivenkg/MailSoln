import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseCliFlag(flagName: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === flagName && i + 1 < args.length) {
      return args[i + 1];
    }
    if (arg.startsWith(`${flagName}=`)) {
      return arg.slice(flagName.length + 1);
    }
  }
  return undefined;
}

const cliPort = Number(parseCliFlag('--port'));
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : Number(process.env.PORT) || 3000;
const HOST = parseCliFlag('--host') || '0.0.0.0';
const MODEL_ID = 'gemini-4-hydrogen';

// Server-only HMAC signing key (reads env with in-memory 256-bit fallback)
const SESSION_SIGNING_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

type MailboxUserRole = 'Super Admin' | 'Tenant Admin' | 'Security Auditor' | 'Member';
type DnsAccessLevel = 'none' | 'read' | 'verify' | 'manage';

const ALLOWED_ROLES = new Set<MailboxUserRole>([
  'Super Admin',
  'Tenant Admin',
  'Security Auditor',
  'Member',
]);

const ALLOWED_DNS_ACCESS_LEVELS = new Set<DnsAccessLevel>([
  'none',
  'read',
  'verify',
  'manage',
]);

const ALLOWED_RBAC_PERMISSIONS = new Set<string>([
  'manage_domains_dns',
  'provision_mailboxes',
  'manage_dlp',
  'manage_rbac',
  'view_message_trace',
  'manage_quarantine',
  'manage_retention',
  'manage_auth_providers',
]);

const DOMAIN_FQDN_REGEX =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

function sanitizeDomainList(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().toLowerCase();
    if (!clean || clean.length > 253 || !DOMAIN_FQDN_REGEX.test(clean) || seen.has(clean)) {
      continue;
    }
    seen.add(clean);
    out.push(clean);
    if (out.length >= 25) break;
  }
  return out;
}

interface DirectoryMailboxAccount {
  name: string;
  email: string;
  aliases?: string[];
  title: string;
  department: string;
  tenantId: string;
  tenantName: string;
  role: MailboxUserRole;
  avatar?: string;
  quotaUsedGb: number;
  quotaLimitGb: number;
  allowedDomains?: string[];
  dnsAccessLevel?: DnsAccessLevel;
  permissions?: string[];
}

interface StoredRegisteredAccount extends DirectoryMailboxAccount {
  passwordHash: string;
}

interface SessionTokenPayload {
  sub: string;
  name: string;
  title: string;
  department: string;
  tenantId: string;
  tenantName: string;
  role: MailboxUserRole;
  avatar?: string;
  quotaUsedGb: number;
  quotaLimitGb: number;
  authMethod: 'Password' | 'Workspace Setup' | 'Registered Account' | 'Super Admin Switchover';
  sessionStartedAt: string;
  impersonatedBy?: string;
  iat: number;
  exp: number;
  jti: string;
}

interface AuthenticatedRequest extends Request {
  authSession?: SessionTokenPayload;
}

const DIRECTORY_ACCOUNTS: DirectoryMailboxAccount[] = [
  {
    name: 'Claire Vance',
    email: 'claire.vance@acme-corp.com',
    aliases: ['cvance@acme-corp.com'],
    title: 'VP of Infrastructure & Mail Platform',
    department: 'Platform Engineering',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Super Admin',
    avatar: '/src/assets/images/avatar_claire_vance_1795810755236.jpg',
    quotaUsedGb: 14.2,
    quotaLimitGb: 50,
  },
  {
    name: 'Marcus Chen',
    email: 'marcus.chen@acme-corp.com',
    aliases: ['ciso@acme-corp.com'],
    title: 'Principal Security Architect',
    department: 'Information Security',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Security Auditor',
    avatar: '/src/assets/images/avatar_marcus_chen_1795810756390.jpg',
    quotaUsedGb: 22.8,
    quotaLimitGb: 50,
  },
  {
    name: 'Elena Rostova',
    email: 'elena.rostova@acme-corp.com',
    aliases: ['cfo@acme-corp.com'],
    title: 'Chief Financial Officer',
    department: 'Finance & Treasury',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Tenant Admin',
    avatar: '/src/assets/images/avatar_elena_rostova_1795810756780.jpg',
    quotaUsedGb: 38.6,
    quotaLimitGb: 100,
  },
  {
    name: 'David Okafor',
    email: 'david.okafor@acme-corp.com',
    aliases: ['postmaster@acme-corp.com'],
    title: 'Principal Messaging Architect',
    department: 'Platform Engineering',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Tenant Admin',
    avatar: '/src/assets/images/avatar_david_okafor_1795810756919.jpg',
    quotaUsedGb: 19.4,
    quotaLimitGb: 50,
  },
  {
    name: 'Jordan Mercer',
    email: 'jordan.mercer@acme-corp.com',
    aliases: ['j.mercer@acme-corp.com'],
    title: 'Vendor Procurement Lead',
    department: 'Procurement',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Member',
    quotaUsedGb: 41.2,
    quotaLimitGb: 50,
  },
  {
    name: 'Samira Al-Mansoor',
    email: 'samira.almansoor@acme-corp.com',
    title: 'Enterprise Account Executive',
    department: 'Enterprise Sales',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Member',
    quotaUsedGb: 6.1,
    quotaLimitGb: 50,
  },
  {
    name: 'Priya Subramanian',
    email: 'priya.s@acme-corp.com',
    aliases: ['iam-lead@acme-corp.com'],
    title: 'IAM Engineering Lead',
    department: 'Identity & Access',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Member',
    quotaUsedGb: 45.6,
    quotaLimitGb: 50,
  },
  {
    name: 'Hannah Lindholm',
    email: 'hannah.lindholm@acme-corp.com',
    aliases: ['counsel@acme-corp.com'],
    title: 'Deputy General Counsel',
    department: 'Legal & Compliance',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Member',
    quotaUsedGb: 96.4,
    quotaLimitGb: 100,
  },
  {
    name: 'Arthur Pendelton',
    email: 'a.pendelton@northstarfin.com',
    aliases: ['compliance@northstarfin.com'],
    title: 'VP of Compliance & IT',
    department: 'Compliance & IT',
    tenantId: 'ten-northstar',
    tenantName: 'Northstar Financial',
    role: 'Tenant Admin',
    quotaUsedGb: 29.4,
    quotaLimitGb: 100,
  },
  {
    name: 'Nadia Benali',
    email: 'n.benali@northstarfin.com',
    title: 'Managing Director',
    department: 'Institutional Equities',
    tenantId: 'ten-northstar',
    tenantName: 'Northstar Financial',
    role: 'Member',
    quotaUsedGb: 44.1,
    quotaLimitGb: 100,
  },
  {
    name: 'Malcolm Vance-Hayes',
    email: 'm.vancehayes@northstarfin.com',
    title: 'Senior Fixed Income Trader',
    department: 'Fixed Income Desk',
    tenantId: 'ten-northstar',
    tenantName: 'Northstar Financial',
    role: 'Member',
    quotaUsedGb: 91.8,
    quotaLimitGb: 100,
  },
  {
    name: 'Dr. Lukas Weber',
    email: 'l.weber@kestrelbio.eu',
    aliases: ['clinical-ops@kestrelbio.eu'],
    title: 'Head of Clinical Data Systems',
    department: 'Clinical Data Systems',
    tenantId: 'ten-kestrel',
    tenantName: 'Kestrel BioLabs',
    role: 'Tenant Admin',
    quotaUsedGb: 18.7,
    quotaLimitGb: 50,
  },
];

const DEFAULT_USER_PASSWORD = 'admin321';
const DEFAULT_SUPERADMIN_PASSWORD = 'admin#321';

let claimedWorkspacePasswordHash: string | null = null;
let superAdminOverrideHash: string | null = null;
let isClaimingInitialSetup = false;
const registeredAccounts = new Map<string, StoredRegisteredAccount>();
const defaultUserPasswordHashes = new Map<string, string>();
const userPasswordHashes = new Map<string, string>();
const revokedTokenJtis = new Map<string, number>();
const authAttemptsByIp = new Map<string, number[]>();

interface StoredResetToken {
  tokenHash: string;
  accountEmail: string;
  recoveryEmail: string;
  expiresAt: number;
  createdAt: number;
}

const passwordResetTokens = new Map<string, StoredResetToken>();
const RESET_TOKEN_TTL_MS = 1000 * 60 * 15; // 15 minutes

function getPrimaryRecoveryEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const [localPart = 'user', domain = 'alphanova-mail.net'] = normalized.split('@');
  const domainRoot = domain.split('.')[0] || 'enterprise';
  return `${localPart}.recovery@${domainRoot}-vault.net`;
}

function maskEmailAddress(email: string): string {
  const [localPart = '', domain = ''] = email.split('@');
  if (!domain) return '***';
  const visible = localPart.slice(0, Math.min(2, localPart.length));
  return `${visible}${'*'.repeat(Math.max(3, Math.min(6, localPart.length - visible.length)))}@${domain}`;
}

function findDirectoryAccountByEmail(email: string): DirectoryMailboxAccount | undefined {
  const normalized = email.trim().toLowerCase();
  return DIRECTORY_ACCOUNTS.find(
    (acct) =>
      acct.email.toLowerCase() === normalized ||
      acct.aliases?.some((alias) => alias.toLowerCase() === normalized)
  );
}

function getDefaultPasswordForRole(role: MailboxUserRole): string {
  return role === 'Super Admin' ? DEFAULT_SUPERADMIN_PASSWORD : DEFAULT_USER_PASSWORD;
}

function getConfiguredEnvPassword(): string {
  return process.env.ALPHANOVA_MAILBOX_PASSWORD?.trim() || '';
}

function getConfiguredEnvSuperAdminPassword(): string {
  return process.env.ALPHANOVA_SUPERADMIN_PASSWORD?.trim() || '';
}

function isEnvPasswordConfigured(): boolean {
  return getConfiguredEnvPassword().length > 0;
}

function hashPasswordScrypt(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

function verifyPasswordScrypt(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const parts = storedHash.split(':');
    if (parts.length !== 2) {
      resolve(false);
      return;
    }
    const [salt, keyHex] = parts;
    const expected = Buffer.from(keyHex, 'hex');
    if (expected.length !== 64) {
      resolve(false);
      return;
    }
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, derivedKey) => {
      if (err || derivedKey.length !== expected.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(derivedKey, expected));
    });
  });
}

function verifyConstantTimeString(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(payload: SessionTokenPayload): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function pruneRevokedTokens(nowMs: number): void {
  for (const [jti, exp] of revokedTokenJtis.entries()) {
    if (exp <= nowMs) {
      revokedTokenJtis.delete(jti);
    }
  }
}

function verifySessionToken(token: string): SessionTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    const now = Date.now();
    pruneRevokedTokens(now);
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp <= now) return null;
    if (revokedTokenJtis.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/);
  return match ? match[1] : null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in to AlphaNova Mail.' });
    return;
  }
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Your mailbox session expired or was signed out. Please sign in again.' });
    return;
  }
  req.authSession = session;
  next();
}

function isRateLimited(req: Request): boolean {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const recent = (authAttemptsByIp.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  recent.push(now);
  authAttemptsByIp.set(ip, recent);
  return recent.length > 25;
}

function buildSessionResponse(
  account: DirectoryMailboxAccount,
  authMethod: SessionTokenPayload['authMethod'],
  impersonatedBy?: string
) {
  const now = Date.now();
  const sessionStartedAt = new Date(now).toISOString();
  const payload: SessionTokenPayload = {
    sub: account.email,
    name: account.name,
    title: account.title,
    department: account.department,
    tenantId: account.tenantId,
    tenantName: account.tenantName,
    role: account.role,
    avatar: account.avatar,
    quotaUsedGb: account.quotaUsedGb,
    quotaLimitGb: account.quotaLimitGb,
    authMethod,
    sessionStartedAt,
    impersonatedBy,
    iat: now,
    exp: now + SESSION_TTL_MS,
    jti: crypto.randomUUID(),
  };

  const token = signSessionToken(payload);
  return {
    token,
    expiresAt: new Date(payload.exp).toISOString(),
    user: {
      name: payload.name,
      email: payload.sub,
      title: payload.title,
      department: payload.department,
      tenantId: payload.tenantId,
      tenantName: payload.tenantName,
      role: payload.role,
      avatar: payload.avatar,
      quotaUsedGb: payload.quotaUsedGb,
      quotaLimitGb: payload.quotaLimitGb,
      authMethod: payload.authMethod,
      sessionStartedAt: payload.sessionStartedAt,
      impersonatedBy: payload.impersonatedBy,
    },
  };
}

function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

interface QuickCategoryRequestBody {
  subject?: unknown;
  senderName?: unknown;
  senderEmail?: unknown;
  snippet?: unknown;
  existingFolders?: unknown;
  engineId?: unknown;
}

interface ParsedQuickCategoryResponse {
  primaryFolder: string;
  rationale: string;
  suggestions: Array<{
    folder: string;
    isExisting: boolean;
    reason: string;
  }>;
}

interface SummarizeThreadMessageInput {
  senderName?: unknown;
  senderEmail?: unknown;
  displayTime?: unknown;
  bodyParagraphs?: unknown;
}

interface SummarizeThreadRequestBody {
  subject?: unknown;
  messages?: unknown;
  engineId?: unknown;
}

interface ParsedThreadSummaryResponse {
  summary: string;
  keyTakeaway?: string;
}

type ServerAiProvider = 'gemini' | 'claude' | 'chatgpt' | 'llama' | 'custom_openai';

type ServerAiSecretSlot =
  | 'GEMINI_API_KEY'
  | 'ANTHROPIC_API_KEY'
  | 'OPENAI_API_KEY'
  | 'LLAMA_API_KEY'
  | 'CUSTOM_LLM_API_KEY'
  | 'NONE_LOCAL';

interface ServerAiEngineConfig {
  id: string;
  name: string;
  provider: ServerAiProvider;
  modelId: string;
  endpointUrl: string;
  secretSlot: ServerAiSecretSlot;
  enabled: boolean;
  isBuiltIn?: boolean;
  description: string;
  timeoutMs: number;
  lastTestedAt?: string;
  lastTestStatus?: 'ready' | 'untested' | 'error';
  lastTestMessage?: string;
  updatedAt?: string;
}

const ALLOWED_AI_PROVIDERS = new Set<ServerAiProvider>([
  'gemini',
  'claude',
  'chatgpt',
  'llama',
  'custom_openai',
]);

const ALLOWED_AI_SECRET_SLOTS = new Set<ServerAiSecretSlot>([
  'GEMINI_API_KEY',
  'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY',
  'LLAMA_API_KEY',
  'CUSTOM_LLM_API_KEY',
  'NONE_LOCAL',
]);

function resolveSecretForSlot(slot: ServerAiSecretSlot): string | null {
  if (slot === 'NONE_LOCAL') {
    return '';
  }
  const raw = process.env[slot]?.trim();
  if (!raw || raw === `MY_${slot}`) {
    return null;
  }
  return raw;
}

function getSecretSlotsStatus(): Record<ServerAiSecretSlot, boolean> {
  return {
    GEMINI_API_KEY: resolveSecretForSlot('GEMINI_API_KEY') !== null,
    ANTHROPIC_API_KEY: resolveSecretForSlot('ANTHROPIC_API_KEY') !== null,
    OPENAI_API_KEY: resolveSecretForSlot('OPENAI_API_KEY') !== null,
    LLAMA_API_KEY: resolveSecretForSlot('LLAMA_API_KEY') !== null,
    CUSTOM_LLM_API_KEY: resolveSecretForSlot('CUSTOM_LLM_API_KEY') !== null,
    NONE_LOCAL: true,
  };
}

const aiEnginesRegistry: ServerAiEngineConfig[] = [
  {
    id: 'eng-gemini-hydrogen',
    name: 'Google Gemini 4 Hydrogen',
    provider: 'gemini',
    modelId: MODEL_ID,
    endpointUrl: 'https://generativelanguage.googleapis.com',
    secretSlot: 'GEMINI_API_KEY',
    enabled: true,
    isBuiltIn: true,
    description:
      'Primary high-speed Google Gemini engine via @google/genai SDK for 2-sentence thread summarization and folder triage.',
    timeoutMs: 18000,
    lastTestStatus: 'ready',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'eng-claude-sonnet',
    name: 'Anthropic Claude Sonnet 4.5',
    provider: 'claude',
    modelId: 'claude-sonnet-4-5-20250929',
    endpointUrl: 'https://api.anthropic.com/v1/messages',
    secretSlot: 'ANTHROPIC_API_KEY',
    enabled: true,
    isBuiltIn: true,
    description:
      'Anthropic Messages API connector for nuanced executive thread synthesis and compliance-grade folder classification.',
    timeoutMs: 20000,
    lastTestStatus: 'untested',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'eng-chatgpt-41',
    name: 'OpenAI ChatGPT (GPT-4.1)',
    provider: 'chatgpt',
    modelId: 'gpt-4.1',
    endpointUrl: 'https://api.openai.com/v1/chat/completions',
    secretSlot: 'OPENAI_API_KEY',
    enabled: true,
    isBuiltIn: true,
    description:
      'OpenAI ChatGPT structured JSON completions endpoint for multi-turn email summarization and inbox routing.',
    timeoutMs: 20000,
    lastTestStatus: 'untested',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'eng-llama-70b',
    name: 'Meta Llama 3.3 70B Instruct (Cloud API)',
    provider: 'llama',
    modelId: 'llama-3.3-70b-versatile',
    endpointUrl: 'https://api.groq.com/openai/v1/chat/completions',
    secretSlot: 'LLAMA_API_KEY',
    enabled: true,
    isBuiltIn: true,
    description:
      'Open-weights Meta Llama LLM via OpenAI-compatible cloud endpoint (Groq, Together AI, Fireworks, or OpenRouter).',
    timeoutMs: 18000,
    lastTestStatus: 'untested',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'eng-llama-local',
    name: 'Sovereign On-Prem Llama 3.2 (Ollama / vLLM)',
    provider: 'llama',
    modelId: 'llama3.2:latest',
    endpointUrl: 'http://127.0.0.1:11434/v1/chat/completions',
    secretSlot: 'NONE_LOCAL',
    enabled: true,
    isBuiltIn: true,
    description:
      'Air-gapped or private VPC Llama deployment running on local Ollama or vLLM OpenAI-compatible server.',
    timeoutMs: 15000,
    lastTestStatus: 'untested',
    updatedAt: '2026-12-01T08:00:00Z',
  },
];

let activeSummarizeEngineId = 'eng-gemini-hydrogen';
let activeQuickCategoryEngineId = 'eng-gemini-hydrogen';
let autoFailoverToGemini = true;

function isSafeAiEndpointUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === '127.0.0.1' ||
        parsed.hostname === 'localhost' ||
        parsed.hostname.endsWith('.local') ||
        parsed.hostname.endsWith('.internal'))
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function extractFirstJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

function sanitizeSingleLine(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeFolderList(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of input) {
    const cleaned = sanitizeSingleLine(item, 48);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= 25) break;
  }
  return result;
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = resolveSecretForSlot('GEMINI_API_KEY');
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function executeExternalLlmJsonPrompt(params: {
  engine: ServerAiEngineConfig;
  systemInstruction: string;
  userPrompt: string;
}): Promise<string> {
  const { engine, systemInstruction, userPrompt } = params;
  const secret = resolveSecretForSlot(engine.secretSlot);
  if (secret === null) {
    const err = new Error(
      `${engine.name} requires server secret ${engine.secretSlot}. Configure ${engine.secretSlot} in Settings > Secrets or enable Auto-Failover to Gemini.`
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(4000, engine.timeoutMs || 18000));

  try {
    if (engine.provider === 'claude') {
      const response = await fetch(engine.endpointUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': secret,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: engine.modelId,
          max_tokens: 512,
          system: `${systemInstruction}\nAlways respond with a single valid JSON object only, with no markdown code fences or commentary.`,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        content?: Array<{ type?: string; text?: string }>;
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        const msg =
          data?.error?.message ||
          `Anthropic Claude API returned HTTP ${response.status} from ${engine.endpointUrl}.`;
        const err = new Error(msg) as Error & { status?: number };
        err.status = response.status;
        throw err;
      }

      const textBlock = data?.content?.find((c) => typeof c.text === 'string')?.text ?? '';
      return extractFirstJsonObject(textBlock);
    }

    // OpenAI ChatGPT, Meta Llama, or Custom OpenAI-Compatible Endpoint
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (secret) {
      headers.Authorization = `Bearer ${secret}`;
    }

    const bodyPayload: Record<string, unknown> = {
      model: engine.modelId,
      messages: [
        {
          role: 'system',
          content: `${systemInstruction}\nRespond strictly with a single valid JSON object matching the requested schema.`,
        },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
    };

    if (engine.provider === 'chatgpt') {
      bodyPayload.response_format = { type: 'json_object' };
    }

    const response = await fetch(engine.endpointUrl, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify(bodyPayload),
    });

    const data = (await response.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string } | string;
    } | null;

    if (!response.ok) {
      const upstreamError =
        typeof data?.error === 'string'
          ? data.error
          : data?.error?.message ||
            `${engine.name} endpoint (${engine.endpointUrl}) returned HTTP ${response.status}.`;
      const err = new Error(upstreamError) as Error & { status?: number };
      err.status = response.status;
      throw err;
    }

    const content = data?.choices?.[0]?.message?.content ?? '';
    return extractFirstJsonObject(content);
  } finally {
    clearTimeout(timer);
  }
}

function resolveRequestedEngine(
  requestedId: unknown,
  defaultActiveId: string
): ServerAiEngineConfig {
  const cleanedId = sanitizeSingleLine(requestedId, 80);
  if (cleanedId) {
    const matched = aiEnginesRegistry.find((e) => e.id === cleanedId && e.enabled);
    if (matched) return matched;
  }
  const activeMatched = aiEnginesRegistry.find((e) => e.id === defaultActiveId && e.enabled);
  if (activeMatched) return activeMatched;
  return aiEnginesRegistry[0];
}

let authHashesInitPromise: Promise<void> | null = null;

function ensureAuthHashesReady(): Promise<void> {
  if (!authHashesInitPromise) {
    authHashesInitPromise = (async () => {
      // Initialize per-user salted scrypt default password hashes sequentially to keep
      // peak cold-start memory low (~16MB instead of ~224MB across concurrent scrypt calls).
      for (const acct of DIRECTORY_ACCOUNTS) {
        const key = acct.email.toLowerCase();
        if (!defaultUserPasswordHashes.has(key)) {
          defaultUserPasswordHashes.set(
            key,
            await hashPasswordScrypt(getDefaultPasswordForRole(acct.role))
          );
        }
      }
      if (superAdminOverrideHash === null) {
        superAdminOverrideHash = await hashPasswordScrypt(DEFAULT_SUPERADMIN_PASSWORD);
      }
      if (!isEnvPasswordConfigured() && claimedWorkspacePasswordHash === null) {
        claimedWorkspacePasswordHash = await hashPasswordScrypt(DEFAULT_USER_PASSWORD);
      }
    })().catch((err) => {
      authHashesInitPromise = null;
      throw err;
    });
  }
  return authHashesInitPromise;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      service: 'alphanova-mail',
      timestamp: new Date().toISOString(),
    });
  });

  // --- Mailbox Authentication Routes ---
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envConfigured = isEnvPasswordConfigured();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      requiresInitialSetup: false,
      envPasscodeConfigured: envConfigured,
      defaultPasswordConfigured: !envConfigured,
      directoryAccounts: DIRECTORY_ACCOUNTS.map((acct) => ({
        name: acct.name,
        email: acct.email,
        title: acct.title,
        department: acct.department,
        tenantName: acct.tenantName,
        role: acct.role,
        avatar: acct.avatar,
      })),
    });
  });

  app.post('/api/auth/setup', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    await ensureAuthHashesReady();
    if (isRateLimited(req)) {
      res.status(429).json({ error: 'Too many authentication attempts. Wait a few minutes and retry.' });
      return;
    }

    if (isEnvPasswordConfigured() || claimedWorkspacePasswordHash !== null || isClaimingInitialSetup) {
      res.status(409).json({
        error: 'Initial workspace password is already configured. Please sign in with your credentials.',
      });
      return;
    }

    const body = (req.body ?? {}) as { email?: unknown; password?: unknown };
    const requestedEmail = sanitizeSingleLine(body.email, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Choose a workspace password between 8 and 128 characters.' });
      return;
    }

    const account =
      DIRECTORY_ACCOUNTS.find((a) => a.email.toLowerCase() === requestedEmail) ??
      DIRECTORY_ACCOUNTS[0];

    isClaimingInitialSetup = true;
    try {
      const hashed = await hashPasswordScrypt(password);
      if (isEnvPasswordConfigured() || claimedWorkspacePasswordHash !== null) {
        res.status(409).json({
          error: 'Initial workspace password was already claimed. Please sign in.',
        });
        return;
      }
      claimedWorkspacePasswordHash = hashed;
      res.status(201).json(buildSessionResponse(account, 'Workspace Setup'));
    } catch {
      res.status(500).json({ error: 'Unable to complete initial password setup right now.' });
    } finally {
      isClaimingInitialSetup = false;
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    await ensureAuthHashesReady();
    if (isRateLimited(req)) {
      res.status(429).json({ error: 'Too many sign-in attempts. Wait a few minutes and try again.' });
      return;
    }

    const body = (req.body ?? {}) as { email?: unknown; password?: unknown };
    const email = sanitizeSingleLine(body.email, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!isValidEmailFormat(email) || password.length === 0 || password.length > 128) {
      res.status(400).json({ error: 'Enter a valid mailbox email address and password.' });
      return;
    }

    // 1. Check self-registered mailbox accounts first
    const registered = registeredAccounts.get(email);
    if (registered) {
      const valid = await verifyPasswordScrypt(password, registered.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      res.json(buildSessionResponse(registered, 'Registered Account'));
      return;
    }

    // 2. Check provisioned enterprise directory accounts (primary email or alias)
    const directoryAccount = findDirectoryAccountByEmail(email);
    if (!directoryAccount) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const envPassword = getConfiguredEnvPassword();
    const envSuperAdminPassword = getConfiguredEnvSuperAdminPassword();
    const canonicalEmail = directoryAccount.email.toLowerCase();
    const customUserHash = userPasswordHashes.get(canonicalEmail);
    const defaultUserHash = defaultUserPasswordHashes.get(canonicalEmail);
    let passwordMatches = false;

    if (directoryAccount.role === 'Super Admin') {
      // Super Admin password overrides all general workspace password policies (including
      // ALPHANOVA_MAILBOX_PASSWORD, SSO-only policies, and workspace fallback passcodes).
      if (envSuperAdminPassword.length > 0) {
        passwordMatches = verifyConstantTimeString(password, envSuperAdminPassword);
      } else if (defaultUserHash) {
        passwordMatches = await verifyPasswordScrypt(password, defaultUserHash);
      } else if (superAdminOverrideHash !== null) {
        passwordMatches = await verifyPasswordScrypt(password, superAdminOverrideHash);
      }
    } else if (customUserHash) {
      passwordMatches = await verifyPasswordScrypt(password, customUserHash);
    } else if (envPassword.length > 0) {
      // Configured environment passcode always overrides default/fallback hash
      passwordMatches = verifyConstantTimeString(password, envPassword);
    } else if (defaultUserHash) {
      passwordMatches = await verifyPasswordScrypt(password, defaultUserHash);
    } else if (claimedWorkspacePasswordHash !== null) {
      passwordMatches = await verifyPasswordScrypt(password, claimedWorkspacePasswordHash);
    } else {
      res.status(409).json({
        error: 'Workspace password has not been initialized yet. Complete first-run setup to continue.',
      });
      return;
    }

    if (!passwordMatches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    res.json(buildSessionResponse(directoryAccount, 'Password'));
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (isRateLimited(req)) {
      res.status(429).json({ error: 'Too many recovery requests. Wait a few minutes and try again.' });
      return;
    }

    const body = (req.body ?? {}) as { email?: unknown };
    const requestedEmail = sanitizeSingleLine(body.email, 254).toLowerCase();

    if (!isValidEmailFormat(requestedEmail)) {
      res.status(400).json({ error: 'Enter a valid mailbox email address.' });
      return;
    }

    const registered = registeredAccounts.get(requestedEmail);
    const directoryAccount = registered ? undefined : findDirectoryAccountByEmail(requestedEmail);
    const matchedAccount = registered ?? directoryAccount;

    const now = Date.now();
    // Prune expired reset tokens
    for (const [key, entry] of passwordResetTokens.entries()) {
      if (entry.expiresAt <= now) {
        passwordResetTokens.delete(key);
      }
    }

    if (!matchedAccount) {
      res.json({
        ok: true,
        message:
          'If an active AlphaNova mailbox matches that address, a one-time recovery token email has been dispatched to its primary recovery address.',
        expiresInMinutes: 15,
      });
      return;
    }

    const canonicalEmail = matchedAccount.email.toLowerCase();
    const recoveryEmail = getPrimaryRecoveryEmail(canonicalEmail);
    const maskedRecoveryEmail = maskEmailAddress(recoveryEmail);
    const rawToken = `ANR-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = now + RESET_TOKEN_TTL_MS;

    passwordResetTokens.set(canonicalEmail, {
      tokenHash,
      accountEmail: canonicalEmail,
      recoveryEmail,
      expiresAt,
      createdAt: now,
    });

    res.json({
      ok: true,
      message: `A one-time secure recovery token has been dispatched to ${maskedRecoveryEmail}.`,
      maskedRecoveryEmail,
      expiresInMinutes: 15,
      simulatedEmail: {
        messageId: `<reset-${crypto.randomBytes(6).toString('hex')}@security.alphanova-mail.net>`,
        from: 'AlphaNova Security <security-noreply@alphanova-mail.net>',
        to: recoveryEmail,
        accountEmail: canonicalEmail,
        recipientName: matchedAccount.name,
        subject: 'AlphaNova Mail — One-Time Password Recovery Token (Expires in 15 min)',
        sentAt: new Date(now).toISOString(),
        expiresAt: new Date(expiresAt).toISOString(),
        tlsCipher: 'TLSv1.3 (TLS_AES_256_GCM_SHA384)',
        dkimStatus: 'pass (d=alphanova-mail.net s=sec2026)',
        resetToken: rawToken,
      },
    });
  });

  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (isRateLimited(req)) {
      res.status(429).json({ error: 'Too many password reset attempts. Please try again later.' });
      return;
    }

    const body = (req.body ?? {}) as {
      email?: unknown;
      token?: unknown;
      newPassword?: unknown;
    };
    const requestedEmail = sanitizeSingleLine(body.email, 254).toLowerCase();
    const rawToken = sanitizeSingleLine(body.token, 128);
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!isValidEmailFormat(requestedEmail)) {
      res.status(400).json({ error: 'Enter a valid mailbox email address.' });
      return;
    }
    if (!rawToken || rawToken.length < 12) {
      res.status(400).json({ error: 'Enter the recovery token sent to your primary recovery address.' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
      return;
    }

    const registered = registeredAccounts.get(requestedEmail);
    const directoryAccount = registered ? undefined : findDirectoryAccountByEmail(requestedEmail);
    const canonicalEmail = (registered ?? directoryAccount)?.email.toLowerCase();

    if (!canonicalEmail) {
      res.status(400).json({ error: 'Invalid or expired recovery token.' });
      return;
    }

    const stored = passwordResetTokens.get(canonicalEmail);
    if (!stored || stored.expiresAt <= Date.now()) {
      passwordResetTokens.delete(canonicalEmail);
      res.status(400).json({ error: 'Recovery token is invalid or has expired. Request a new token.' });
      return;
    }

    const candidateHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(stored.tokenHash, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(400).json({ error: 'Recovery token does not match. Check the token and try again.' });
      return;
    }

    try {
      const hashedPassword = await hashPasswordScrypt(newPassword);
      if (registered) {
        registered.passwordHash = hashedPassword;
      } else {
        userPasswordHashes.set(canonicalEmail, hashedPassword);
      }
      // Single-use token: delete immediately upon successful reset
      passwordResetTokens.delete(canonicalEmail);

      res.json({
        ok: true,
        email: canonicalEmail,
        message: `Password updated for ${canonicalEmail}. You can now sign in with your new password.`,
      });
    } catch {
      res.status(500).json({ error: 'Unable to update mailbox password right now.' });
    }
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (isRateLimited(req)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
      return;
    }

    const body = (req.body ?? {}) as {
      name?: unknown;
      email?: unknown;
      password?: unknown;
      department?: unknown;
      title?: unknown;
    };

    const name = sanitizeSingleLine(body.name, 80);
    const email = sanitizeSingleLine(body.email, 254).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const department = sanitizeSingleLine(body.department, 60) || 'Operations';
    const title = sanitizeSingleLine(body.title, 80) || 'Mailbox Member';

    if (name.length < 2) {
      res.status(400).json({ error: 'Enter your full name (at least 2 characters).' });
      return;
    }
    if (!isValidEmailFormat(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    if (registeredAccounts.has(email) || Boolean(findDirectoryAccountByEmail(email))) {
      res.status(409).json({ error: 'An account with this mailbox address already exists.' });
      return;
    }

    try {
      const passwordHash = await hashPasswordScrypt(password);
      const newAccount: StoredRegisteredAccount = {
        name,
        email,
        title,
        department,
        tenantId: 'ten-acme',
        tenantName: 'Acme Global Corp',
        role: 'Member',
        quotaUsedGb: 0.4,
        quotaLimitGb: 50,
        passwordHash,
      };
      registeredAccounts.set(email, newAccount);
      res.status(201).json(buildSessionResponse(newAccount, 'Registered Account'));
    } catch {
      res.status(500).json({ error: 'Unable to create mailbox account right now.' });
    }
  });

  // Admin-only user provisioning: adds a mailbox of any role type with its own per-user
  // salted scrypt default password hash (overridden if ALPHANOVA_MAILBOX_PASSWORD is configured).
  app.post('/api/auth/provision-user', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const actor = req.authSession!;
    if (actor.role !== 'Super Admin' && actor.role !== 'Tenant Admin') {
      res.status(403).json({ error: 'Only Super Admin or Tenant Admin accounts can provision mailboxes.' });
      return;
    }

    const body = (req.body ?? {}) as {
      name?: unknown;
      email?: unknown;
      role?: unknown;
      department?: unknown;
      title?: unknown;
      tenantId?: unknown;
      tenantName?: unknown;
      quotaLimitGb?: unknown;
      aliases?: unknown;
    };

    const name = sanitizeSingleLine(body.name, 80);
    const email = sanitizeSingleLine(body.email, 254).toLowerCase();
    const requestedRole = sanitizeSingleLine(body.role, 32) as MailboxUserRole;
    const role: MailboxUserRole = ALLOWED_ROLES.has(requestedRole) ? requestedRole : 'Member';
    if (role === 'Super Admin' && actor.role !== 'Super Admin') {
      res.status(403).json({ error: 'Only a Super Admin can provision another Super Admin account.' });
      return;
    }
    const department = sanitizeSingleLine(body.department, 60) || 'Operations';
    const title = sanitizeSingleLine(body.title, 80) || `${role} Mailbox`;
    const requestedTenantId = sanitizeSingleLine(body.tenantId, 48) || actor.tenantId;
    const tenantId = actor.role === 'Super Admin' ? requestedTenantId : actor.tenantId;
    const tenantName =
      actor.role === 'Super Admin'
        ? sanitizeSingleLine(body.tenantName, 80) || actor.tenantName
        : actor.tenantName;
    const rawQuota = typeof body.quotaLimitGb === 'number' ? body.quotaLimitGb : 50;
    const quotaLimitGb = Number.isFinite(rawQuota) ? Math.min(Math.max(rawQuota, 1), 1000) : 50;
    const aliases = Array.isArray(body.aliases)
      ? body.aliases
          .map((a) => sanitizeSingleLine(a, 254).toLowerCase())
          .filter((a) => isValidEmailFormat(a))
          .slice(0, 10)
      : [];

    if (name.length < 2 || !isValidEmailFormat(email)) {
      res.status(400).json({ error: 'Provide a valid full name and mailbox email address.' });
      return;
    }
    if (registeredAccounts.has(email) || Boolean(findDirectoryAccountByEmail(email))) {
      res.status(409).json({ error: 'A mailbox with this email address already exists.' });
      return;
    }

    try {
      const defaultHash = await hashPasswordScrypt(getDefaultPasswordForRole(role));
      const created: DirectoryMailboxAccount = {
        name,
        email,
        aliases,
        title,
        department,
        tenantId,
        tenantName,
        role,
        quotaUsedGb: 0,
        quotaLimitGb,
      };
      DIRECTORY_ACCOUNTS.push(created);
      defaultUserPasswordHashes.set(created.email.toLowerCase(), defaultHash);

      res.status(201).json({
        ok: true,
        account: {
          name: created.name,
          email: created.email,
          title: created.title,
          department: created.department,
          tenantName: created.tenantName,
          role: created.role,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to initialize credentials for the new mailbox.' });
    }
  });

  // Admin-only route to reset one user or all users in scope back to the workspace default password
  app.post(
    '/api/auth/admin/reset-default-password',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const actor = req.authSession!;
      if (actor.role !== 'Super Admin' && actor.role !== 'Tenant Admin') {
        res.status(403).json({
          error: 'Only Super Admin or Tenant Admin accounts can reset mailbox default passwords.',
        });
        return;
      }

      const body = (req.body ?? {}) as {
        email?: unknown;
        tenantId?: unknown;
        resetAll?: unknown;
      };
      const resetAll = body.resetAll === true;

      try {
        if (resetAll) {
          const requestedTenantId = sanitizeSingleLine(body.tenantId, 48);
          const scopedTenantId =
            actor.role === 'Super Admin' ? requestedTenantId || null : actor.tenantId;

          const targetDirectory = DIRECTORY_ACCOUNTS.filter((acct) => {
            if (scopedTenantId && acct.tenantId !== scopedTenantId) return false;
            if (actor.role !== 'Super Admin' && acct.role === 'Super Admin') return false;
            return true;
          });

          let resetCount = 0;
          await Promise.all(
            targetDirectory.map(async (acct) => {
              const key = acct.email.toLowerCase();
              userPasswordHashes.delete(key);
              defaultUserPasswordHashes.set(
                key,
                await hashPasswordScrypt(getDefaultPasswordForRole(acct.role))
              );
              resetCount += 1;
            })
          );

          for (const [, registered] of registeredAccounts.entries()) {
            if (!scopedTenantId || registered.tenantId === scopedTenantId) {
              registered.passwordHash = await hashPasswordScrypt(
                getDefaultPasswordForRole(registered.role)
              );
              resetCount += 1;
            }
          }

          res.json({
            ok: true,
            resetCount,
            message: `Reset ${resetCount} user account${resetCount === 1 ? '' : 's'} to their configured default password.`,
          });
          return;
        }

        const email = sanitizeSingleLine(body.email, 254).toLowerCase();
        if (!isValidEmailFormat(email)) {
          res.status(400).json({ error: 'Provide a valid mailbox email address to reset.' });
          return;
        }

        const registered = registeredAccounts.get(email);
        const directoryAccount = registered ? undefined : findDirectoryAccountByEmail(email);
        const target = registered ?? directoryAccount;

        if (!target) {
          res.status(404).json({ error: 'Mailbox account not found.' });
          return;
        }
        if (actor.role !== 'Super Admin' && target.role === 'Super Admin') {
          res.status(403).json({
            error: 'Only a Super Admin can reset a Super Admin account password.',
          });
          return;
        }
        if (actor.role !== 'Super Admin' && target.tenantId !== actor.tenantId) {
          res.status(403).json({
            error: 'Tenant Admins can only reset passwords for accounts in their own tenant.',
          });
          return;
        }

        const freshHash = await hashPasswordScrypt(getDefaultPasswordForRole(target.role));
        const canonicalEmail = target.email.toLowerCase();
        if (registered) {
          registered.passwordHash = freshHash;
        } else {
          userPasswordHashes.delete(canonicalEmail);
          defaultUserPasswordHashes.set(canonicalEmail, freshHash);
        }

        res.json({
          ok: true,
          resetCount: 1,
          message: `Reset ${canonicalEmail} to the workspace default password.`,
        });
      } catch {
        res.status(500).json({ error: 'Unable to reset user password right now.' });
      }
    }
  );

  // Admin-only route to update user-wise RBAC role, permissions, and strict Domain / DNS access scope
  app.post(
    '/api/auth/admin/update-rbac',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const actor = req.authSession!;
      if (actor.role !== 'Super Admin' && actor.role !== 'Tenant Admin') {
        res.status(403).json({
          error: 'Only Super Admin or Tenant Admin accounts can modify user-wise RBAC.',
        });
        return;
      }

      const body = (req.body ?? {}) as {
        email?: unknown;
        role?: unknown;
        allowedDomains?: unknown;
        dnsAccessLevel?: unknown;
        permissions?: unknown;
      };

      const email = sanitizeSingleLine(body.email, 254).toLowerCase();
      if (!isValidEmailFormat(email)) {
        res.status(400).json({ error: 'Provide a valid mailbox email address.' });
        return;
      }

      const requestedRole = sanitizeSingleLine(body.role, 32) as MailboxUserRole;
      if (!ALLOWED_ROLES.has(requestedRole)) {
        res.status(400).json({ error: 'Invalid RBAC role specified.' });
        return;
      }

      const requestedDnsLevel = sanitizeSingleLine(body.dnsAccessLevel, 16) as DnsAccessLevel;
      const dnsAccessLevel: DnsAccessLevel = ALLOWED_DNS_ACCESS_LEVELS.has(requestedDnsLevel)
        ? requestedDnsLevel
        : 'none';

      const allowedDomains = sanitizeDomainList(body.allowedDomains);
      const permissions = Array.isArray(body.permissions)
        ? body.permissions
            .filter((p): p is string => typeof p === 'string' && ALLOWED_RBAC_PERMISSIONS.has(p))
            .slice(0, 16)
        : [];

      const registered = registeredAccounts.get(email);
      const directoryAccount = registered ? undefined : findDirectoryAccountByEmail(email);
      const target = registered ?? directoryAccount;

      if (!target) {
        res.status(404).json({ error: 'Mailbox account not found in directory.' });
        return;
      }

      if (actor.role !== 'Super Admin') {
        if (target.role === 'Super Admin' || requestedRole === 'Super Admin') {
          res.status(403).json({
            error: 'Tenant Admins cannot modify Super Admin accounts or assign the Super Admin role.',
          });
          return;
        }
        if (target.tenantId !== actor.tenantId) {
          res.status(403).json({
            error: 'Tenant Admins can only manage RBAC and domains within their own tenant.',
          });
          return;
        }

        // Enforce domain containment: a domain-scoped Tenant Admin cannot delegate domains outside their own scope
        const actorRecord =
          registeredAccounts.get(actor.sub.toLowerCase()) ??
          findDirectoryAccountByEmail(actor.sub.toLowerCase());
        if (actorRecord?.allowedDomains && actorRecord.allowedDomains.length > 0) {
          const actorDomainSet = new Set(actorRecord.allowedDomains.map((d) => d.toLowerCase()));
          const unauthorizedDomain = allowedDomains.find((d) => !actorDomainSet.has(d));
          if (unauthorizedDomain) {
            res.status(403).json({
              error: `Access denied: you are not authorized to grant access to domain "${unauthorizedDomain}".`,
            });
            return;
          }
        }
      }

      target.role = requestedRole;
      target.allowedDomains = allowedDomains;
      target.dnsAccessLevel = dnsAccessLevel;
      target.permissions = permissions;

      res.json({
        ok: true,
        account: {
          email: target.email,
          role: target.role,
          allowedDomains: target.allowedDomains,
          dnsAccessLevel: target.dnsAccessLevel,
          permissions: target.permissions,
        },
      });
    }
  );

  // Super Admin-only route for one-click switchover into any user mailbox without password re-entry
  app.post(
    '/api/auth/admin/switch-mailbox',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const actor = req.authSession!;
      const isSuperAdminAuthority =
        actor.role === 'Super Admin' || Boolean(actor.impersonatedBy);

      if (!isSuperAdminAuthority) {
        res.status(403).json({
          error: 'Access denied: Only a Super Admin user can switch over to another mailbox.',
        });
        return;
      }

      const body = (req.body ?? {}) as {
        email?: unknown;
        name?: unknown;
        role?: unknown;
        department?: unknown;
        title?: unknown;
        tenantId?: unknown;
        tenantName?: unknown;
        avatar?: unknown;
        quotaUsedGb?: unknown;
        quotaLimitGb?: unknown;
      };

      const email = sanitizeSingleLine(body.email, 254).toLowerCase();
      if (!isValidEmailFormat(email)) {
        res.status(400).json({ error: 'Provide a valid target mailbox email address.' });
        return;
      }

      let target: DirectoryMailboxAccount | undefined =
        registeredAccounts.get(email) ?? findDirectoryAccountByEmail(email);

      // If the mailbox exists in the frontend tenant directory (e.g. newly provisioned) sync it
      if (!target) {
        const fallbackName = sanitizeSingleLine(body.name, 80);
        if (!fallbackName) {
          res.status(404).json({ error: 'Target mailbox account was not found in directory.' });
          return;
        }
        const requestedRole = sanitizeSingleLine(body.role, 32) as MailboxUserRole;
        const role: MailboxUserRole = ALLOWED_ROLES.has(requestedRole) ? requestedRole : 'Member';
        const created: DirectoryMailboxAccount = {
          name: fallbackName,
          email,
          title: sanitizeSingleLine(body.title, 80) || `${role} Mailbox`,
          department: sanitizeSingleLine(body.department, 60) || 'Operations',
          tenantId: sanitizeSingleLine(body.tenantId, 48) || actor.tenantId,
          tenantName: sanitizeSingleLine(body.tenantName, 80) || actor.tenantName,
          role,
          avatar: sanitizeSingleLine(body.avatar, 300) || undefined,
          quotaUsedGb:
            typeof body.quotaUsedGb === 'number' && Number.isFinite(body.quotaUsedGb)
              ? Math.max(0, body.quotaUsedGb)
              : 1.2,
          quotaLimitGb:
            typeof body.quotaLimitGb === 'number' && Number.isFinite(body.quotaLimitGb)
              ? Math.max(1, body.quotaLimitGb)
              : 50,
        };
        DIRECTORY_ACCOUNTS.push(created);
        target = created;
      }

      const originSuperAdminEmail = (actor.impersonatedBy || actor.sub).toLowerCase();
      const isReturningToOrigin = target.email.toLowerCase() === originSuperAdminEmail;

      const sessionResponse = buildSessionResponse(
        target,
        'Super Admin Switchover',
        isReturningToOrigin ? undefined : originSuperAdminEmail
      );

      res.json(sessionResponse);
    }
  );

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const s = req.authSession!;
    res.json({
      user: {
        name: s.name,
        email: s.sub,
        title: s.title,
        department: s.department,
        tenantId: s.tenantId,
        tenantName: s.tenantName,
        role: s.role,
        avatar: s.avatar,
        quotaUsedGb: s.quotaUsedGb,
        quotaLimitGb: s.quotaLimitGb,
        authMethod: s.authMethod,
        sessionStartedAt: s.sessionStartedAt,
      },
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req);
    if (token) {
      const session = verifySessionToken(token);
      if (session) {
        revokedTokenJtis.set(session.jti, session.exp);
      }
    }
    res.json({ ok: true });
  });

  // --- Multi-Provider AI Engine API Gateway Routes (Gemini, Claude, ChatGPT, Llama, Custom LLM) ---
  function buildAiGatewayStateResponse() {
    const secretSlotsStatus = getSecretSlotsStatus();
    return {
      activeSummarizeEngineId,
      activeQuickCategoryEngineId,
      autoFailoverToGemini,
      secretSlotsStatus,
      engines: aiEnginesRegistry.map((eng) => ({
        ...eng,
        secretConfigured: secretSlotsStatus[eng.secretSlot] ?? false,
      })),
    };
  }

  app.get('/api/ai/engines', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildAiGatewayStateResponse());
  });

  app.put('/api/ai/engines/routing', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      activeSummarizeEngineId?: unknown;
      activeQuickCategoryEngineId?: unknown;
      autoFailoverToGemini?: unknown;
    };

    const nextSumId = sanitizeSingleLine(body.activeSummarizeEngineId, 80);
    const nextCatId = sanitizeSingleLine(body.activeQuickCategoryEngineId, 80);

    if (nextSumId) {
      const target = aiEnginesRegistry.find((e) => e.id === nextSumId);
      if (!target) {
        res.status(404).json({ error: 'Selected summarize AI engine was not found.' });
        return;
      }
      target.enabled = true;
      activeSummarizeEngineId = target.id;
    }

    if (nextCatId) {
      const target = aiEnginesRegistry.find((e) => e.id === nextCatId);
      if (!target) {
        res.status(404).json({ error: 'Selected quick category AI engine was not found.' });
        return;
      }
      target.enabled = true;
      activeQuickCategoryEngineId = target.id;
    }

    if (typeof body.autoFailoverToGemini === 'boolean') {
      autoFailoverToGemini = body.autoFailoverToGemini;
    }

    res.json(buildAiGatewayStateResponse());
  });

  app.post('/api/ai/engines', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      id?: unknown;
      name?: unknown;
      provider?: unknown;
      modelId?: unknown;
      endpointUrl?: unknown;
      secretSlot?: unknown;
      enabled?: unknown;
      description?: unknown;
      timeoutMs?: unknown;
      setAsActiveForAll?: unknown;
    };

    const name = sanitizeSingleLine(body.name, 90);
    const providerRaw = sanitizeSingleLine(body.provider, 32) as ServerAiProvider;
    const modelId = sanitizeSingleLine(body.modelId, 120);
    const endpointUrl = sanitizeSingleLine(body.endpointUrl, 280);
    const secretSlotRaw = sanitizeSingleLine(body.secretSlot, 40) as ServerAiSecretSlot;
    const description =
      sanitizeSingleLine(body.description, 240) ||
      `${name || 'Custom LLM'} connector for enterprise email summarization & folder triage.`;
    const timeoutNum = Number(body.timeoutMs);
    const timeoutMs =
      Number.isFinite(timeoutNum) && timeoutNum >= 3000 && timeoutNum <= 60000
        ? Math.round(timeoutNum)
        : 18000;

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'Provide a display name for the AI engine (at least 2 characters).' });
      return;
    }
    if (!ALLOWED_AI_PROVIDERS.has(providerRaw)) {
      res.status(400).json({
        error: 'Select a valid AI engine provider (gemini, claude, chatgpt, llama, or custom_openai).',
      });
      return;
    }
    if (!modelId) {
      res.status(400).json({ error: 'Provide the model identifier (e.g., gemini-4-hydrogen, claude-sonnet-4-5-20250929, gpt-4.1, llama-3.3-70b-versatile).' });
      return;
    }
    if (!endpointUrl || !isSafeAiEndpointUrl(endpointUrl)) {
      res.status(400).json({
        error:
          'Provide a valid HTTPS API endpoint URL (or http://127.0.0.1 / http://localhost for local Ollama / vLLM).',
      });
      return;
    }
    const secretSlot: ServerAiSecretSlot = ALLOWED_AI_SECRET_SLOTS.has(secretSlotRaw)
      ? secretSlotRaw
      : providerRaw === 'gemini'
        ? 'GEMINI_API_KEY'
        : providerRaw === 'claude'
          ? 'ANTHROPIC_API_KEY'
          : providerRaw === 'chatgpt'
            ? 'OPENAI_API_KEY'
            : providerRaw === 'llama'
              ? 'LLAMA_API_KEY'
              : 'CUSTOM_LLM_API_KEY';

    const requestedId = sanitizeSingleLine(body.id, 80);
    const existingIndex = requestedId
      ? aiEnginesRegistry.findIndex((e) => e.id === requestedId)
      : -1;

    const nowIso = new Date().toISOString();
    let savedEngine: ServerAiEngineConfig;

    if (existingIndex >= 0) {
      const current = aiEnginesRegistry[existingIndex];
      savedEngine = {
        ...current,
        name,
        provider: providerRaw,
        modelId,
        endpointUrl,
        secretSlot,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : current.enabled,
        description,
        timeoutMs,
        updatedAt: nowIso,
      };
      aiEnginesRegistry[existingIndex] = savedEngine;
    } else {
      if (aiEnginesRegistry.length >= 20) {
        res.status(400).json({ error: 'Maximum of 20 AI engine connectors reached.' });
        return;
      }
      savedEngine = {
        id: `eng-${providerRaw}-${crypto.randomBytes(3).toString('hex')}`,
        name,
        provider: providerRaw,
        modelId,
        endpointUrl,
        secretSlot,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : true,
        isBuiltIn: false,
        description,
        timeoutMs,
        lastTestStatus: 'untested',
        updatedAt: nowIso,
      };
      aiEnginesRegistry.push(savedEngine);
    }

    if (body.setAsActiveForAll === true) {
      savedEngine.enabled = true;
      activeSummarizeEngineId = savedEngine.id;
      activeQuickCategoryEngineId = savedEngine.id;
    }

    res.json({
      savedEngine: {
        ...savedEngine,
        secretConfigured: getSecretSlotsStatus()[savedEngine.secretSlot] ?? false,
      },
      gateway: buildAiGatewayStateResponse(),
    });
  });

  app.delete('/api/ai/engines/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const engineId = sanitizeSingleLine(req.params.id, 80);
    const idx = aiEnginesRegistry.findIndex((e) => e.id === engineId);
    if (idx < 0) {
      res.status(404).json({ error: 'AI engine connector not found.' });
      return;
    }
    const target = aiEnginesRegistry[idx];
    if (target.isBuiltIn) {
      res.status(400).json({
        error: 'Built-in provider presets cannot be deleted, but you can edit their model/endpoint or disable them.',
      });
      return;
    }
    aiEnginesRegistry.splice(idx, 1);
    if (activeSummarizeEngineId === engineId) {
      activeSummarizeEngineId = 'eng-gemini-hydrogen';
    }
    if (activeQuickCategoryEngineId === engineId) {
      activeQuickCategoryEngineId = 'eng-gemini-hydrogen';
    }
    res.json(buildAiGatewayStateResponse());
  });

  app.post('/api/ai/engines/test', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as { engineId?: unknown };
    const engineId = sanitizeSingleLine(body.engineId, 80);
    const engine = aiEnginesRegistry.find((e) => e.id === engineId) ?? aiEnginesRegistry[0];

    const startedAt = Date.now();
    const testedAt = new Date().toISOString();

    try {
      if (engine.provider === 'gemini') {
        const ai = createGeminiClient();
        if (!ai) {
          engine.lastTestedAt = testedAt;
          engine.lastTestStatus = 'error';
          engine.lastTestMessage =
            'GEMINI_API_KEY is not configured in Settings > Secrets.';
          res.status(503).json({
            ok: false,
            engineId: engine.id,
            engineName: engine.name,
            provider: engine.provider,
            modelId: engine.modelId,
            endpointUrl: engine.endpointUrl,
            latencyMs: Date.now() - startedAt,
            message: engine.lastTestMessage,
            testedAt,
          });
          return;
        }

        const pingResp = await ai.models.generateContent({
          model: engine.modelId || MODEL_ID,
          contents:
            'Return a JSON object with {"status":"online","engine":"Google Gemini"} to verify enterprise email AI gateway readiness.',
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
          },
        });

        const sampleOutput = sanitizeSingleLine(pingResp.text ?? '{"status":"online"}', 180);
        const latencyMs = Date.now() - startedAt;
        engine.lastTestedAt = testedAt;
        engine.lastTestStatus = 'ready';
        engine.lastTestMessage = `Verified (${latencyMs} ms) · ${sampleOutput}`;

        res.json({
          ok: true,
          engineId: engine.id,
          engineName: engine.name,
          provider: engine.provider,
          modelId: engine.modelId,
          endpointUrl: engine.endpointUrl,
          latencyMs,
          sampleOutput,
          message: `Connected to ${engine.name} (${engine.modelId}) in ${latencyMs} ms.`,
          testedAt,
        });
        return;
      }

      const rawJson = await executeExternalLlmJsonPrompt({
        engine,
        systemInstruction: 'You are an enterprise AI health check responder.',
        userPrompt:
          'Reply with a JSON object: {"status":"online","provider":"verified"}',
      });
      const sampleOutput = sanitizeSingleLine(rawJson, 180);
      const latencyMs = Date.now() - startedAt;
      engine.lastTestedAt = testedAt;
      engine.lastTestStatus = 'ready';
      engine.lastTestMessage = `Verified (${latencyMs} ms) · ${sampleOutput}`;

      res.json({
        ok: true,
        engineId: engine.id,
        engineName: engine.name,
        provider: engine.provider,
        modelId: engine.modelId,
        endpointUrl: engine.endpointUrl,
        latencyMs,
        sampleOutput,
        message: `Connected to ${engine.name} (${engine.modelId}) in ${latencyMs} ms.`,
        testedAt,
      });
    } catch (err: unknown) {
      const latencyMs = Date.now() - startedAt;
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : `Unable to reach ${engine.name} at ${engine.endpointUrl}.`;
      engine.lastTestedAt = testedAt;
      engine.lastTestStatus = 'error';
      engine.lastTestMessage = errMsg;

      res.status(200).json({
        ok: false,
        engineId: engine.id,
        engineName: engine.name,
        provider: engine.provider,
        modelId: engine.modelId,
        endpointUrl: engine.endpointUrl,
        latencyMs,
        message: errMsg,
        testedAt,
      });
    }
  });

  app.post('/api/ai/quick-category', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body ?? {}) as QuickCategoryRequestBody;
    const subject = sanitizeSingleLine(body.subject, 300);
    const senderName = sanitizeSingleLine(body.senderName, 120);
    const senderEmail = sanitizeSingleLine(body.senderEmail, 254);
    const snippet = sanitizeSingleLine(body.snippet, 400);
    const existingFolders = sanitizeFolderList(body.existingFolders);

    if (!subject && !senderEmail && !senderName) {
      res.status(400).json({
        error: 'Provide at least a thread subject or sender to suggest folders.',
      });
      return;
    }

    let selectedEngine = resolveRequestedEngine(body.engineId, activeQuickCategoryEngineId);
    if (
      selectedEngine.provider !== 'gemini' &&
      resolveSecretForSlot(selectedEngine.secretSlot) === null &&
      autoFailoverToGemini &&
      resolveSecretForSlot('GEMINI_API_KEY') !== null
    ) {
      const geminiFallback = aiEnginesRegistry.find((e) => e.provider === 'gemini');
      if (geminiFallback) {
        selectedEngine = geminiFallback;
      }
    }

    const existingListText =
      existingFolders.length > 0 ? existingFolders.join(', ') : '(None yet)';

    const systemInstruction =
      'You are an enterprise email triage classifier for AlphaNova Mail. Recommend 3 concise top-level mailbox folders based on the subject, sender, and preview.';

    const prompt = [
      'Analyze the incoming thread subject, sender name, sender email domain, and brief preview to recommend 3 concise top-level mailbox folders (such as "Finance", "Project X", "HR", "Security Audits", "Board Materials", "Legal", "Engineering", "Vendor Contracts", or "Compliance").',
      '',
      'Rules:',
      '1. Order suggestions from best fit to alternative fit (exactly 3 distinct top-level folder names).',
      '2. Each folder name must be concise (1 to 3 words, Title Case, no slashes or special symbols).',
      '3. If an existing user folder is a strong semantic fit, reuse its exact name and mark isExisting=true; otherwise propose a clean new top-level folder name and mark isExisting=false.',
      '4. Keep each reason under 14 words and specifically grounded in the sender or subject.',
      '5. Return JSON with shape: {"primaryFolder": string, "rationale": string, "suggestions": [{"folder": string, "isExisting": boolean, "reason": string}]}',
      '',
      `Existing Custom Folders: ${existingListText}`,
      `Subject: ${subject || '(No subject)'}`,
      `Sender Name: ${senderName || '(Unknown)'}`,
      `Sender Email: ${senderEmail || '(Unknown)'}`,
      snippet ? `Preview: ${snippet}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      let rawText: string | undefined;
      let usedEngine = selectedEngine;

      if (selectedEngine.provider === 'gemini') {
        const ai = createGeminiClient();
        if (!ai) {
          res.status(503).json({
            error:
              'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI Quick Category.',
          });
          return;
        }

        const response = await ai.models.generateContent({
          model: selectedEngine.modelId || MODEL_ID,
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                primaryFolder: {
                  type: Type.STRING,
                  description: 'Best matching top-level folder name (1-3 words, Title Case).',
                },
                rationale: {
                  type: Type.STRING,
                  description: 'Short one-sentence explanation grounded in subject and sender.',
                },
                suggestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      folder: {
                        type: Type.STRING,
                        description: 'Suggested top-level folder name.',
                      },
                      isExisting: {
                        type: Type.BOOLEAN,
                        description: 'True if folder matches an existing custom folder.',
                      },
                      reason: {
                        type: Type.STRING,
                        description: 'Concise reason under 14 words.',
                      },
                    },
                    required: ['folder', 'isExisting', 'reason'],
                  },
                },
              },
              required: ['primaryFolder', 'rationale', 'suggestions'],
            },
          },
        });
        rawText = response.text?.trim();
      } else {
        try {
          rawText = await executeExternalLlmJsonPrompt({
            engine: selectedEngine,
            systemInstruction,
            userPrompt: prompt,
          });
        } catch (extErr) {
          const geminiClient = autoFailoverToGemini ? createGeminiClient() : null;
          const geminiEngine = aiEnginesRegistry.find((e) => e.provider === 'gemini');
          if (geminiClient && geminiEngine) {
            usedEngine = geminiEngine;
            const fallbackResp = await geminiClient.models.generateContent({
              model: geminiEngine.modelId || MODEL_ID,
              contents: prompt,
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                responseMimeType: 'application/json',
              },
            });
            rawText = fallbackResp.text?.trim();
          } else {
            throw extErr;
          }
        }
      }

      if (!rawText) {
        res.status(502).json({
          error: `${usedEngine.name} returned an empty classification response. Please try again.`,
        });
        return;
      }

      const parsed = JSON.parse(extractFirstJsonObject(rawText)) as ParsedQuickCategoryResponse;
      const existingMap = new Map(existingFolders.map((f) => [f.toLowerCase(), f]));

      const normalizedSuggestions: ParsedQuickCategoryResponse['suggestions'] = [];
      const seenFolders = new Set<string>();

      for (const item of Array.isArray(parsed.suggestions) ? parsed.suggestions : []) {
        const cleanedFolder = sanitizeSingleLine(item.folder, 42);
        if (!cleanedFolder) continue;
        const lower = cleanedFolder.toLowerCase();
        if (seenFolders.has(lower)) continue;
        seenFolders.add(lower);

        const matchedExisting = existingMap.get(lower);
        normalizedSuggestions.push({
          folder: matchedExisting ?? cleanedFolder,
          isExisting: Boolean(matchedExisting),
          reason: sanitizeSingleLine(item.reason, 120) || 'Matched subject and sender context.',
        });
        if (normalizedSuggestions.length >= 3) break;
      }

      if (normalizedSuggestions.length === 0) {
        res.status(502).json({
          error: `${usedEngine.name} could not produce folder suggestions for this message. Please retry.`,
        });
        return;
      }

      const primary = normalizedSuggestions[0].folder;
      const rationale =
        sanitizeSingleLine(parsed.rationale, 200) ||
        `Recommended by ${usedEngine.name} based on subject and sender (${senderEmail || senderName}).`;

      res.json({
        model: usedEngine.modelId,
        engineId: usedEngine.id,
        engineName: usedEngine.name,
        provider: usedEngine.provider,
        primaryFolder: primary,
        rationale,
        suggestions: normalizedSuggestions,
      });
    } catch (err: unknown) {
      const errObj = err as { status?: number; message?: string };
      const statusCode =
        typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : 502;

      let message = `Unable to classify thread with ${selectedEngine.name} right now.`;
      if (statusCode === 401 || statusCode === 403) {
        message = `${selectedEngine.name} API authentication failed. Verify ${selectedEngine.secretSlot} in Settings > Secrets.`;
      } else if (statusCode === 429) {
        message = `${selectedEngine.name} API rate limit reached. Wait a moment and try again.`;
      } else if (typeof errObj?.message === 'string' && errObj.message.trim()) {
        message = `${selectedEngine.name} error: ${errObj.message.slice(0, 220)}`;
      }

      res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/ai/summarize-thread', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body ?? {}) as SummarizeThreadRequestBody;
    const subject = sanitizeSingleLine(body.subject, 300);
    const rawMessages = Array.isArray(body.messages)
      ? (body.messages as SummarizeThreadMessageInput[]).slice(0, 20)
      : [];

    const sanitizedMessages: Array<{
      senderName: string;
      senderEmail: string;
      displayTime: string;
      bodyParagraphs: string[];
    }> = [];
    let totalParagraphCount = 0;

    for (const msg of rawMessages) {
      if (!msg || typeof msg !== 'object') continue;
      const rawParas = Array.isArray(msg.bodyParagraphs) ? msg.bodyParagraphs.slice(0, 25) : [];
      const cleanedParas = rawParas
        .map((p) => sanitizeSingleLine(p, 1200))
        .filter((p) => p.length > 0);
      if (cleanedParas.length === 0) continue;
      totalParagraphCount += cleanedParas.length;
      sanitizedMessages.push({
        senderName: sanitizeSingleLine(msg.senderName, 120) || 'Participant',
        senderEmail: sanitizeSingleLine(msg.senderEmail, 254),
        displayTime: sanitizeSingleLine(msg.displayTime, 80),
        bodyParagraphs: cleanedParas,
      });
    }

    if (sanitizedMessages.length === 0 || totalParagraphCount === 0) {
      res.status(400).json({
        error: 'Provide at least one email message with body paragraphs to summarize.',
      });
      return;
    }

    let selectedEngine = resolveRequestedEngine(body.engineId, activeSummarizeEngineId);
    if (
      selectedEngine.provider !== 'gemini' &&
      resolveSecretForSlot(selectedEngine.secretSlot) === null &&
      autoFailoverToGemini &&
      resolveSecretForSlot('GEMINI_API_KEY') !== null
    ) {
      const geminiFallback = aiEnginesRegistry.find((e) => e.provider === 'gemini');
      if (geminiFallback) {
        selectedEngine = geminiFallback;
      }
    }

    const transcript = sanitizedMessages
      .map((m, idx) => {
        const senderLabel = m.senderEmail ? `${m.senderName} <${m.senderEmail}>` : m.senderName;
        const header = `Message ${idx + 1} — From: ${senderLabel}${m.displayTime ? ` (${m.displayTime})` : ''}`;
        const paragraphs = m.bodyParagraphs.map((p, pIdx) => `  P${pIdx + 1}: ${p}`).join('\n');
        return `${header}\n${paragraphs}`;
      })
      .join('\n\n')
      .slice(0, 18000);

    const systemInstruction =
      'You are an executive email summarization engine for AlphaNova Mail. Analyze all message body paragraphs in the provided email thread and write a concise, accurate, plain-text summary snippet that is strictly 2 sentences long. Sentence 1 should capture the core topic, decision, or situation across the thread; Sentence 2 should state the current status, key numbers/dates, or concrete next action. Do not use bullet points, markdown formatting, or prefatory phrases like "This email thread discusses". Return JSON with shape: {"summary": string, "keyTakeaway": string}.';

    const prompt = [
      `Thread Subject: ${subject || '(No subject)'}`,
      `Total Messages: ${sanitizedMessages.length}`,
      '',
      'Thread Body Paragraphs:',
      transcript,
    ].join('\n');

    try {
      let rawText: string | undefined;
      let usedEngine = selectedEngine;

      const callGeminiSummarize = async (modelToUse: string) => {
        const ai = createGeminiClient();
        if (!ai) {
          const err = new Error(
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI Summarize.'
          ) as Error & { status?: number };
          err.status = 503;
          throw err;
        }
        return ai.models.generateContent({
          model: modelToUse || MODEL_ID,
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: {
                  type: Type.STRING,
                  description:
                    'A concise, plain-text summary snippet of the email thread that is strictly 2 sentences long.',
                },
                keyTakeaway: {
                  type: Type.STRING,
                  description:
                    'A short 4-to-10 word executive headline highlighting the primary action or topic.',
                },
              },
              required: ['summary', 'keyTakeaway'],
            },
          },
        });
      };

      if (selectedEngine.provider === 'gemini') {
        let response;
        try {
          response = await callGeminiSummarize(selectedEngine.modelId);
        } catch (firstErr: unknown) {
          const firstStatus = (firstErr as { status?: number })?.status;
          if (firstStatus === 500 || firstStatus === 502 || firstStatus === 503 || firstStatus === 504) {
            await new Promise((resolve) => setTimeout(resolve, 650));
            response = await callGeminiSummarize(selectedEngine.modelId);
          } else {
            throw firstErr;
          }
        }
        rawText = response.text?.trim();
      } else {
        try {
          rawText = await executeExternalLlmJsonPrompt({
            engine: selectedEngine,
            systemInstruction,
            userPrompt: prompt,
          });
        } catch (extErr) {
          const geminiEngine = aiEnginesRegistry.find((e) => e.provider === 'gemini');
          if (autoFailoverToGemini && geminiEngine && resolveSecretForSlot('GEMINI_API_KEY') !== null) {
            usedEngine = geminiEngine;
            const fallbackResp = await callGeminiSummarize(geminiEngine.modelId);
            rawText = fallbackResp.text?.trim();
          } else {
            throw extErr;
          }
        }
      }

      if (!rawText) {
        res.status(502).json({
          error: `${usedEngine.name} returned an empty summary response. Please try again.`,
        });
        return;
      }

      const parsed = JSON.parse(extractFirstJsonObject(rawText)) as ParsedThreadSummaryResponse;
      const summary = sanitizeSingleLine(parsed.summary, 650);
      const keyTakeaway = sanitizeSingleLine(parsed.keyTakeaway, 120);

      if (!summary) {
        res.status(502).json({
          error: `${usedEngine.name} could not generate a summary for this thread. Please try again.`,
        });
        return;
      }

      res.json({
        model: usedEngine.modelId,
        engineId: usedEngine.id,
        engineName: usedEngine.name,
        provider: usedEngine.provider,
        summary,
        keyTakeaway: keyTakeaway || undefined,
        messageCount: sanitizedMessages.length,
        paragraphCount: totalParagraphCount,
        generatedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const errObj = err as { status?: number; message?: string };
      const statusCode =
        typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : 502;

      let message = `Unable to summarize thread with ${selectedEngine.name} right now.`;
      if (statusCode === 401 || statusCode === 403) {
        message = `${selectedEngine.name} authentication failed. Please check ${selectedEngine.secretSlot} in Settings > Secrets.`;
      } else if (statusCode === 429) {
        message = `${selectedEngine.name} rate limit reached. Wait a moment and try again.`;
      } else if (typeof errObj?.message === 'string' && errObj.message.trim()) {
        message = `${selectedEngine.name} error: ${errObj.message.slice(0, 220)}`;
      }

      res.status(statusCode).json({ error: message });
    }
  });

  // Per-account synced mailbox threads snapshot store (used with Service Worker offline cache)
  const mailboxThreadsStore = new Map<
    string,
    { accountEmail: string; threads: unknown[]; syncedAt: string }
  >();

  app.get(
    '/api/mailbox/threads',
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const actorEmail = req.authSession!.sub.toLowerCase();
      const entry = mailboxThreadsStore.get(actorEmail);
      res.setHeader('Cache-Control', 'no-store');
      if (!entry) {
        res.json({
          accountEmail: actorEmail,
          threads: null,
          syncedAt: new Date().toISOString(),
        });
        return;
      }
      res.json(entry);
    }
  );

  app.put(
    '/api/mailbox/threads',
    express.json({ limit: '2mb' }),
    requireAuth,
    (req: AuthenticatedRequest, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const actorEmail = req.authSession!.sub.toLowerCase();
      const body = (req.body ?? {}) as { threads?: unknown; syncedAt?: unknown };
      if (!Array.isArray(body.threads)) {
        res.status(400).json({ error: 'threads must be an array.' });
        return;
      }
      const boundedThreads = body.threads.slice(0, 500);
      const syncedAt =
        typeof body.syncedAt === 'string' && body.syncedAt.length <= 64
          ? body.syncedAt
          : new Date().toISOString();
      const snapshot = {
        accountEmail: actorEmail,
        threads: boundedThreads,
        syncedAt,
      };
      mailboxThreadsStore.set(actorEmail, snapshot);
      res.json({
        ok: true,
        accountEmail: actorEmail,
        threadCount: boundedThreads.length,
        syncedAt,
      });
    }
  );

  // Ensure Service Worker updates never get stuck in intermediate HTTP caches
  app.use('/sw.js', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    next();
  });

  // Unknown /api/* endpoints always return JSON 404 rather than HTML SPA fallback
  app.all('/api/*', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const useProductionStatic =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(distIndexPath));

  if (!useProductionStatic) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(distIndexPath);
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`AlphaNova Mail server listening on http://${HOST}:${PORT}`);
    // Pre-warm salted scrypt hashes in the background immediately after binding the port
    void ensureAuthHashesReady().catch((err) => {
      console.error('Background auth hash initialization warning:', err);
    });
  });
}

startServer().catch((error) => {
  console.error('Failed to start AlphaNova Mail server:', error);
  process.exit(1);
});
