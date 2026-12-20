import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Send, Sparkles } from 'lucide-react';
import { CRYPTIDS } from '../data/cryptids';
import { ARCHIVE_ITEMS } from '../data/archives';
import { useArchive } from '../context/ArchiveContext';
import { apiUrl, getAuthHeaders, hasConfiguredApiBackend, safeJson } from '../lib/api';

interface ArchivistViewProps {
  seedQuery?: string;
  onBack: () => void;
}

interface Exchange {
  id: string;
  question: string;
  answer: string;
  error?: boolean;
}

const SUGGESTIONS = [
  'What is the earliest documented Bigfoot report?',
  'Which cryptids have been reported in Pennsylvania?',
  'Which Loch Ness Monster photographs were exposed as hoaxes?',
  'Compare the Yeti and Sasquatch.',
  'What historical evidence exists for the Jersey Devil?',
  'Explain the Okapi and Coelacanth benchmark cases.',
];

export const ArchivistView: React.FC<ArchivistViewProps> = ({ seedQuery, onBack }) => {
  const { user, allSightings, adminConfig } = useArchive();
  const [input, setInput] = useState(seedQuery || '');
  const [loading, setLoading] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState<{ remaining: number; limit: number } | null>(null);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);

  // Build compact sourced database digest strictly from app records
  const buildContextForQuestion = useMemo(() => {
    return (question: string) => {
      const q = question.toLowerCase();
      const matchedCryptids = CRYPTIDS.filter(
        (c) =>
          q.includes(c.name.toLowerCase()) ||
          q.includes(c.country.toLowerCase()) ||
          q.includes(c.region.toLowerCase()) ||
          q.includes(c.subRegion.toLowerCase()) ||
          c.aliases.some((a) => q.includes(a.toLowerCase())) ||
          (q.includes('pennsylvania') && (c.subRegion.toLowerCase().includes('pennsylvania') || c.habitat.toLowerCase().includes('pennsylvania') || c.country.toLowerCase().includes('pennsylvania'))) ||
          (q.includes('hoax') && c.status === 'Confirmed hoax') ||
          (q.includes('benchmark') && c.status === 'Previously unidentified, now scientifically recognized'),
      );

      const selectedCryptids = matchedCryptids.length > 0 ? matchedCryptids.slice(0, 12) : CRYPTIDS.slice(0, 12);
      const cryptidLines = selectedCryptids.map(
        (c) =>
          `[${c.name} · ${c.caseId}] Region: ${c.region} (${c.subRegion}, ${c.country}). Category: ${c.category}. Status: ${c.status}. Earliest ref: ${c.earliestReference}. Summary: ${c.summary} Scientific analysis: ${c.scientificAnalysis} Hoaxes: ${c.knownHoaxes} Sources: ${c.sources.map((s) => `${s.title} (${s.url})`).join('; ')}`,
      );

      const archiveLines = ARCHIVE_ITEMS.slice(0, 12).map(
        (a) =>
          `[${a.referenceCode}] ${a.title} (${a.publicationDate}, ${a.sourceInstitution}) — ${a.authenticityAssessment} URL: ${a.sourceUrl}`,
      );

      const sightingLines = allSightings
        .filter((s) => selectedCryptids.some((c) => c.id === s.cryptidId))
        .slice(0, 10)
        .map((s) => `Sighting ${s.date} (${s.cryptidName}, ${s.locationLabel}): ${s.summary}`);

      return [...cryptidLines, '', 'ARCHIVES:', ...archiveLines, '', 'SIGHTINGS:', ...sightingLines].join('\n');
    };
  }, [allSightings]);

  const askQuestion = async (questionText: string) => {
    const clean = questionText.trim();
    if (!clean || loading) return;
    setLoading(true);
    setInput('');
    const id = String(Date.now());
    if (!hasConfiguredApiBackend()) {
      setExchanges((prev) => [
        ...prev,
        {
          id,
          question: clean,
          answer:
            'The Archivist AI service is currently paused on this static hosting deployment because no free serverless backend URL has been connected yet. All 74 cryptid dossiers, historical archives, sightings maps, and search filters remain fully available.',
          error: true,
        },
      ]);
      setLoading(false);
      return;
    }

    try {
      const headers = await getAuthHeaders();
      const resp = await fetch(apiUrl('/api/archivist'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          question: clean,
          context: buildContextForQuestion(clean),
          userId: user?.uid || 'guest-session',
        }),
      });
      const data = await safeJson<{ answer?: string; error?: string; remaining?: number; limit?: number }>(resp);
      if (!resp.ok || !data?.answer) {
        setExchanges((prev) => [
          ...prev,
          {
            id,
            question: clean,
            answer:
              data?.error ||
              (resp.status === 404
                ? 'The Archivist backend is not yet connected on this deployment. Connect the free Cloudflare Worker to enable live AI research answers.'
                : 'Unable to retrieve a response right now. Please try again later.'),
            error: true,
          },
        ]);
      } else {
        setExchanges((prev) => [...prev, { id, question: clean, answer: data.answer! }]);
        if (typeof data.remaining === 'number' && typeof data.limit === 'number') {
          setQuotaInfo({ remaining: data.remaining, limit: data.limit });
        }
      }
    } catch (err) {
      setExchanges((prev) => [
        ...prev,
        {
          id,
          question: clean,
          answer: err instanceof Error ? err.message : 'Network error reaching The Archivist.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (seedQuery) {
      setInput(seedQuery);
    }
  }, [seedQuery]);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-[#C6B89C]/15 pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-mono-archive text-[#C6B89C] hover:text-[#E1E4DF] mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
          <h1 className="font-display text-4xl font-semibold text-[#E1E4DF] flex items-center gap-2.5">
            <Sparkles className="h-6 w-6 text-[#63C77B]" />
            The Archivist
          </h1>
          <p className="text-xs text-[#9BA39D]">
            Sourced cryptozoology research assistant prioritizing documented history, eyewitness records, and scientific analysis.
          </p>
        </div>
        <div className="font-mono-archive text-[11px] text-[#C6B89C] shrink-0">
          {quotaInfo
            ? `${quotaInfo.remaining}/${quotaInfo.limit} left today`
            : `Limit: ${adminConfig.dailyAiLimit}/day`}
        </div>
      </div>

      {/* Static-deployment availability notice when no serverless backend is linked */}
      {!hasConfiguredApiBackend() && (
        <div className="rounded border border-[#C6B89C]/25 bg-[#101C16] p-4 text-xs leading-relaxed text-[#C6B89C]">
          <strong className="font-mono-archive text-[10px] tracking-[0.14em] uppercase block mb-1">
            AI Assistant Availability Notice
          </strong>
          This public GitHub Pages deployment is running in zero-cost static mode without a connected serverless AI endpoint yet. Live AI responses stay paused so no API keys are exposed and no charges can occur. All dossiers, archives, maps, and search tools work normally.
        </div>
      )}

      {/* Prompt Suggestions */}
      {exchanges.length === 0 && (
        <div className="space-y-3">
          <p className="font-mono-archive text-[10px] tracking-[0.16em] text-[#9BA39D]">
            SUGGESTED RESEARCH QUERIES
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void askQuestion(s)}
                className="text-left rounded border border-[#C6B89C]/15 bg-[#101C16] px-4 py-3 text-xs text-[#E1E4DF] hover:border-[#63C77B]/45 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Conversation History */}
      <div className="space-y-5">
        {exchanges.map((ex) => (
          <div key={ex.id} className="space-y-3">
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded border border-[#63C77B]/25 bg-[#101C16] px-4 py-2.5 text-sm text-[#E1E4DF]">
                {ex.question}
              </div>
            </div>
            <div
              className={`rounded border p-5 text-sm leading-relaxed whitespace-pre-wrap ${
                ex.error
                  ? 'border-[#963C3C]/40 bg-[#963C3C]/10 text-[#E1E4DF]'
                  : 'border-[#C6B89C]/18 bg-[#0D1411] text-[#E1E4DF]/92'
              }`}
            >
              <div className="font-mono-archive text-[10px] tracking-[0.16em] text-[#C6B89C] mb-2.5">
                {ex.error ? 'SERVICE NOTICE' : 'THE ARCHIVIST'}
              </div>
              {ex.answer}
            </div>
          </div>
        ))}
        {loading && (
          <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 text-xs font-mono-archive text-[#C6B89C]">
            Cross-referencing dossiers and historical records…
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askQuestion(input);
        }}
        className="flex items-center gap-2 pt-2 border-t border-[#C6B89C]/15"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about documented history, evidence, hoaxes, or comparisons…"
          className="flex-1 rounded border border-[#C6B89C]/25 bg-[#101C16] px-4 py-3 text-sm text-[#E1E4DF] placeholder:text-[#9BA39D]/75 focus:border-[#63C77B] focus:outline-none"
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || input.trim().length < 3}
          className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c] disabled:opacity-40 transition-colors"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </div>
  );
};
