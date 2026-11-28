import 'dotenv/config';
import crypto from 'crypto';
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

interface DirectoryMailboxAccount {
  name: string;
  email: string;
  title: string;
  department: string;
  tenantId: string;
  tenantName: string;
  role: 'Super Admin' | 'Tenant Admin' | 'Member';
  avatar?: string;
  quotaUsedGb: number;
  quotaLimitGb: number;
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
  role: 'Super Admin' | 'Tenant Admin' | 'Member';
  avatar?: string;
  quotaUsedGb: number;
  quotaLimitGb: number;
  authMethod: 'Password' | 'Workspace Setup' | 'Registered Account';
  sessionStartedAt: string;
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
    title: 'Principal Security Architect',
    department: 'Security Engineering',
    tenantId: 'ten-acme',
    tenantName: 'Acme Global Corp',
    role: 'Tenant Admin',
    avatar: '/src/assets/images/avatar_marcus_chen_1795810756390.jpg',
    quotaUsedGb: 22.8,
    quotaLimitGb: 50,
  },
  {
    name: 'Elena Rostova',
    email: 'elena.rostova@northstar-fin.com',
    title: 'Chief Information Officer',
    department: 'Executive IT',
    tenantId: 'ten-northstar',
    tenantName: 'Northstar Financial',
    role: 'Tenant Admin',
    avatar: '/src/assets/images/avatar_elena_rostova_1795810756780.jpg',
    quotaUsedGb: 31.5,
    quotaLimitGb: 100,
  },
  {
    name: 'David Okafor',
    email: 'david.okafor@kestrel-bio.eu',
    title: 'Director of IT & Compliance',
    department: 'Clinical Systems',
    tenantId: 'ten-kestrel',
    tenantName: 'Kestrel BioLabs',
    role: 'Member',
    avatar: '/src/assets/images/avatar_david_okafor_1795810756919.jpg',
    quotaUsedGb: 18.4,
    quotaLimitGb: 50,
  },
];

let claimedWorkspacePasswordHash: string | null = null;
let isClaimingInitialSetup = false;
const registeredAccounts = new Map<string, StoredRegisteredAccount>();
const revokedTokenJtis = new Map<string, number>();
const authAttemptsByIp = new Map<string, number[]>();

function getConfiguredEnvPassword(): string {
  return process.env.ALPHANOVA_MAILBOX_PASSWORD?.trim() || '';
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
  authMethod: SessionTokenPayload['authMethod']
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
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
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

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  // --- Mailbox Authentication Routes ---
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envConfigured = isEnvPasswordConfigured();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      requiresInitialSetup: !envConfigured && claimedWorkspacePasswordHash === null,
      envPasscodeConfigured: envConfigured,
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

    // 2. Check provisioned enterprise directory accounts
    const directoryAccount = DIRECTORY_ACCOUNTS.find((a) => a.email.toLowerCase() === email);
    if (!directoryAccount) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const envPassword = getConfiguredEnvPassword();
    let passwordMatches = false;
    if (envPassword.length > 0) {
      // Configured environment passcode always overrides claimed fallback hash
      passwordMatches = verifyConstantTimeString(password, envPassword);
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
    if (
      registeredAccounts.has(email) ||
      DIRECTORY_ACCOUNTS.some((a) => a.email.toLowerCase() === email)
    ) {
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

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI Quick Category.',
      });
      return;
    }

    const existingListText =
      existingFolders.length > 0 ? existingFolders.join(', ') : '(None yet)';

    const prompt = [
      'You are an enterprise email triage classifier for AlphaNova Mail.',
      'Analyze the incoming thread subject, sender name, sender email domain, and brief preview to recommend 3 concise top-level mailbox folders (such as "Finance", "Project X", "HR", "Security Audits", "Board Materials", "Legal", "Engineering", "Vendor Contracts", or "Compliance").',
      '',
      'Rules:',
      '1. Order suggestions from best fit to alternative fit (exactly 3 distinct top-level folder names).',
      '2. Each folder name must be concise (1 to 3 words, Title Case, no slashes or special symbols).',
      '3. If an existing user folder is a strong semantic fit, reuse its exact name and mark isExisting=true; otherwise propose a clean new top-level folder name and mark isExisting=false.',
      '4. Keep each reason under 14 words and specifically grounded in the sender or subject.',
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
      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: prompt,
        config: {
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

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini returned an empty classification response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as ParsedQuickCategoryResponse;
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
          error: 'Gemini could not produce folder suggestions for this message. Please retry.',
        });
        return;
      }

      const primary = normalizedSuggestions[0].folder;
      const rationale =
        sanitizeSingleLine(parsed.rationale, 200) ||
        `Recommended based on subject and sender (${senderEmail || senderName}).`;

      res.json({
        model: MODEL_ID,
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

      let message = 'Unable to classify thread with Gemini right now.';
      if (statusCode === 401 || statusCode === 403) {
        message = 'Gemini API authentication failed. Verify GEMINI_API_KEY permissions.';
      } else if (statusCode === 429) {
        message = 'Gemini API rate limit reached. Wait a moment and try again.';
      } else if (typeof errObj?.message === 'string' && errObj.message.trim()) {
        message = `Gemini API error: ${errObj.message.slice(0, 220)}`;
      }

      res.status(statusCode).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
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
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`AlphaNova Mail server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start AlphaNova Mail server:', error);
  process.exit(1);
});
