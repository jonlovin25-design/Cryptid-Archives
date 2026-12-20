/**
 * Cryptid Archives — Zero-Cost Production Backend (Cloudflare Worker)
 *
 * Free tier: Cloudflare Workers Free Plan (100,000 requests/day, no billing required).
 * Protects GEMINI_API_KEY exclusively as a Worker secret (`wrangler secret put GEMINI_API_KEY`).
 *
 * Endpoints:
 *   GET  /api/health
 *   POST /api/archivist
 *   POST /api/archivist/limit   (Admin Firebase ID token required)
 *   POST /api/check-source      (Admin Firebase ID token required)
 *   GET  /api/ingestion-preview
 */

export interface Env {
  GEMINI_API_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  ADMIN_EMAIL?: string;
  ALLOWED_ORIGINS?: string;
  GEMINI_MODEL?: string;
  DAILY_GLOBAL_LIMIT?: string;
  DAILY_USER_LIMIT?: string;
  RATE_KV?: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  };
}

const DEFAULT_PROJECT_ID = 'gen-lang-client-0801835337';
const DEFAULT_ADMIN_EMAIL = 'vincisreptiles@gmail.com';
const DEFAULT_ALLOWED_ORIGINS = ['https://jonlovin25-design.github.io'];
const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_USER_LIMIT = 20;
const DEFAULT_GLOBAL_LIMIT = 150;
const MAX_REDIRECTS = 3;

interface VerifiedToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface JwkKey {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
}

// Lightweight per-isolate fallback counters when KV is not bound
const memoryCounters = new Map<string, number>();
let cachedJwks: { keys: JwkKey[]; expiresAt: number } | null = null;

function parseAllowedOrigins(env: Env): Set<string> {
  const raw = env.ALLOWED_ORIGINS
    ? env.ALLOWED_ORIGINS.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;
  return new Set(raw);
}

function buildCorsHeaders(request: Request, env: Env): HeadersInit {
  const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');
  const allowed = parseAllowedOrigins(env);
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
  if (origin && allowed.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResponse(
  body: unknown,
  status: number,
  request: Request,
  env: Env,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...buildCorsHeaders(request, env),
    },
  });
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getFirebaseJwks(): Promise<JwkKey[]> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAt > now) {
    return cachedJwks.keys;
  }
  const resp = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Unable to retrieve Firebase signing keys.');
  }
  const data = (await resp.json()) as { keys?: JwkKey[] };
  const keys = data.keys ?? [];
  cachedJwks = { keys, expiresAt: now + 60 * 60 * 1000 };
  return keys;
}

async function verifyFirebaseIdToken(request: Request, env: Env): Promise<VerifiedToken | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const projectId = env.FIREBASE_PROJECT_ID || DEFAULT_PROJECT_ID;
  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0]))) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1]))) as {
      iss?: string;
      aud?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (payload.aud !== projectId) return null;
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

    const keys = await getFirebaseJwks();
    const jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );

    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlToBytes(parts[2]);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signature,
      signingInput,
    );
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: (payload.email || '').toLowerCase(),
      emailVerified: payload.email_verified === true,
    };
  } catch {
    return null;
  }
}

function isAdminUser(token: VerifiedToken | null, env: Env): boolean {
  if (!token || !token.emailVerified) return false;
  const adminEmail = (env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).toLowerCase();
  return token.email === adminEmail;
}

async function getCounter(key: string, env: Env): Promise<number> {
  if (env.RATE_KV) {
    const val = await env.RATE_KV.get(key);
    return val ? Number(val) || 0 : 0;
  }
  return memoryCounters.get(key) ?? 0;
}

async function incrementCounter(key: string, env: Env, ttlSeconds = 86400 * 2): Promise<number> {
  const next = (await getCounter(key, env)) + 1;
  if (env.RATE_KV) {
    await env.RATE_KV.put(key, String(next), { expirationTtl: ttlSeconds });
  } else {
    memoryCounters.set(key, next);
  }
  return next;
}

async function getConfiguredDailyLimit(env: Env): Promise<number> {
  const fallback = Number(env.DAILY_USER_LIMIT || DEFAULT_USER_LIMIT);
  if (env.RATE_KV) {
    const stored = await env.RATE_KV.get('config:daily_limit');
    if (stored) {
      const num = Number(stored);
      if (Number.isFinite(num) && num >= 1 && num <= 500) return Math.round(num);
    }
  }
  return Number.isFinite(fallback) && fallback >= 1 ? Math.round(fallback) : DEFAULT_USER_LIMIT;
}

function isSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '127.0.0.1' ||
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

