import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const MODEL_ID = 'gemini-4-hydrogen';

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

  app.post('/api/ai/quick-category', async (req: Request, res: Response) => {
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
      'You are an enterprise email triage classifier for Meridian Mail.',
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
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
    console.log(`Meridian Mail server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start Meridian Mail server:', error);
  process.exit(1);
});
