import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
  Shield,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { useArchive } from '../context/ArchiveContext';
import { CRYPTIDS } from '../data/cryptids';
import { ARCHIVE_ITEMS } from '../data/archives';
import { AuditLogDoc, CorrectionRequestDoc, SubmissionDoc } from '../types';
import {
  apiUrl,
  fetchWikimediaIngestionDirect,
  getAuthHeaders,
  hasConfiguredApiBackend,
  safeJson,
} from '../lib/api';

interface AdminViewProps {
  onBack: () => void;
}

interface LinkCheckResult {
  url: string;
  ok: boolean;
  status: number;
  error?: string;
}

interface IngestionItem {
  id: string;
  title: string;
  snippet: string;
  sourceInstitution: string;
  sourceUrl: string;
  reviewStatus: string;
}

export const AdminView: React.FC<AdminViewProps> = ({ onBack }) => {
  const { user, isAdmin, adminConfig, refreshAdminConfig, refreshCommunitySightings } = useArchive();
  const [tab, setTab] = useState<'moderation' | 'corrections' | 'config' | 'links' | 'ingestion' | 'audit'>('moderation');

  const [submissions, setSubmissions] = useState<SubmissionDoc[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRequestDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDoc[]>([]);

  const [featuredId, setFeaturedId] = useState(adminConfig.featuredCryptidId);
  const [dailyLimit, setDailyLimit] = useState(adminConfig.dailyAiLimit);
  const [accessEnabled, setAccessEnabled] = useState(adminConfig.archivistAccessEnabled);
  const [broadcast, setBroadcast] = useState(adminConfig.broadcastMessage || '');
  const [configMsg, setConfigMsg] = useState('');

  const [linkResults, setLinkResults] = useState<LinkCheckResult[]>([]);
  const [checkingLinks, setCheckingLinks] = useState(false);

  const [ingestQuery, setIngestQuery] = useState('Loch Ness Monster');
  const [ingestItems, setIngestItems] = useState<IngestionItem[]>([]);
  const [ingestLoading, setIngestLoading] = useState(false);

  const writeAudit = useCallback(
    async (action: string, targetPath: string, summary: string) => {
      if (!user) return;
      const logId = `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'audit_logs', logId), {
          actorUid: user.uid,
          actorEmail: user.email || '',
          action,
          targetPath,
          summary: summary.slice(0, 600),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Audit log error:', err);
      }
    },
    [user],
  );

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const subSnap = await getDocs(query(collection(db, 'submissions'), limit(60)));
      setSubmissions(subSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SubmissionDoc, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'submissions');
    }
    try {
      const corSnap = await getDocs(query(collection(db, 'correction_requests'), limit(60)));
      setCorrections(corSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CorrectionRequestDoc, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'correction_requests');
    }
    try {
      const logSnap = await getDocs(
        query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(40)),
      );
      setAuditLogs(logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogDoc, 'id'>) })));
    } catch (err) {
      console.error('Audit read notice:', err);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleModerateSubmission = async (subId: string, nextStatus: 'approved' | 'rejected' | 'under_review') => {
    try {
      await updateDoc(doc(db, 'submissions', subId), {
        status: nextStatus,
        moderatorNote: `Reviewed by admin on ${new Date().toISOString().slice(0, 10)}.`,
        updatedAt: serverTimestamp(),
      });
      setSubmissions((prev) => prev.map((s) => (s.id === subId ? { ...s, status: nextStatus } : s)));
      await writeAudit('moderate_submission', `submissions/${subId}`, `Set status to ${nextStatus}`);
      await refreshCommunitySightings();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `submissions/${subId}`);
    }
  };

  const handleResolveCorrection = async (corId: string, status: 'resolved' | 'dismissed') => {
    try {
      await updateDoc(doc(db, 'correction_requests', corId), {
        status,
        updatedAt: serverTimestamp(),
      });
      setCorrections((prev) => prev.map((c) => (c.id === corId ? { ...c, status } : c)));
      await writeAudit('resolve_correction', `correction_requests/${corId}`, `Marked ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `correction_requests/${corId}`);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setConfigMsg('');
    try {
      await setDoc(doc(db, 'admin_config', 'global'), {
        featuredCryptidId: featuredId,
        dailyAiLimit: Number(dailyLimit),
        archivistAccessEnabled: accessEnabled,
        broadcastMessage: broadcast.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
        updatedBy: user.uid,
      });
      if (hasConfiguredApiBackend()) {
        try {
          const headers = await getAuthHeaders();
          await fetch(apiUrl('/api/archivist/limit'), {
            method: 'POST',
            headers,
            body: JSON.stringify({ dailyLimit: Number(dailyLimit) }),
          });
        } catch {
          // Firestore admin_config remains the primary persisted source of truth.
        }
      }
      await writeAudit('update_config', 'admin_config/global', `Featured=${featuredId}, AI Limit=${dailyLimit}`);
      await refreshAdminConfig();
      setConfigMsg('Configuration updated.');
    } catch (err) {
      setConfigMsg(err instanceof Error ? err.message : 'Unable to save configuration.');
    }
  };

  const handleCheckSampleLinks = async () => {
    setCheckingLinks(true);
    setLinkResults([]);
    const urls = Array.from(new Set(ARCHIVE_ITEMS.slice(0, 8).map((a) => a.sourceUrl)));

    if (!hasConfiguredApiBackend()) {
      setLinkResults(
        urls.map((url) => ({
          url,
          ok: false,
          status: 0,
          error: 'Backend verifier not configured on static host (open link directly to inspect)',
        })),
      );
      setCheckingLinks(false);
      return;
    }

    const headers = await getAuthHeaders();
    const results: LinkCheckResult[] = [];
    for (const url of urls) {
      try {
        const resp = await fetch(apiUrl('/api/check-source'), {
          method: 'POST',
          headers,
          body: JSON.stringify({ url }),
        });
        const data = await safeJson<{ ok: boolean; status: number; error?: string }>(resp);
        if (!data) {
          results.push({
            url,
            ok: false,
            status: resp.status,
            error: 'Verification backend unavailable.',
          });
        } else {
          results.push({ url, ok: data.ok, status: data.status, error: data.error });
        }
      } catch (err) {
        results.push({ url, ok: false, status: 0, error: String(err) });
      }
    }
    setLinkResults(results);
    setCheckingLinks(false);
  };

  const handleRunIngestion = async () => {
    setIngestLoading(true);
    try {
      if (hasConfiguredApiBackend()) {
        const resp = await fetch(apiUrl(`/api/ingestion-preview?q=${encodeURIComponent(ingestQuery)}`));
        const data = await safeJson<{ items?: IngestionItem[] }>(resp);
        if (resp.ok && data?.items) {
          setIngestItems(data.items);
          return;
        }
      }
      // Fallback: Wikimedia Commons supports direct CORS requests with zero backend cost.
      const items = await fetchWikimediaIngestionDirect(ingestQuery);
      setIngestItems(items);
    } catch {
      setIngestItems([]);
    } finally {
      setIngestLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs text-[#C6B89C]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
        <div className="rounded border border-[#963C3C]/40 bg-[#101C16] p-6 space-y-2">
          <h1 className="font-display text-3xl text-[#E1E4DF] flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#963C3C]" />
            Administrator Access Required
          </h1>
          <p className="text-xs text-[#9BA39D]">
            Sign in with the verified archive administrator Google account to access moderation queues, link health monitoring, and audit logs.
          </p>
        </div>
      </div>
    );
  }

  const missingReconstructions = CRYPTIDS.filter((c) => !c.imageUrl).length;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <header className="border-b border-[#C6B89C]/15 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-mono-archive text-[#C6B89C] hover:text-[#E1E4DF] mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
          <h1 className="font-display text-4xl font-semibold text-[#E1E4DF]">Administrative Control Panel</h1>
          <p className="text-xs text-[#9BA39D]">
            Research gap report: {CRYPTIDS.length} dossiers · {ARCHIVE_ITEMS.length} archives · {missingReconstructions} using field silhouette plates pending dedicated visual generation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdminData()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#C6B89C]/25 rounded text-[#E1E4DF] hover:bg-[#1B211F]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </header>

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[#C6B89C]/15">
        {([
          ['moderation', `Submissions (${submissions.length})`],
          ['corrections', `Corrections (${corrections.length})`],
          ['config', 'Configuration'],
          ['links', 'Link Monitor'],
          ['ingestion', 'Archive Pipeline'],
          ['audit', 'Audit Logs'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2.5 text-xs font-mono-archive whitespace-nowrap border-b-2 transition-colors ${
              tab === key ? 'border-[#63C77B] text-[#E1E4DF]' : 'border-transparent text-[#9BA39D] hover:text-[#E1E4DF]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'moderation' && (
        <div className="space-y-3">
          {submissions.length === 0 ? (
            <p className="text-xs text-[#9BA39D]">No community submissions in the queue.</p>
          ) : (
            submissions.map((s) => (
              <div key={s.id} className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-[#E1E4DF]">{s.cryptidName}</div>
                    <div className="text-xs text-[#9BA39D]">
                      {s.encounterDate} · {s.approximateLocation}, {s.country} · Status: {s.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => void handleModerateSubmission(s.id, 'approved')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#63C77B] text-[#080B0A] rounded font-medium"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleModerateSubmission(s.id, 'rejected')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#963C3C] text-[#E1E4DF] rounded"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#E1E4DF]/85 leading-relaxed">{s.encounterSummary}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'corrections' && (
        <div className="space-y-3">
          {corrections.length === 0 ? (
            <p className="text-xs text-[#9BA39D]">No open correction or broken-link requests.</p>
          ) : (
            corrections.map((c) => (
              <div key={c.id} className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs">
                  <div className="font-mono-archive text-[#C6B89C]">
                    {c.issueType} · {c.targetType}/{c.targetId} · {c.status}
                  </div>
                  <p className="text-[#E1E4DF]">{c.details}</p>
                </div>
                <div className="flex gap-2 shrink-0 text-xs">
                  <button
                    type="button"
                    onClick={() => void handleResolveCorrection(c.id, 'resolved')}
                    className="px-3 py-1.5 bg-[#63C77B] text-[#080B0A] rounded font-medium"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleResolveCorrection(c.id, 'dismissed')}
                    className="px-3 py-1.5 border border-[#C6B89C]/25 text-[#9BA39D] rounded"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'config' && (
        <form onSubmit={handleSaveConfig} className="max-w-xl space-y-4 rounded border border-[#C6B89C]/15 bg-[#101C16] p-5 text-xs">
          <label className="block space-y-1">
            <span className="font-mono-archive text-[10px] text-[#9BA39D]">FEATURED CRYPTID OF THE DAY</span>
            <select
              value={featuredId}
              onChange={(e) => setFeaturedId(e.target.value)}
              className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-[#E1E4DF]"
            >
              {CRYPTIDS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.caseId})
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-mono-archive text-[10px] text-[#9BA39D]">DAILY AI ARCHIVIST QUERY LIMIT</span>
            <input
              type="number"
              min={1}
              max={500}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(Number(e.target.value))}
              className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-[#E1E4DF]"
            />
          </label>
          <label className="flex items-center justify-between py-2">
            <span>Enable Archivist Access membership flag (billing remains external)</span>
            <input
              type="checkbox"
              checked={accessEnabled}
              onChange={(e) => setAccessEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#63C77B]"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-mono-archive text-[10px] text-[#9BA39D]">DASHBOARD ANNOUNCEMENT BANNER</span>
            <input
              type="text"
              value={broadcast}
              onChange={(e) => setBroadcast(e.target.value)}
              placeholder="Optional research update notice…"
              className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-[#E1E4DF]"
            />
          </label>
          {configMsg && <p className="text-[#63C77B]">{configMsg}</p>}
          <button type="submit" className="px-4 py-2 bg-[#63C77B] text-[#080B0A] rounded font-medium">
            Save Configuration
          </button>
        </form>
      )}

      {tab === 'links' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => void handleCheckSampleLinks()}
            disabled={checkingLinks}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded"
          >
            <Link2 className="h-3.5 w-3.5" />
            {checkingLinks ? 'Checking source URLs…' : 'Check Archive Source Links'}
          </button>
          <div className="divide-y divide-[#C6B89C]/10 border-y border-[#C6B89C]/10">
            {linkResults.map((r) => (
              <div key={r.url} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <span className="truncate font-mono-archive text-[#E1E4DF]">{r.url}</span>
                <span className={`font-mono-archive shrink-0 ${r.ok ? 'text-[#63C77B]' : 'text-[#C86464]'}`}>
                  {r.ok ? `OK (${r.status})` : r.error || `HTTP ${r.status}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'ingestion' && (
        <div className="space-y-4">
          <p className="text-xs text-[#9BA39D]">
            Live preview query against Wikimedia Commons public API. Discovered records enter manual review and are never auto-published.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={ingestQuery}
              onChange={(e) => setIngestQuery(e.target.value)}
              className="flex-1 rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
            />
            <button
              type="button"
              onClick={() => void handleRunIngestion()}
              disabled={ingestLoading}
              className="px-4 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded"
            >
              {ingestLoading ? 'Querying…' : 'Scan Repository'}
            </button>
          </div>
          <div className="space-y-2">
            {ingestItems.map((it) => (
              <div key={it.id} className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-3.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[#E1E4DF] font-medium truncate">{it.title}</div>
                  <div className="text-[#9BA39D] truncate">{it.sourceInstitution} · Pending manual license review</div>
                </div>
                <a
                  href={it.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#63C77B] shrink-0"
                >
                  Inspect <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="divide-y divide-[#C6B89C]/10 border-y border-[#C6B89C]/10">
          {auditLogs.length === 0 ? (
            <p className="py-4 text-xs text-[#9BA39D]">No audit entries logged yet.</p>
          ) : (
            auditLogs.map((l) => (
              <div key={l.id} className="py-3 text-xs space-y-0.5">
                <div className="font-mono-archive text-[#C6B89C]">
                  {l.action} · {l.targetPath}
                </div>
                <div className="text-[#E1E4DF]">{l.summary}</div>
                <div className="text-[#9BA39D]">{l.actorEmail || l.actorUid}</div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