async function checkExternalUrlSafely(rawUrl: string): Promise<{
  ok: boolean;
  status: number;
  statusText?: string;
  finalUrl?: string;
  error?: string;
}> {
  let current = isSafeExternalUrl(rawUrl);
  if (!current) {
    return { ok: false, status: 0, error: 'Blocked unsafe or invalid URL destination.' };
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      let resp = await fetch(current.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'CryptidArchivesLinkChecker/1.0' },
      });

      if (resp.status === 405 || resp.status === 501) {
        resp = await fetch(current.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: { 'User-Agent': 'CryptidArchivesLinkChecker/1.0' },
        });
      }
      clearTimeout(timer);

      if ([301, 302, 303, 307, 308].includes(resp.status)) {
        const location = resp.headers.get('Location');
        if (!location || hop === MAX_REDIRECTS) {
          return { ok: false, status: resp.status, error: 'Too many redirects or missing Location.' };
        }
        const resolved = new URL(location, current).toString();
        const nextSafe = isSafeExternalUrl(resolved);
        if (!nextSafe) {
          return { ok: false, status: 0, error: 'Redirect target blocked for security.' };
        }
        current = nextSafe;
        continue;
      }

      return {
        ok: resp.ok || resp.status === 403 || resp.status === 405,
        status: resp.status,
        statusText: resp.statusText,
        finalUrl: current.toString(),
      };
    } catch (err) {
      clearTimeout(timer);
      return {
        ok: false,
        status: 0,
        error: err instanceof Error ? err.message : 'Request timed out or failed.',
      };
    }
  }

  return { ok: false, status: 0, error: 'Exceeded redirect limit.' };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');
    const allowed = parseAllowedOrigins(env);

    if (request.method === 'OPTIONS') {
      if (origin && !allowed.has(origin)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: buildCorsHeaders(request, env) });
    }

    // Health endpoint (public, non-sensitive)
    if (request.method === 'GET' && url.pathname === '/api/health') {
      const dailyLimit = await getConfiguredDailyLimit(env);
      return jsonResponse(
        {
          status: 'ok',
          runtime: 'cloudflare-worker',
          archivistConfigured: Boolean(env.GEMINI_API_KEY),
          dailyLimit,
        },
        200,
        request,
        env,
      );
    }

    // Admin daily limit configuration
    if (request.method === 'POST' && url.pathname === '/api/archivist/limit') {
      const verified = await verifyFirebaseIdToken(request, env);
      if (!isAdminUser(verified, env)) {
        return jsonResponse({ error: 'Administrator authentication required.' }, 403, request, env);
      }
      let body: { dailyLimit?: unknown };
      try {
        body = (await request.json()) as { dailyLimit?: unknown };
      } catch {
        return jsonResponse({ error: 'Invalid JSON payload.' }, 400, request, env);
      }
      const nextLimit = Number(body?.dailyLimit);
      if (!Number.isFinite(nextLimit) || nextLimit < 1 || nextLimit > 500) {
        return jsonResponse({ error: 'dailyLimit must be between 1 and 500.' }, 400, request, env);
      }
      const rounded = Math.round(nextLimit);
      if (env.RATE_KV) {
        await env.RATE_KV.put('config:daily_limit', String(rounded));
      }
      return jsonResponse({ dailyLimit: rounded }, 200, request, env);
    }

    // The Archivist AI endpoint (Gemini free tier, secret-protected)
    if (request.method === 'POST' && url.pathname === '/api/archivist') {
      if (!env.GEMINI_API_KEY) {
        return jsonResponse(
          {
            error:
              'The Archivist AI service is temporarily unavailable while free-tier API credentials are configured.',
          },
          503,
          request,
          env,
        );
      }

      if (origin && !allowed.has(origin)) {
        return jsonResponse({ error: 'Origin not permitted.' }, 403, request, env);
      }

      let body: { question?: unknown; context?: unknown };
      try {
        body = (await request.json()) as { question?: unknown; context?: unknown };
      } catch {
        return jsonResponse({ error: 'Invalid JSON payload.' }, 400, request, env);
      }

      const question = typeof body?.question === 'string' ? body.question.trim() : '';
      const contextSummary = typeof body?.context === 'string' ? body.context.slice(0, 20000) : '';
      if (question.length < 3 || question.length > 1000) {
        return jsonResponse(
          { error: 'Please enter a research question between 3 and 1000 characters.' },
          400,
          request,
          env,
        );
      }

      // Require verified sign-in when Authorization header is provided; derive rate key from UID or IP
      const verified = await verifyFirebaseIdToken(request, env);
      const clientIp = request.headers.get('CF-Connecting-IP') || 'guest';
      const userKey = verified ? `uid:${verified.uid}` : `ip:${clientIp}`;
      const day = new Date().toISOString().slice(0, 10);

      const userLimit = await getConfiguredDailyLimit(env);
      const globalLimit = Number(env.DAILY_GLOBAL_LIMIT || DEFAULT_GLOBAL_LIMIT);

      const globalKey = `archivist:global:${day}`;
      const perUserKey = `archivist:${day}:${userKey}`;

      const [globalCount, userCount] = await Promise.all([
        getCounter(globalKey, env),
        getCounter(perUserKey, env),
      ]);

      if (globalCount >= globalLimit) {
        return jsonResponse(
          {
            error:
              'The Archivist has reached today’s free-tier research allowance. Please return tomorrow — all dossiers and historical archives remain open.',
            remaining: 0,
            limit: userLimit,
          },
          429,
          request,
          env,
        );
      }
      if (userCount >= userLimit) {
        return jsonResponse(
          {
            error: `Daily research query limit reached (${userLimit}/day). Please try again tomorrow.`,
            remaining: 0,
            limit: userLimit,
          },
          429,
          request,
          env,
        );
      }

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

      const model = env.GEMINI_MODEL || DEFAULT_MODEL;
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

      const geminiResp = await fetch(geminiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: promptInput }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 1024,
          },
        }),
      });

      if (geminiResp.status === 429) {
        return jsonResponse(
          {
            error:
              'The Archivist’s free-tier allowance is temporarily exhausted. AI responses are paused so no charges are incurred — please try again later.',
            remaining: 0,
            limit: userLimit,
          },
          429,
          request,
          env,
        );
      }

      if (!geminiResp.ok) {
        return jsonResponse(
          { error: 'The Archivist is temporarily unavailable. Please try again shortly.' },
          502,
          request,
          env,
        );
      }

      const data = (await geminiResp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const answer = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (!answer) {
        return jsonResponse(
          { error: 'The Archivist returned an empty response. Please rephrase your question.' },
          502,
          request,
          env,
        );
      }

      const [, nextUserCount] = await Promise.all([
        incrementCounter(globalKey, env),
        incrementCounter(perUserKey, env),
      ]);

      return jsonResponse(
        {
          answer,
          remaining: Math.max(0, userLimit - nextUserCount),
          limit: userLimit,
        },
        200,
        request,
        env,
      );
    }

    // Source link verification (Admin only + SSRF & redirect protection)
    if (request.method === 'POST' && url.pathname === '/api/check-source') {
      const verified = await verifyFirebaseIdToken(request, env);
      if (!isAdminUser(verified, env)) {
        return jsonResponse({ error: 'Administrator authentication required.' }, 403, request, env);
      }

      const day = new Date().toISOString().slice(0, 10);
      const checkKey = `checks:${day}:${verified?.uid || 'anon'}`;
      if ((await getCounter(checkKey, env)) >= 120) {
        return jsonResponse({ error: 'Daily link-check allowance reached.' }, 429, request, env);
      }

      let body: { url?: unknown };
      try {
        body = (await request.json()) as { url?: unknown };
      } catch {
        return jsonResponse({ error: 'Invalid JSON payload.' }, 400, request, env);
      }
      const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
      await incrementCounter(checkKey, env);
      const result = await checkExternalUrlSafely(rawUrl);
      return jsonResponse(
        { ...result, checkedAt: new Date().toISOString() },
        200,
        request,
        env,
      );
    }

    // Wikimedia Commons preview proxy (also callable directly from browser)
    if (request.method === 'GET' && url.pathname === '/api/ingestion-preview') {
      const queryTerm = (url.searchParams.get('q') || 'Loch Ness Monster').trim().slice(0, 80);
      if (!queryTerm) {
        return jsonResponse({ error: 'Search query required.' }, 400, request, env);
      }
      try {
        const api = new URL('https://commons.wikimedia.org/w/api.php');
        api.searchParams.set('action', 'query');
        api.searchParams.set('list', 'search');
        api.searchParams.set('srsearch', `${queryTerm} cryptozoology OR folklore OR newspaper`);
        api.searchParams.set('srnamespace', '6');
        api.searchParams.set('srlimit', '6');
        api.searchParams.set('format', 'json');
        api.searchParams.set('origin', '*');

        const resp = await fetch(api.toString(), {
          headers: { 'User-Agent': 'CryptidArchivesResearchTool/1.0' },
        });
        if (!resp.ok) {
          throw new Error(`Wikimedia returned ${resp.status}`);
        }
        const data = (await resp.json()) as {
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
        return jsonResponse(
          { query: queryTerm, items, fetchedAt: new Date().toISOString() },
          200,
          request,
          env,
        );
      } catch (err) {
        return jsonResponse(
          {
            error: err instanceof Error ? err.message : 'Unable to reach Wikimedia Commons.',
            items: [],
          },
          502,
          request,
          env,
        );
      }
    }

    return jsonResponse({ error: 'Not found.' }, 404, request, env);
  },
};
