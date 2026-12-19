import React, { useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Search } from 'lucide-react';
import { ARCHIVE_ITEMS } from '../data/archives';
import { ArchiveDocType, ArchiveItem, AssetCategory, Region } from '../types';
import { useArchive } from '../context/ArchiveContext';

interface ArchivesViewProps {
  onOpenArchive: (item: ArchiveItem) => void;
}

export const ArchivesView: React.FC<ArchivesViewProps> = ({ onOpenArchive }) => {
  const { savedArchiveIds, toggleSaveArchive } = useArchive();
  const [search, setSearch] = useState('');
  const [decade, setDecade] = useState('All');
  const [region, setRegion] = useState<'All' | Region>('All');
  const [docType, setDocType] = useState<'All' | ArchiveDocType>('All');
  const [assetCategory, setAssetCategory] = useState<'All' | AssetCategory>('All');

  const decades = useMemo(
    () => ['All', ...Array.from(new Set(ARCHIVE_ITEMS.map((a) => a.decade))).sort().reverse()],
    [],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ARCHIVE_ITEMS.filter((a) => {
      if (decade !== 'All' && a.decade !== decade) return false;
      if (region !== 'All' && a.region !== region) return false;
      if (docType !== 'All' && a.docType !== docType) return false;
      if (assetCategory !== 'All' && a.assetCategory !== assetCategory) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.referenceCode.toLowerCase().includes(q) ||
        a.relatedCryptidName.toLowerCase().includes(q) ||
        a.sourceInstitution.toLowerCase().includes(q) ||
        a.publisher.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q)
      );
    }).sort((a, b) => b.year - a.year);
  }, [search, decade, region, docType, assetCategory]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#C6B89C]/15 pb-5">
        <div className="space-y-1">
          <p className="font-mono-archive text-[11px] tracking-[0.2em] text-[#C6B89C]">
            HISTORICAL REPOSITORY
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#E1E4DF]">Preserved Investigation Files</h1>
        </div>
        <p className="font-mono-archive text-xs text-[#9BA39D]">{filtered.length} records</p>
      </header>

      <div className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-4 py-3 text-xs text-[#C6B89C] leading-relaxed">
        Authentic historical records and peer-reviewed publications are strictly separated from AI Visual Reconstructions. Copyrighted external materials display metadata, summaries, and links to original holding institutions rather than unauthorized copies.
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C6B89C]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search newspaper, institution, author, or code…"
            className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] py-2 pl-9 pr-3 text-xs text-[#E1E4DF]"
          />
        </div>
        <select
          value={decade}
          onChange={(e) => setDecade(e.target.value)}
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
        >
          {decades.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? 'All Decades' : d}
            </option>
          ))}
        </select>
        <select
          value={docType}
          onChange={(e) => setDocType(e.target.value as 'All' | ArchiveDocType)}
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
        >
          <option value="All">All Formats</option>
          <option value="Newspaper Clipping">Newspaper Clipping</option>
          <option value="Historical Photograph">Historical Photograph</option>
          <option value="Scientific Publication">Scientific Publication</option>
          <option value="Research Journal">Research Journal</option>
          <option value="Government Record">Government Record</option>
          <option value="Research Sketch">Research Sketch / Reconstruction</option>
        </select>
        <select
          value={assetCategory}
          onChange={(e) => setAssetCategory(e.target.value as 'All' | AssetCategory)}
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
        >
          <option value="All">All Classifications</option>
          <option value="Historical Evidence">Historical Evidence</option>
          <option value="Newspaper Record">Newspaper Record</option>
          <option value="Scientific Assessment">Scientific Assessment</option>
          <option value="AI Visual Reconstruction">AI Visual Reconstruction</option>
        </select>
      </div>

      {/* Region Quick Switch */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['All', 'North America', 'Europe', 'Asia', 'Australia & Oceania', 'Oceans & Polar'] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRegion(r)}
            className={`px-3 py-1 text-xs rounded whitespace-nowrap shrink-0 transition-colors ${
              region === r
                ? 'bg-[#C6B89C] text-[#080B0A] font-medium'
                : 'bg-[#101C16] text-[#9BA39D] hover:text-[#E1E4DF] border border-[#C6B89C]/12'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      {/* Records Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((item) => {
          const isAi = item.assetCategory === 'AI Visual Reconstruction';
          const isSaved = savedArchiveIds.includes(item.id);
          return (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded border border-[#C6B89C]/15 bg-[#101C16] overflow-hidden hover:border-[#63C77B]/40 transition-colors"
            >
              {item.imageUrl && (
                <button type="button" onClick={() => onOpenArchive(item)} className="relative block text-left">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-44 w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080B0A]/80 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-3 font-mono-archive text-[10px] tracking-[0.14em] text-[#C6B89C]">
                    {item.assetCategory}
                  </span>
                </button>
              )}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono-archive text-[10px]">
                    <span className="text-[#9BA39D]">{item.referenceCode}</span>
                    <div className="flex items-center gap-2">
                      <span className={isAi ? 'text-[#C6B89C]' : 'text-[#63C77B]'}>
                        {item.publicationDate}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleSaveArchive(item.id)}
                        aria-label={isSaved ? 'Remove archive bookmark' : 'Bookmark archive record'}
                        className="text-[#9BA39D] hover:text-[#63C77B]"
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#63C77B] text-[#63C77B]' : ''}`} />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenArchive(item)}
                    className="text-left block w-full"
                  >
                    <h2 className="font-display text-2xl text-[#E1E4DF] leading-tight hover:text-[#63C77B] transition-colors">
                      {item.title}
                    </h2>
                  </button>
                  <div className="text-xs text-[#C6B89C]">
                    {item.docType} · {item.relatedCryptidName} · {item.sourceInstitution}
                  </div>
                  <p className="text-xs text-[#E1E4DF]/80 leading-relaxed line-clamp-3">{item.summary}</p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#C6B89C]/10 text-xs">
                  <button
                    type="button"
                    onClick={() => onOpenArchive(item)}
                    className="font-medium text-[#63C77B] hover:underline"
                  >
                    Inspect Record
                  </button>
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#9BA39D] hover:text-[#E1E4DF]"
                  >
                    Source
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
