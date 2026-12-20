import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client using the Interactions API
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Lightweight in-memory daily rate limiter for THE ARCHIVIST
const DAILY_DEFAULT_LIMIT = 40;
let runtimeDailyLimit = DAILY_DEFAULT_LIMIT;
const usageByDayAndKey = new Map<string, number>();

function checkAndIncrementQuota(clientKey: string): { allowed: boolean; remaining: number; limit: number } {
  const day = new Date().toISOString().slice(0, 10);
  const bucketKey = `${day}:${clientKey}`;
  const current = usageByDayAndKey.get(bucketKey) ?? 0;
  if (current >= runtimeDailyLimit) {
    return { allowed: false, remaining: 0, limit: runtimeDailyLimit };
  }
  usageByDayAndKey.set(bucketKey, current + 1);
  return { allowed: true, remaining: runtimeDailyLimit - (current + 1), limit: runtimeDailyLimit };
}

// SSRF guard for external URL verification
const FIREBASE_PROJECT_ID = 'gen-lang-client-0801835337';
const ADMIN_EMAIL = 'vincisreptiles@gmail.com';
let cachedJwks: { keys: Array<{ kid: string; n: string; e: string }>; expiresAt: number } | null = null;

function decodeBase64Url(input: string): ArrayBuffer {
  const buf = Buffer.from(input, 'base64url');
  const ab = new ArrayBuffer(buf.byteLength);
  new Uint8Array(ab).set(buf);
  return ab;
}

async function verifyAdminBearerToken(req: Request): Promise<{ uid: string; email: string } | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const parts = authHeader.slice(7).trim().split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      iss?: string;
      aud?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (payload.email_verified !== true || (payload.email || '').toLowerCase() !== ADMIN_EMAIL) {
      return null;
    }

    if (!cachedJwks || cachedJwks.expiresAt <= Date.now()) {
      const jwksResp = await fetch(
        'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
      );
      if (!jwksResp.ok) return null;
      const data = (await jwksResp.json()) as {
        keys?: Array<{ kid: string; n: string; e: string }>;
      };
      cachedJwks = { keys: data.keys ?? [], expiresAt: Date.now() + 60 * 60 * 1000 };
    }

    const jwk = cachedJwks.keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;

    const cryptoKey = await globalThis.crypto.subtle.importKey(
      'jwk',
      { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const sigInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const sigBytes = decodeBase64Url(parts[2]);
    const valid = await globalThis.crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      sigBytes,
      sigInput,
    );
    if (!valid) return null;
    return { uid: payload.sub, email: payload.email || '' };
  } catch {
    return null;
  }
}

function isSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === 'metadata.google.internal' ||
      host.startsWith('10.') ||
      host.startsWith('127.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.startsWith('::ffff:') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80:') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^\d+$/.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      archivistConfigured: Boolean(process.env.GEMINI_API_KEY),
      dailyLimit: runtimeDailyLimit,
    });
  });

  app.post('/api/archivist/limit', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(403).json({ error: 'Administrator authentication required.' });
      return;
    }
    const nextLimit = Number(req.body?.dailyLimit);
    if (!Number.isFinite(nextLimit) || nextLimit < 1 || nextLimit > 500) {
      res.status(400).json({ error: 'dailyLimit must be a number between 1 and 500.' });
      return;
    }
    runtimeDailyLimit = Math.round(nextLimit);
    res.json({ dailyLimit: runtimeDailyLimit });
  });

  app.post('/api/archivist', async (req: Request, res: Response) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const contextSummary = typeof req.body?.context === 'string' ? req.body.context.slice(0, 26000) : '';
      const userKey =
        typeof req.body?.userId === 'string' && req.body.userId.length > 0
          ? req.body.userId.slice(0, 80)
          : String(req.ip || 'guest');

      if (question.length < 3 || question.length > 1000) {
        res.status(400).json({ error: 'Please enter a research question between 3 and 1000 characters.' });
        return;
      }

      const quota = checkAndIncrementQuota(userKey);
      if (!quota.allowed) {
        res.status(429).json({
          error: `Daily research query limit reached (${quota.limit}/day). Try again tomorrow.`,
          remaining: 0,
          limit: quota.limit,
        });
        return;
      }

      const ai = getGeminiClient();

      const systemInstruction = [
        'You are THE ARCHIVIST, the specialized cryptozoology research assistant for "Cryptid Archives: The Unexplained Files".',
        'Your tone is calm, scholarly, museum-grade, objective, and deeply knowledgeable.',
        'MANDATORY INTEGRITY RULES:',
        '1. Prioritize facts, dates, locations, classifications, and sources provided in the supplied ARCHIVE CONTEXT.',
        '2. Explicitly distinguish between: (a) documented history, (b) eyewitness allegations, (c) cultural folklore/mythology, (d) scientific analysis & known hoaxes, and (e) speculation.',
        '3. Never invent newspaper clippings, dates, witness names, archival IDs, URLs, or scientific studies. If reliable documentation is absent in the context, state that clearly.',
        '4. Never assign arbitrary existence percentages (e.g., never say "30% chance it exists").',
        '5. When referencing a creature or source from the context, cite its title and internal reference code (e.g., [Bigfoot · CA-NA-001]).',
        '6. Structure responses concisely with clear short sections and bullet points so researchers can scan easily.',
      ].join('\n');

      const promptInput = [
        'ARCHIVE CONTEXT (verified records from the application database):',
        contextSummary || 'No specific records supplied.',
        '',
        'RESEARCHER QUESTION:',
        question,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: promptInput,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'The Archivist returned an empty response. Please rephrase your question.' });
        return;
      }

      res.json({
        answer,
        remaining: quota.remaining,
        limit: quota.limit,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach The Archivist service.';
      console.error('Archivist API error:', message);
      if (message.includes('GEMINI_API_KEY')) {
        res.status(503).json({
          error: 'The Archivist requires a configured Gemini API key in Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({ error: message });
    }
  });

  // Safe external URL status checker for Admin link health monitoring
  app.post('/api/check-source', async (req: Request, res: Response) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(403).json({ ok: false, status: 0, error: 'Administrator authentication required.' });
      return;
    }
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    let current = isSafeExternalUrl(rawUrl);
    if (!current) {
      res.status(400).json({ ok: false, status: 0, error: 'Invalid or disallowed URL protocol/host.' });
      return;
    }

    const MAX_REDIRECTS = 3;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        let resp = await fetch(current.toString(), {
          method: 'HEAD',
          redirect: 'manual',
          signal: controller.signal,
          headers: { 'User-Agent': 'CryptidArchivesLinkCheck/1.0' },
        });
        if (resp.status === 405 || resp.status === 501) {
          resp = await fetch(current.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: { 'User-Agent': 'CryptidArchivesLinkCheck/1.0' },
          });
        }
        clearTimeout(timer);

        if ([301, 302, 303, 307, 308].includes(resp.status)) {
          const location = resp.headers.get('location');
          if (!location || hop === MAX_REDIRECTS) {
            res.json({
              ok: false,
              status: resp.status,
              error: 'Too many redirects or missing Location header.',
              checkedAt: new Date().toISOString(),
            });
            return;
          }
          const nextSafe = isSafeExternalUrl(new URL(location, current).toString());
          if (!nextSafe) {
            res.json({
              ok: false,
              status: 0,
              error: 'Redirect destination blocked for security.',
              checkedAt: new Date().toISOString(),
            });
            return;
          }
          current = nextSafe;
          continue;
        }

        res.json({
          ok: resp.ok || resp.status === 403 || resp.status === 405,
          status: resp.status,
          statusText: resp.statusText,
          finalUrl: current.toString(),
          checkedAt: new Date().toISOString(),
        });
        return;
      } catch (err) {
        clearTimeout(timer);
        res.json({
          ok: false,
          status: 0,
          error: err instanceof Error ? err.message : 'Request timed out or failed.',
          checkedAt: new Date().toISOString(),
        });
        return;
      }
    }
  });

  // Real Wikimedia Commons API search for Admin archive ingestion review queue
  app.get('/api/ingestion-preview', async (req: Request, res: Response) => {
    const queryTerm = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : 'Loch Ness Monster';
    if (!queryTerm) {
      res.status(400).json({ error: 'Search query required.' });
      return;
    }

    try {
      const apiUrl = new URL('https://commons.wikimedia.org/w/api.php');
      apiUrl.searchParams.set('action', 'query');
      apiUrl.searchParams.set('list', 'search');
      apiUrl.searchParams.set('srsearch', `${queryTerm} cryptozoology OR folklore OR newspaper`);
      apiUrl.searchParams.set('srnamespace', '6');
      apiUrl.searchParams.set('srlimit', '6');
      apiUrl.searchParams.set('format', 'json');
      apiUrl.searchParams.set('origin', '*');

      const response = await fetch(apiUrl.toString(), {
        headers: { 'User-Agent': 'CryptidArchivesResearchTool/1.0' },
      });

      if (!response.ok) {
        throw new Error(`Wikimedia Commons returned ${response.status}`);
      }

      const data = (await response.json()) as {
        query?: { search?: Array<{ pageid: number; title: string; snippet: string; timestamp: string }> };
      };

      const items = (data.query?.search ?? []).map((item) => ({
        id: `wiki-${item.pageid}`,
        title: item.title.replace(/^File:/, ''),
        snippet: item.snippet.replace(/<[^>]+>/g, ''),
        timestamp: item.timestamp,
        sourceInstitution: 'Wikimedia Commons',
        sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
        reviewStatus: 'pending_review',
      }));

      res.json({ query: queryTerm, items, fetchedAt: new Date().toISOString() });
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Could not fetch external repository preview.',
        items: [],
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cryptid Archives server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
