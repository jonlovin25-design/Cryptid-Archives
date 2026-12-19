import React, { useMemo, useState } from 'react';
import { Bookmark, Search, SlidersHorizontal, X } from 'lucide-react';
import { ALL_INVESTIGATION_STATUSES, CRYPTIDS } from '../data/cryptids';
import { CreatureCategory, InvestigationStatus, Region, SecondaryView } from '../types';
import { useArchive } from '../context/ArchiveContext';
import { CryptidPlate } from '../components/CryptidPlate';
import { StatusText } from '../components/StatusText';

interface CryptidsViewProps {
  onOpenSecondary: (view: SecondaryView) => void;
}

const REGIONS: ('All' | Region)[] = [
  'All',
  'North America',
  'Central & South America',
  'Europe',
  'Asia',
  'Africa',
  'Australia & Oceania',
  'Oceans & Polar',
];

const CATEGORIES: ('All' | CreatureCategory)[] = [
  'All',
  'Humanoid creatures',
  'Aquatic cryptids',
  'Flying creatures',
  'Canine cryptids',
  'Reptilian cryptids',
  'Primate-like creatures',
  'Unknown mammals',
  'Prehistoric survival claims',
  'Underground creatures',
  'Forest creatures',
  'Lake monsters',
  'Sea serpents',
  'Culturally significant legends',
  'Disputed and debunked',
];

export const CryptidsView: React.FC<CryptidsViewProps> = ({ onOpenSecondary }) => {
  const { savedCryptidIds, toggleSaveCryptid } = useArchive();
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState<'All' | Region>('All');
  const [category, setCategory] = useState<'All' | CreatureCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | InvestigationStatus>('All');
  const [sortBy, setSortBy] = useState<'name' | 'region' | 'updated'>('name');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CRYPTIDS.filter((c) => {
      if (region !== 'All' && c.region !== region) return false;
      if (
        category !== 'All' &&
        c.category !== category &&
        !(c.secondaryCategories?.includes(category))
      ) {
        return false;
      }
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.aliases.some((a) => a.toLowerCase().includes(q)) ||
        c.country.toLowerCase().includes(q) ||
        c.habitat.toLowerCase().includes(q) ||
        c.caseId.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      if (sortBy === 'region') return a.region.localeCompare(b.region) || a.name.localeCompare(b.name);
      if (sortBy === 'updated') return b.lastUpdated.localeCompare(a.lastUpdated);
      return a.name.localeCompare(b.name);
    });
  }, [search, region, category, statusFilter, sortBy]);

  const activeFiltersCount =
    (region !== 'All' ? 1 : 0) + (category !== 'All' ? 1 : 0) + (statusFilter !== 'All' ? 1 : 0);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#C6B89C]/15 pb-5">
        <div className="space-y-1">
          <p className="font-mono-archive text-[11px] tracking-[0.2em] text-[#C6B89C]">
            GLOBAL ENCYCLOPEDIA
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#E1E4DF]">Cryptid Case Index</h1>
        </div>
        <p className="font-mono-archive text-xs text-[#9BA39D]">
          Showing {filtered.length} of {CRYPTIDS.length} dossiers
        </p>
      </header>

      {/* Search + Quick Region Selector + Filter Toggle */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C6B89C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by creature, alias, country, habitat, or ID…"
              className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] py-2.5 pl-10 pr-4 text-sm text-[#E1E4DF] placeholder:text-[#9BA39D]/75 focus:border-[#63C77B] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
              filtersOpen || activeFiltersCount > 0
                ? 'border-[#63C77B] bg-[#101C16] text-[#63C77B]'
                : 'border-[#C6B89C]/20 bg-[#101C16] text-[#E1E4DF] hover:bg-[#1B211F]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}</span>
          </button>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'region' | 'updated')}
            aria-label="Sort cryptids"
            className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-xs text-[#E1E4DF] focus:border-[#63C77B] focus:outline-none"
          >
            <option value="name">Sort: Name (A–Z)</option>
            <option value="region">Sort: Region</option>
            <option value="updated">Sort: Recently Updated</option>
          </select>
        </div>

        {/* Region Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`px-3 py-1.5 text-xs rounded whitespace-nowrap shrink-0 transition-colors ${
                region === r
                  ? 'bg-[#63C77B] text-[#080B0A] font-medium'
                  : 'bg-[#101C16] text-[#9BA39D] hover:text-[#E1E4DF] border border-[#C6B89C]/12'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Expanded Category & Status Filters */}
        {filtersOpen && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded border border-[#C6B89C]/15 bg-[#0E1612] p-4">
            <label className="space-y-1.5 text-xs">
              <span className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">
                CLASSIFICATION CATEGORY
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'All' | CreatureCategory)}
                className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-xs text-[#E1E4DF]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-xs">
              <span className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">
                INVESTIGATION STATUS
              </span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | InvestigationStatus)}
                className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-xs text-[#E1E4DF]"
              >
                <option value="All">All Statuses</option>
                {ALL_INVESTIGATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            {activeFiltersCount > 0 && (
              <div className="md:col-span-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setRegion('All');
                    setCategory('All');
                    setStatusFilter('All');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#C6B89C] hover:text-[#E1E4DF]"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-10 text-center space-y-2">
          <p className="font-display text-2xl text-[#E1E4DF]">No Matching Case Files</p>
          <p className="text-xs text-[#9BA39D]">Adjust search terms or reset filters to browse the full catalog.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => {
            const isSaved = savedCryptidIds.includes(c.id);
            return (
              <article
                key={c.id}
                className="group flex flex-col overflow-hidden rounded border border-[#C6B89C]/15 bg-[#101C16] hover:border-[#63C77B]/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: c.id })}
                  className="text-left"
                >
                  <CryptidPlate cryptid={c} aspect="card" />
                </button>
                <div className="flex flex-1 flex-col p-4 gap-2">
                  <div className="flex items-center justify-between gap-2 font-mono-archive text-[10px] text-[#9BA39D]">
                    <span>{c.caseId}</span>
                    <button
                      type="button"
                      onClick={() => void toggleSaveCryptid(c.id)}
                      aria-label={isSaved ? `Remove ${c.name} bookmark` : `Bookmark ${c.name}`}
                      className="p-1 text-[#9BA39D] hover:text-[#63C77B] transition-colors"
                    >
                      <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-[#63C77B] text-[#63C77B]' : ''}`} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: c.id })}
                    className="text-left space-y-1.5 flex-1"
                  >
                    <h2 className="font-display text-2xl text-[#E1E4DF] leading-tight">{c.name}</h2>
                    {c.aliases.length > 0 && (
                      <p className="text-[11px] text-[#9BA39D] truncate">
                        Also known as: {c.aliases.slice(0, 3).join(', ')}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#C6B89C]">
                      <span>{c.region}</span>
                      <span aria-hidden="true">·</span>
                      <span>{c.category}</span>
                    </div>
                    <p className="text-xs text-[#E1E4DF]/80 leading-relaxed line-clamp-2 pt-1">
                      {c.summary}
                    </p>
                  </button>
                  <div className="pt-2 border-t border-[#C6B89C]/10">
                    <StatusText status={c.status} compact />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
