import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Clock,
  Compass,
  FileText,
  Images,
  MapPin,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { CRYPTIDS, getCryptidById, getCryptidOfTheDay } from '../data/cryptids';
import { ARCHIVE_ITEMS } from '../data/archives';
import { useArchive } from '../context/ArchiveContext';
import { AppTab, ArchiveItem, SecondaryView } from '../types';
import { CryptidPlate } from '../components/CryptidPlate';
import { StatusText } from '../components/StatusText';
import { GlobalMap } from '../components/GlobalMap';

interface HomeViewProps {
  onNavigateTab: (tab: AppTab) => void;
  onOpenSecondary: (view: SecondaryView) => void;
  onOpenArchive: (item: ArchiveItem) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigateTab,
  onOpenSecondary,
  onOpenArchive,
}) => {
  const {
    allSightings,
    approvedCommunitySightings,
    savedCryptidIds,
    recentCryptidIds,
    adminConfig,
  } = useArchive();

  const [queryText, setQueryText] = useState('');

  const cryptidOfDay = useMemo(() => {
    const adminFeatured = getCryptidById(adminConfig.featuredCryptidId);
    return adminFeatured ?? getCryptidOfTheDay();
  }, [adminConfig.featuredCryptidId]);

  const featuredCryptids = useMemo(() => CRYPTIDS.filter((c) => c.featured).slice(0, 4), []);
  const popularCryptids = useMemo(() => CRYPTIDS.filter((c) => c.popular).slice(0, 6), []);
  const recentlyUpdated = useMemo(
    () => [...CRYPTIDS].sort((a, b) => b.lastUpdated.localeCompare(a.lastUpdated)).slice(0, 5),
    [],
  );
  const recentArchives = useMemo(() => ARCHIVE_ITEMS.slice(0, 4), []);
  const latestSightings = useMemo(
    () => [...allSightings].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [allSightings],
  );
  const recentVisited = useMemo(
    () => recentCryptidIds.map((id) => getCryptidById(id)).filter((c): c is NonNullable<typeof c> => Boolean(c)).slice(0, 4),
    [recentCryptidIds],
  );
  const savedFiles = useMemo(
    () => savedCryptidIds.map((id) => getCryptidById(id)).filter((c): c is NonNullable<typeof c> => Boolean(c)).slice(0, 4),
    [savedCryptidIds],
  );

  // "On this date" — strictly derived from actual historical records
  const onThisDate = useMemo(() => {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const exact = allSightings.filter((s) => s.monthDay === `${mm}-${dd}`);
    if (exact.length > 0) return { exact: true, items: exact };
    const sameMonth = allSightings.filter((s) => s.monthDay?.startsWith(`${mm}-`));
    return { exact: false, items: sameMonth.length > 0 ? sameMonth.slice(0, 3) : allSightings.slice(0, 3) };
  }, [allSightings]);

  // Universal live search across cryptids, sightings, locations, and archive documents
  const searchResults = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return null;
    const cryptids = CRYPTIDS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.aliases.some((a) => a.toLowerCase().includes(q)) ||
        c.region.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.caseId.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q),
    ).slice(0, 5);
    const archives = ARCHIVE_ITEMS.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.referenceCode.toLowerCase().includes(q) ||
        a.relatedCryptidName.toLowerCase().includes(q) ||
        a.publisher.toLowerCase().includes(q),
    ).slice(0, 4);
    const sightings = allSightings
      .filter(
        (s) =>
          s.cryptidName.toLowerCase().includes(q) ||
          s.locationLabel.toLowerCase().includes(q) ||
          s.country.toLowerCase().includes(q) ||
          s.regionState.toLowerCase().includes(q),
      )
      .slice(0, 4);
    return { cryptids, archives, sightings };
  }, [queryText, allSightings]);

  const totalMatches = searchResults
    ? searchResults.cryptids.length + searchResults.archives.length + searchResults.sightings.length
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
      {/* Broadcast notice if admin configured */}
      {adminConfig.broadcastMessage && (
        <div className="border border-[#C6B89C]/25 bg-[#101C16] px-4 py-2.5 text-xs text-[#C6B89C] flex items-center justify-between gap-4 rounded">
          <span>{adminConfig.broadcastMessage}</span>
        </div>
      )}

      {/* Hero: Tagline + Universal Search Bar */}
      <section className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-[#C6B89C]/15 pb-6">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono-archive text-[11px] tracking-[0.22em] text-[#C6B89C]">
              INTERNATIONAL RESEARCH &amp; HISTORICAL ARCHIVE
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#E1E4DF] leading-[1.05]">
              Every legend leaves a trail.
            </h1>
          </div>

          {/* Live database record counters — zero fabricated figures */}
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 font-mono-archive text-xs shrink-0">
            <div>
              <dt className="text-[10px] tracking-[0.14em] text-[#9BA39D]">DOSSIERS</dt>
              <dd className="text-lg text-[#E1E4DF]">{CRYPTIDS.length}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.14em] text-[#9BA39D]">SIGHTINGS</dt>
              <dd className="text-lg text-[#E1E4DF]">{allSightings.length}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.14em] text-[#9BA39D]">DOCUMENTS</dt>
              <dd className="text-lg text-[#E1E4DF]">{ARCHIVE_ITEMS.length}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-[0.14em] text-[#9BA39D]">COMMUNITY</dt>
              <dd className="text-lg text-[#63C77B]">{approvedCommunitySightings.length}</dd>
            </div>
          </dl>
        </div>

        {/* Universal Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#C6B89C]" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search creatures, sightings, locations or case files…"
            aria-label="Universal archive search"
            className="w-full rounded-md border border-[#C6B89C]/20 bg-[#101C16] py-3.5 pl-11 pr-4 text-sm text-[#E1E4DF] placeholder:text-[#9BA39D]/80 focus:border-[#63C77B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#63C77B]/30 transition-colors"
          />

          {searchResults && (
            <div className="absolute left-0 right-0 top-full z-30 mt-2 rounded-md border border-[#C6B89C]/25 bg-[#0C1210] shadow-2xl overflow-hidden max-h-[60vh] overflow-y-auto">
              {totalMatches === 0 ? (
                <div className="p-5 text-sm text-[#9BA39D]">
                  No archive records matched &ldquo;{queryText}&rdquo;.
                </div>
              ) : (
                <div className="divide-y divide-[#C6B89C]/10">
                  {searchResults.cryptids.length > 0 && (
                    <div className="p-3">
                      <p className="px-2 pb-1 font-mono-archive text-[10px] tracking-[0.16em] text-[#9BA39D]">
                        CASE FILES
                      </p>
                      {searchResults.cryptids.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setQueryText('');
                            onOpenSecondary({ type: 'dossier', cryptidId: c.id });
                          }}
                          className="w-full flex items-center justify-between px-2 py-2 text-left rounded hover:bg-[#1B211F] transition-colors"
                        >
                          <div>
                            <div className="text-sm text-[#E1E4DF] font-medium">{c.name}</div>
                            <div className="text-xs text-[#9BA39D]">
                              {c.caseId} · {c.region} · {c.category}
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 text-[#C6B89C]" />
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.archives.length > 0 && (
                    <div className="p-3">
                      <p className="px-2 pb-1 font-mono-archive text-[10px] tracking-[0.16em] text-[#9BA39D]">
                        HISTORICAL DOCUMENTS
                      </p>
                      {searchResults.archives.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setQueryText('');
                            onOpenArchive(a);
                          }}
                          className="w-full flex items-center justify-between px-2 py-2 text-left rounded hover:bg-[#1B211F] transition-colors"
                        >
                          <div className="min-w-0 pr-3">
                            <div className="truncate text-sm text-[#E1E4DF]">{a.title}</div>
                            <div className="text-xs text-[#9BA39D]">
                              {a.referenceCode} · {a.publicationDate}
                            </div>
                          </div>
                          <FileText className="h-4 w-4 shrink-0 text-[#C6B89C]" />
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.sightings.length > 0 && (
                    <div className="p-3">
                      <p className="px-2 pb-1 font-mono-archive text-[10px] tracking-[0.16em] text-[#9BA39D]">
                        SIGHTING REPORTS
                      </p>
                      {searchResults.sightings.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setQueryText('');
                            onOpenSecondary({ type: 'dossier', cryptidId: s.cryptidId, initialTab: 'SIGHTINGS' });
                          }}
                          className="w-full flex items-center justify-between px-2 py-2 text-left rounded hover:bg-[#1B211F] transition-colors"
                        >
                          <div className="min-w-0 pr-3">
                            <div className="text-sm text-[#E1E4DF]">{s.cryptidName}</div>
                            <div className="truncate text-xs text-[#9BA39D]">
                              {s.date} · {s.locationLabel}
                            </div>
                          </div>
                          <MapPin className="h-4 w-4 shrink-0 text-[#63C77B]" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Utility Action Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onOpenSecondary({ type: 'archivist' })}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c] transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Ask The Archivist
          </button>
          <button
            type="button"
            onClick={() => onOpenSecondary({ type: 'report' })}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#C6B89C]/25 bg-[#101C16] text-[#E1E4DF] rounded hover:bg-[#1B211F] transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5 text-[#C6B89C]" />
            Report Sighting
          </button>
          <button
            type="button"
            onClick={() => onOpenSecondary({ type: 'nearby' })}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#C6B89C]/20 text-[#E1E4DF] rounded hover:bg-[#1B211F] transition-colors whitespace-nowrap shrink-0"
          >
            <Compass className="h-3.5 w-3.5 text-[#63C77B]" />
            Cryptids Near You
          </button>
          <button
            type="button"
            onClick={() => onOpenSecondary({ type: 'timeline' })}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#C6B89C]/20 text-[#E1E4DF] rounded hover:bg-[#1B211F] transition-colors whitespace-nowrap shrink-0"
          >
            <Clock className="h-3.5 w-3.5 text-[#C6B89C]" />
            Timeline
          </button>
          <button
            type="button"
            onClick={() => onOpenSecondary({ type: 'gallery' })}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#C6B89C]/20 text-[#E1E4DF] rounded hover:bg-[#1B211F] transition-colors whitespace-nowrap shrink-0"
          >
            <Images className="h-3.5 w-3.5 text-[#C6B89C]" />
            Evidence Gallery
          </button>
        </div>
      </section>

      {/* Cryptid of the Day — Dominant Editorial Lead */}
      <section className="grid grid-cols-1 lg:grid-cols-12 items-stretch overflow-hidden rounded-md border border-[#C6B89C]/20 bg-[#101C16]">
        <button
          type="button"
          onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: cryptidOfDay.id })}
          className="group lg:col-span-7 text-left"
        >
          <CryptidPlate cryptid={cryptidOfDay} aspect="hero" />
        </button>
        <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 font-mono-archive text-[11px] tracking-[0.16em] text-[#C6B89C]">
              <span>CRYPTID OF THE DAY</span>
              <span>{cryptidOfDay.caseId}</span>
            </div>
            <h2 className="font-display text-4xl font-semibold text-[#E1E4DF] leading-none">
              {cryptidOfDay.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9BA39D]">
              <span>{cryptidOfDay.region}</span>
              <span aria-hidden="true">·</span>
              <span>{cryptidOfDay.category}</span>
              <span aria-hidden="true">·</span>
              <span>{cryptidOfDay.era}</span>
            </div>
            <StatusText status={cryptidOfDay.status} />
            <p className="text-sm text-[#E1E4DF]/85 leading-relaxed line-clamp-4">
              {cryptidOfDay.summary}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: cryptidOfDay.id })}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c] transition-colors"
            >
              Open Case Dossier
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenSecondary({
                  type: 'archivist',
                  seedQuery: `What historical evidence exists for ${cryptidOfDay.name}?`,
                })
              }
              className="px-3.5 py-2.5 text-xs text-[#C6B89C] hover:text-[#E1E4DF] transition-colors"
            >
              Ask The Archivist
            </button>
          </div>
        </div>
      </section>

      {/* Featured Investigations + Global Sightings Map Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-end justify-between border-b border-[#C6B89C]/15 pb-3">
            <h2 className="font-display text-2xl sm:text-3xl text-[#E1E4DF]">Featured Investigations</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('cryptids')}
              className="text-xs font-mono-archive text-[#C6B89C] hover:text-[#63C77B] transition-colors whitespace-nowrap"
            >
              View All ({CRYPTIDS.length})
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {featuredCryptids.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: c.id })}
                className="group text-left overflow-hidden rounded border border-[#C6B89C]/15 bg-[#101C16] hover:border-[#63C77B]/40 transition-colors"
              >
                <CryptidPlate cryptid={c} aspect="card" />
                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-archive text-[#9BA39D]">
                    <span>{c.caseId}</span>
                    <span>{c.region}</span>
                  </div>
                  <h3 className="font-display text-2xl text-[#E1E4DF]">{c.name}</h3>
                  <StatusText status={c.status} compact />
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col space-y-4">
          <div className="flex items-end justify-between border-b border-[#C6B89C]/15 pb-3">
            <h2 className="font-display text-2xl sm:text-3xl text-[#E1E4DF]">Global Sightings Map</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('sightings')}
              className="text-xs font-mono-archive text-[#C6B89C] hover:text-[#63C77B] transition-colors whitespace-nowrap"
            >
              Open Full Map
            </button>
          </div>
          <GlobalMap
            sightings={allSightings}
            layerMode="dark"
            showHeatmap
            heightClass="h-[340px] lg:flex-1 lg:min-h-[380px]"
            onSelectSighting={(s) =>
              onOpenSecondary({ type: 'dossier', cryptidId: s.cryptidId, initialTab: 'SIGHTINGS' })
            }
          />
          <p className="text-[11px] text-[#9BA39D] leading-relaxed">
            Locations shown are approximate public regions derived from documented archive records. Density shading reflects stored records only.
          </p>
        </div>
      </section>

      {/* Historical Encounters On This Date + Recently Added Documents */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="border-b border-[#C6B89C]/15 pb-3 flex items-end justify-between">
            <h2 className="font-display text-2xl text-[#E1E4DF]">
              {onThisDate.exact ? 'Historical Encounters On This Date' : 'Historical Archive Highlights'}
            </h2>
            <span className="font-mono-archive text-[10px] text-[#9BA39D]">
              {onThisDate.exact ? 'EXACT DATE MATCH' : 'CLOSEST MONTH RECORD'}
            </span>
          </div>
          <div className="divide-y divide-[#C6B89C]/10 border-t border-b border-[#C6B89C]/10">
            {onThisDate.items.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: s.cryptidId, initialTab: 'SIGHTINGS' })}
                className="w-full py-3.5 text-left hover:bg-[#101C16]/70 px-2 transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono-archive text-[#C6B89C]">
                  <span>{s.date}</span>
                  <span>{s.country}</span>
                </div>
                <div className="text-sm font-medium text-[#E1E4DF]">{s.cryptidName}</div>
                <p className="text-xs text-[#9BA39D] line-clamp-2">{s.summary}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="border-b border-[#C6B89C]/15 pb-3 flex items-end justify-between">
            <h2 className="font-display text-2xl text-[#E1E4DF]">Digitized Archive Records</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('archives')}
              className="text-xs font-mono-archive text-[#C6B89C] hover:text-[#63C77B] transition-colors"
            >
              Browse Archives
            </button>
          </div>
          <div className="divide-y divide-[#C6B89C]/10 border-t border-b border-[#C6B89C]/10">
            {recentArchives.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onOpenArchive(a)}
                className="w-full py-3.5 text-left hover:bg-[#101C16]/70 px-2 transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono-archive text-[#9BA39D]">
                  <span>{a.referenceCode}</span>
                  <span>{a.publicationDate}</span>
                </div>
                <div className="text-sm font-medium text-[#E1E4DF]">{a.title}</div>
                <div className="text-xs text-[#C6B89C]">
                  {a.docType} · {a.sourceInstitution}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Latest Reported Sightings + Recently Updated Cases */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="border-b border-[#C6B89C]/15 pb-3">
            <h2 className="font-display text-2xl text-[#E1E4DF]">Latest Documented Entries</h2>
          </div>
          <div className="divide-y divide-[#C6B89C]/10">
            {latestSightings.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: s.cryptidId, initialTab: 'SIGHTINGS' })}
                className="w-full py-3 text-left flex items-start justify-between gap-3 hover:bg-[#101C16]/60 px-2 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-sm text-[#E1E4DF] font-medium">
                    {s.cryptidName} <span className="text-[#9BA39D] font-normal">· {s.locationLabel}</span>
                  </div>
                  <div className="text-xs text-[#9BA39D]">
                    {s.reportOrigin === 'community' ? 'Community Submission (Unverified)' : s.evidenceType}
                  </div>
                </div>
                <span className="font-mono-archive text-xs text-[#C6B89C] shrink-0">{s.date}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="border-b border-[#C6B89C]/15 pb-3">
            <h2 className="font-display text-2xl text-[#E1E4DF]">Recently Updated Case Files</h2>
          </div>
          <div className="divide-y divide-[#C6B89C]/10">
            {recentlyUpdated.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: c.id })}
                className="w-full py-3 text-left flex items-center justify-between gap-3 hover:bg-[#101C16]/60 px-2 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm text-[#E1E4DF] font-medium">{c.name}</div>
                  <div className="text-xs text-[#9BA39D]">
                    {c.caseId} · {c.status}
                  </div>
                </div>
                <span className="font-mono-archive text-xs text-[#9BA39D] shrink-0">{c.lastUpdated}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Cryptids & Personal Research Trail */}
      <section className="space-y-6 border-t border-[#C6B89C]/15 pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            <h2 className="font-display text-2xl text-[#E1E4DF]">Popular Case Files</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {popularCryptids.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: c.id })}
                  className="text-left rounded border border-[#C6B89C]/15 bg-[#101C16] p-3 hover:border-[#63C77B]/40 transition-colors"
                >
                  <div className="font-mono-archive text-[10px] text-[#9BA39D]">{c.caseId}</div>
                  <div className="mt-1 font-display text-xl text-[#E1E4DF] leading-tight">{c.name}</div>
                  <div className="mt-1 text-[11px] text-[#C6B89C] truncate">{c.region}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h2 className="font-display text-2xl text-[#E1E4DF]">Continue Research</h2>
            {recentVisited.length === 0 ? (
              <p className="text-xs text-[#9BA39D]">Open any case file to resume it here.</p>
            ) : (
              <div className="space-y-2">
                {recentVisited.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: c.id })}
                    className="w-full flex items-center gap-3 p-2 rounded border border-[#C6B89C]/12 bg-[#101C16] hover:border-[#63C77B]/40 text-left transition-colors"
                  >
                    <CryptidPlate cryptid={c} aspect="thumb" showLabel={false} className="h-11 w-11 rounded-sm" />
                    <div className="min-w-0">
                      <div className="text-sm text-[#E1E4DF] truncate">{c.name}</div>
                      <div className="text-[11px] text-[#9BA39D] truncate">{c.region}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h2 className="font-display text-2xl text-[#E1E4DF]">Saved Files</h2>
            {savedFiles.length === 0 ? (
              <div className="rounded border border-dashed border-[#C6B89C]/20 p-4 text-xs text-[#9BA39D] leading-relaxed">
                <Bookmark className="h-4 w-4 text-[#C6B89C] mb-2" />
                Bookmark cryptid dossiers to keep quick access here.
              </div>
            ) : (
              <div className="space-y-2">
                {savedFiles.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: c.id })}
                    className="w-full flex items-center justify-between p-2.5 rounded border border-[#C6B89C]/15 bg-[#101C16] hover:border-[#63C77B]/40 text-left transition-colors"
                  >
                    <span className="text-sm text-[#E1E4DF] truncate">{c.name}</span>
                    <Bookmark className="h-3.5 w-3.5 text-[#63C77B] shrink-0 fill-[#63C77B]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
