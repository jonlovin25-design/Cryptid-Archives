import React, { useMemo, useState } from 'react';
import { Compass, ExternalLink, Flame, Layers, Send, X } from 'lucide-react';
import { useArchive } from '../context/ArchiveContext';
import { ALL_INVESTIGATION_STATUSES, CRYPTIDS } from '../data/cryptids';
import { GlobalMap, MapLayerMode } from '../components/GlobalMap';
import { InvestigationStatus, SecondaryView, SightingRecord } from '../types';
import { StatusText } from '../components/StatusText';

interface SightingsViewProps {
  onOpenSecondary: (view: SecondaryView) => void;
}

export const SightingsView: React.FC<SightingsViewProps> = ({ onOpenSecondary }) => {
  const { allSightings } = useArchive();
  const [layerMode, setLayerMode] = useState<MapLayerMode>('dark');
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [cryptidFilter, setCryptidFilter] = useState('All');
  const [countryFilter, setCountryFilter] = useState('All');
  const [decadeFilter, setDecadeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | InvestigationStatus>('All');
  const [originFilter, setOriginFilter] = useState<'all' | 'historical' | 'community'>('all');
  const [selected, setSelected] = useState<SightingRecord | null>(null);

  const countries = useMemo(
    () => ['All', ...Array.from(new Set(allSightings.map((s) => s.country))).sort()],
    [allSightings],
  );
  const decades = useMemo(
    () => ['All', ...Array.from(new Set(allSightings.map((s) => s.decade))).sort().reverse()],
    [allSightings],
  );

  const filtered = useMemo(() => {
    return allSightings.filter((s) => {
      if (cryptidFilter !== 'All' && s.cryptidId !== cryptidFilter) return false;
      if (countryFilter !== 'All' && s.country !== countryFilter) return false;
      if (decadeFilter !== 'All' && s.decade !== decadeFilter) return false;
      if (statusFilter !== 'All' && s.classification !== statusFilter) return false;
      if (originFilter !== 'all' && s.reportOrigin !== originFilter) return false;
      return true;
    });
  }, [allSightings, cryptidFilter, countryFilter, decadeFilter, statusFilter, originFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#C6B89C]/15 pb-5">
        <div className="space-y-1">
          <p className="font-mono-archive text-[11px] tracking-[0.2em] text-[#C6B89C]">
            GEOGRAPHICAL DATABASE
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#E1E4DF]">Global Sightings Map</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSecondary({ type: 'nearby' })}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#C6B89C]/25 bg-[#101C16] text-[#E1E4DF] rounded hover:bg-[#1B211F] transition-colors"
          >
            <Compass className="h-3.5 w-3.5 text-[#63C77B]" />
            Near You
          </button>
          <button
            type="button"
            onClick={() => onOpenSecondary({ type: 'report' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c] transition-colors"
          >
            <Send className="h-3.5 w-3.5" />
            Report Sighting
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <select
          value={cryptidFilter}
          onChange={(e) => setCryptidFilter(e.target.value)}
          aria-label="Filter by cryptid"
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
        >
          <option value="All">All Cryptids</option>
          {CRYPTIDS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          aria-label="Filter by country"
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
        >
          {countries.map((c) => (
            <option key={c} value={c}>
              {c === 'All' ? 'All Countries' : c}
            </option>
          ))}
        </select>
        <select
          value={decadeFilter}
          onChange={(e) => setDecadeFilter(e.target.value)}
          aria-label="Filter by decade"
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
        >
          {decades.map((d) => (
            <option key={d} value={d}>
              {d === 'All' ? 'All Decades' : d}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | InvestigationStatus)}
          aria-label="Filter by status"
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF]"
        >
          <option value="All">All Classifications</option>
          {ALL_INVESTIGATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <select
          value={originFilter}
          onChange={(e) => setOriginFilter(e.target.value as 'all' | 'historical' | 'community')}
          aria-label="Filter by origin"
          className="rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2 text-xs text-[#E1E4DF] col-span-2 sm:col-span-1"
        >
          <option value="all">Historical &amp; Community</option>
          <option value="historical">Historical Archive Only</option>
          <option value="community">Community Reports Only</option>
        </select>
      </div>

      {/* Map Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1 rounded border border-[#C6B89C]/15 bg-[#101C16] p-1">
          <Layers className="h-3.5 w-3.5 text-[#C6B89C] mx-1.5" />
          {(['dark', 'topo', 'satellite'] as MapLayerMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setLayerMode(mode)}
              className={`px-3 py-1 rounded capitalize transition-colors ${
                layerMode === mode ? 'bg-[#63C77B] text-[#080B0A] font-medium' : 'text-[#9BA39D] hover:text-[#E1E4DF]'
              }`}
            >
              {mode === 'topo' ? 'Topographic' : mode}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border transition-colors ${
              showHeatmap
                ? 'border-[#63C77B] bg-[#63C77B]/15 text-[#63C77B]'
                : 'border-[#C6B89C]/20 text-[#9BA39D] hover:text-[#E1E4DF]'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Density Heatmap
          </button>
          <span className="font-mono-archive text-[#9BA39D]">{filtered.length} records mapped</span>
        </div>
      </div>

      {/* Map + Selected Investigation Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className={selected ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <GlobalMap
            sightings={filtered}
            layerMode={layerMode}
            showHeatmap={showHeatmap}
            heightClass="h-[460px] lg:h-[520px]"
            selectedId={selected?.id ?? null}
            onSelectSighting={(s) => setSelected(s)}
          />
          <p className="mt-2 text-[11px] text-[#9BA39D]">
            All sighting coordinates represent approximate regional areas and intentionally omit private addresses or sensitive wildlife locations.
          </p>
        </div>

        {selected && (
          <aside className="lg:col-span-4 rounded border border-[#C6B89C]/25 bg-[#101C16] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono-archive text-[10px] tracking-[0.16em] text-[#C6B89C]">
                  {selected.date} · {selected.reportOrigin === 'community' ? 'COMMUNITY (UNVERIFIED)' : 'HISTORICAL RECORD'}
                </p>
                <h2 className="font-display text-3xl text-[#E1E4DF] mt-1">{selected.cryptidName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close sighting card"
                className="p-1 text-[#9BA39D] hover:text-[#E1E4DF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <StatusText status={selected.classification} />
            <p className="text-xs text-[#C6B89C]">{selected.locationLabel}</p>
            <p className="text-sm text-[#E1E4DF]/90 leading-relaxed">{selected.summary}</p>
            <div className="text-xs text-[#9BA39D] space-y-1 border-t border-[#C6B89C]/10 pt-3">
              <div>Evidence type: {selected.evidenceType}</div>
              <div>Attribution: {selected.witnessAttribution}</div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: selected.cryptidId })}
                className="px-3.5 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c]"
              >
                Open Case File
              </button>
              {selected.sourceUrl && (
                <a
                  href={selected.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs border border-[#C6B89C]/25 text-[#E1E4DF] rounded hover:bg-[#1B211F]"
                >
                  Source
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Records List */}
      <section className="space-y-3 pt-4 border-t border-[#C6B89C]/15">
        <h2 className="font-display text-2xl text-[#E1E4DF]">Filtered Encounter Log</h2>
        <div className="divide-y divide-[#C6B89C]/10">
          {filtered.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelected(s)}
              className={`w-full py-3.5 px-2 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors ${
                selected?.id === s.id ? 'bg-[#101C16]' : 'hover:bg-[#101C16]/60'
              }`}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-sm text-[#E1E4DF] font-medium">
                  {s.cryptidName} <span className="text-[#9BA39D] font-normal">· {s.locationLabel}</span>
                </div>
                <div className="text-xs text-[#9BA39D]">
                  {s.classification} · {s.evidenceType}
                </div>
              </div>
              <span className="font-mono-archive text-xs text-[#C6B89C] shrink-0">{s.date}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
