import React, { useMemo, useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { useArchive } from '../context/ArchiveContext';
import { CRYPTIDS } from '../data/cryptids';
import { ARCHIVE_ITEMS } from '../data/archives';
import { ArchiveItem, SecondaryView } from '../types';

interface TimelineViewProps {
  initialCryptidId?: string;
  onBack: () => void;
  onOpenSecondary: (view: SecondaryView) => void;
  onOpenArchive: (item: ArchiveItem) => void;
}

export const TimelineView: React.FC<TimelineViewProps> = ({
  initialCryptidId,
  onBack,
  onOpenSecondary,
  onOpenArchive,
}) => {
  const { allSightings } = useArchive();
  const [selectedCryptid, setSelectedCryptid] = useState(initialCryptidId || 'All');

  const entries = useMemo(() => {
    return [...allSightings]
      .filter((s) => selectedCryptid === 'All' || s.cryptidId === selectedCryptid)
      .sort((a, b) => a.year - b.year || a.date.localeCompare(b.date));
  }, [allSightings, selectedCryptid]);

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#C6B89C]/15 pb-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-mono-archive text-[#C6B89C] hover:text-[#E1E4DF] mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
          <h1 className="font-display text-4xl font-semibold text-[#E1E4DF]">Chronological Timeline</h1>
          <p className="text-xs text-[#9BA39D]">
            Dated historical encounters ordered from earliest documented report to recent surveys.
          </p>
        </div>
        <select
          value={selectedCryptid}
          onChange={(e) => setSelectedCryptid(e.target.value)}
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
        >
          <option value="All">All Investigations</option>
          {CRYPTIDS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <ol className="relative space-y-6 pl-6 border-l border-[#C6B89C]/25">
        {entries.map((s) => {
          const supportingArchive = ARCHIVE_ITEMS.find(
            (a) => a.relatedCryptidId === s.cryptidId && Math.abs(a.year - s.year) <= 5,
          );
          return (
            <li key={s.id} className="relative">
              <span className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#63C77B] ring-4 ring-[#080B0A]" />
              <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono-archive text-xs">
                  <span className="text-[#C6B89C]">{s.date}</span>
                  <span className="text-[#9BA39D]">{s.classification}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: s.cryptidId })}
                  className="font-display text-2xl text-[#E1E4DF] hover:text-[#63C77B] transition-colors text-left"
                >
                  {s.cryptidName}
                </button>
                <p className="text-xs text-[#9BA39D]">{s.locationLabel}</p>
                <p className="text-sm text-[#E1E4DF]/88 leading-relaxed">{s.summary}</p>
                <div className="flex flex-wrap items-center gap-4 pt-2 text-xs">
                  {supportingArchive && (
                    <button
                      type="button"
                      onClick={() => onOpenArchive(supportingArchive)}
                      className="text-[#C6B89C] hover:text-[#63C77B] underline"
                    >
                      Linked Archive: {supportingArchive.referenceCode}
                    </button>
                  )}
                  {s.sourceUrl && (
                    <a
                      href={s.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#63C77B] hover:underline"
                    >
                      Source
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
