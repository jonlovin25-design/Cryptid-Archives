import { auth } from './firebase';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export interface IngestionPreviewItem {
  id: string;
  title: string;
  snippet: string;
  timestamp?: string;
  sourceInstitution: string;
  sourceUrl: string;
  reviewStatus: string;
}

/**
 * Detects whether the app is running as a pure static site (e.g., GitHub Pages)
 * without a configured serverless API URL.
 */
export function isStaticOnlyHost(): boolean {
  if (RAW_API_BASE.length > 0) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || host === 'github.io';
}

export function hasConfiguredApiBackend(): boolean {
  return !isStaticOnlyHost();
}

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${RAW_API_BASE}${normalized}`;
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const currentUser = auth.currentUser;
  if (currentUser) {
    try {
      const token = await currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Proceed without token if refresh fails; server enforces auth where required.
    }
  }
  return headers;
}

/**
 * Reads JSON safely so static 404 HTML responses never crash with a raw JSON syntax error.
 */
export async function safeJson<T>(resp: Response): Promise<T | null> {
  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return null;
  try {
    return (await resp.json()) as T;
  } catch {
    return null;
  }
}

/**
 * Queries Wikimedia Commons directly from the browser using native CORS (origin=*).
 * Requires zero backend server and $0 hosting cost on GitHub Pages.
 */
export async function fetchWikimediaIngestionDirect(
  queryTerm: string,
): Promise<IngestionPreviewItem[]> {
  const clean = queryTerm.trim().slice(0, 80);
  if (!clean) return [];

  const api = new URL('https://commons.wikimedia.org/w/api.php');
  api.searchParams.set('action', 'query');
  api.searchParams.set('list', 'search');
  api.searchParams.set('srsearch', `${clean} cryptozoology OR folklore OR newspaper`);
  api.searchParams.set('srnamespace', '6');
  api.searchParams.set('srlimit', '6');
  api.searchParams.set('format', 'json');
  api.searchParams.set('origin', '*');

  const response = await fetch(api.toString());
  if (!response.ok) {
    throw new Error(`Wikimedia Commons returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    query?: {
      search?: Array<{ pageid: number; title: string; snippet: string; timestamp: string }>;
    };
  };

  return (data.query?.search ?? []).map((item) => ({
    id: `wiki-${item.pageid}`,
    title: item.title.replace(/^File:/, ''),
    snippet: item.snippet.replace(/<[^>]+>/g, ''),
    timestamp: item.timestamp,
    sourceInstitution: 'Wikimedia Commons',
    sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
    reviewStatus: 'pending_review',
  }));
}
