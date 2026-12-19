import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Clock,
  ExternalLink,
  Flag,
  FolderPlus,
  Send,
  Sparkles,
} from 'lucide-react';
import { getCryptidById } from '../data/cryptids';
import { ARCHIVE_ITEMS } from '../data/archives';
import { useArchive } from '../context/ArchiveContext';
import { ArchiveItem, DossierTab, SecondaryView } from '../types';
import { CryptidPlate } from '../components/CryptidPlate';
import { StatusText } from '../components/StatusText';
import { SpeakButton } from '../components/SpeakButton';

interface DossierViewProps {
  cryptidId: string;
  initialTab?: DossierTab;
  onBack: () => void;
  onOpenSecondary: (view: SecondaryView) => void;
  onOpenArchive: (item: ArchiveItem) => void;
}

const TABS: DossierTab[] = ['OVERVIEW', 'SIGHTINGS', 'EVIDENCE', 'HISTORY', 'THEORIES', 'SOURCES'];

export const DossierView: React.FC<DossierViewProps> = ({
  cryptidId,
  initialTab = 'OVERVIEW',
  onBack,
  onOpenSecondary,
  onOpenArchive,
}) => {
  const {
    user,
    allSightings,
    savedCryptidIds,
    followedCryptidIds,
    collections,
    notes,
    toggleSaveCryptid,
    toggleFollowCryptid,
    recordCryptidVisit,
    toggleItemInCollection,
    saveNote,
    submitCorrection,
    signInWithGoogle,
  } = useArchive();

  const [activeTab, setActiveTab] = useState<DossierTab>(initialTab);
  const [noteDraft, setNoteDraft] = useState('');
  const [noteStatus, setNoteStatus] = useState('');
  const [showCollectionMenu, setShowCollectionMenu] = useState(false);
  const [showFlagModal, setShowFlagModal] = useState(false);
  const [flagType, setFlagType] = useState<'factual_correction' | 'broken_link' | 'licensing' | 'removal' | 'other'>('factual_correction');
  const [flagDetails, setFlagDetails] = useState('');
  const [flagMsg, setFlagMsg] = useState('');

  const cryptid = getCryptidById(cryptidId);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [cryptidId, initialTab]);

  const validCryptidId = cryptid?.id;

  useEffect(() => {
    if (validCryptidId) recordCryptidVisit(validCryptidId);
  }, [validCryptidId, recordCryptidVisit]);

  const existingNote = useMemo(
    () => notes.find((n) => n.targetType === 'cryptid' && n.targetId === cryptidId),
    [notes, cryptidId],
  );

  useEffect(() => {
    setNoteDraft(existingNote?.content || '');
  }, [existingNote]);

  const linkedSightings = useMemo(
    () =>
      allSightings
        .filter((s) => s.cryptidId === cryptidId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [allSightings, cryptidId],
  );

  const linkedArchives = useMemo(
    () => ARCHIVE_ITEMS.filter((a) => a.relatedCryptidId === cryptidId),
    [cryptidId],
  );

  const historicalEvidence = linkedArchives.filter((a) => a.assetCategory !== 'AI Visual Reconstruction');
  const aiReconstructions = linkedArchives.filter((a) => a.assetCategory === 'AI Visual Reconstruction');

  if (!cryptid) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 space-y-4">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-xs text-[#C6B89C]">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <p className="font-display text-3xl text-[#E1E4DF]">Case File Not Found</p>
      </div>
    );
  }

  const isSaved = savedCryptidIds.includes(cryptid.id);
  const isFollowed = followedCryptidIds.includes(cryptid.id);

  const handleSaveNote = async () => {
    if (!user) {
      setNoteStatus('Sign in with Google on the Profile tab to sync personal notes.');
      return;
    }
    if (!noteDraft.trim()) return;
    await saveNote('cryptid', cryptid.id, noteDraft);
    setNoteStatus('Note saved to your research archive.');
    window.setTimeout(() => setNoteStatus(''), 2500);
  };

  const handleSubmitFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setFlagMsg('Please sign in first to submit a correction report.');
      return;
    }
    if (flagDetails.trim().length < 5) {
      setFlagMsg('Please include at least 5 characters describing the issue.');
      return;
    }
    await submitCorrection('cryptid', cryptid.id, flagType, flagDetails);
    setFlagMsg('Correction request logged for editorial review.');
    setFlagDetails('');
    window.setTimeout(() => {
      setShowFlagModal(false);
      setFlagMsg('');
    }, 1400);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Breadcrumb Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-mono-archive text-[#C6B89C] hover:text-[#E1E4DF] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleSaveCryptid(cryptid.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border transition-colors ${
              isSaved
                ? 'border-[#63C77B] bg-[#63C77B]/15 text-[#63C77B]'
                : 'border-[#C6B89C]/20 text-[#E1E4DF] hover:bg-[#1B211F]'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#63C77B]' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleFollowCryptid(cryptid.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border transition-colors ${
              isFollowed
                ? 'border-[#C6B89C] bg-[#C6B89C]/15 text-[#C6B89C]'
                : 'border-[#C6B89C]/20 text-[#E1E4DF] hover:bg-[#1B211F]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            <span>{isFollowed ? 'Following' : 'Follow'}</span>
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCollectionMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border border-[#C6B89C]/20 text-[#E1E4DF] hover:bg-[#1B211F] transition-colors"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Collect</span>
            </button>
            {showCollectionMenu && (
              <div className="absolute right-0 mt-2 w-60 rounded border border-[#C6B89C]/25 bg-[#0E1612] p-3 shadow-2xl z-30 space-y-2">
                <p className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">
                  ADD TO COLLECTION
                </p>
                {!user ? (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="w-full py-2 text-xs bg-[#63C77B] text-[#080B0A] rounded font-medium"
                  >
                    Sign in to use collections
                  </button>
                ) : collections.length === 0 ? (
                  <p className="text-xs text-[#9BA39D]">
                    Create a research folder from the Profile tab first.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {collections.map((col) => {
                      const inCol = col.itemIds.includes(cryptid.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => void toggleItemInCollection(col.id, cryptid.id)}
                          className="w-full flex items-center justify-between px-2 py-1.5 text-xs rounded hover:bg-[#1B211F] text-left"
                        >
                          <span className="truncate text-[#E1E4DF]">{col.title}</span>
                          <span className={`font-mono-archive text-[10px] ${inCol ? 'text-[#63C77B]' : 'text-[#9BA39D]'}`}>
                            {inCol ? 'Added' : '+'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowFlagModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded border border-[#C6B89C]/20 text-[#9BA39D] hover:text-[#E1E4DF] transition-colors"
            aria-label="Report correction or broken link"
          >
            <Flag className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Report Issue</span>
          </button>
        </div>
      </div>

      {/* Classified Dossier Hero Header */}
      <section className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-md border border-[#C6B89C]/25 bg-[#101C16]">
        <div className="lg:col-span-5">
          <CryptidPlate cryptid={cryptid} aspect="hero" />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono-archive text-[11px] text-[#C6B89C]">
              <span>INTERNAL REF · {cryptid.caseId}</span>
              <span>UPDATED {cryptid.lastUpdated}</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#E1E4DF] leading-tight">
              {cryptid.name}
            </h1>
            {cryptid.aliases.length > 0 && (
              <p className="text-xs text-[#9BA39D]">
                Aliases &amp; regional names: <span className="text-[#E1E4DF]/85">{cryptid.aliases.join(' · ')}</span>
              </p>
            )}
            <StatusText status={cryptid.status} />
            <p className="text-sm text-[#E1E4DF]/90 leading-relaxed pt-1">{cryptid.summary}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#C6B89C]/15">
            <button
              type="button"
              onClick={() =>
                onOpenSecondary({
                  type: 'archivist',
                  seedQuery: `Compare the historical evidence and scientific explanations for ${cryptid.name}.`,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c] transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Ask The Archivist
            </button>
            <button
              type="button"
              onClick={() => onOpenSecondary({ type: 'timeline', cryptidId: cryptid.id })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#C6B89C]/25 text-[#E1E4DF] rounded hover:bg-[#1B211F] transition-colors"
            >
              <Clock className="h-3.5 w-3.5 text-[#C6B89C]" />
              Timeline
            </button>
            <button
              type="button"
              onClick={() => onOpenSecondary({ type: 'report', prefillCryptidId: cryptid.id })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#C6B89C]/25 text-[#E1E4DF] rounded hover:bg-[#1B211F] transition-colors"
            >
              <Send className="h-3.5 w-3.5 text-[#C6B89C]" />
              Report Sighting
            </button>
            <SpeakButton
              idKey={`${cryptid.id}-summary`}
              text={`${cryptid.name}. ${cryptid.summary}`}
              label="Read Summary"
              className="ml-auto"
            />
          </div>
        </div>
      </section>

      {/* Integrity disclaimer */}
      <p className="font-mono-archive text-[10px] tracking-[0.08em] text-[#9BA39D]">
        Note: {cryptid.caseId} is an internal Cryptid Archives reference ID, not a government record number. A documented sighting confirms that a report exists, not scientific verification of the creature.
      </p>

      {/* Six Interactive Dossier Tabs */}
      <div className="border-b border-[#C6B89C]/20 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-max">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`px-4 py-3 font-mono-archive text-xs tracking-[0.14em] border-b-2 transition-colors whitespace-nowrap ${
                activeTab === t
                  ? 'border-[#63C77B] text-[#E1E4DF]'
                  : 'border-transparent text-[#9BA39D] hover:text-[#E1E4DF]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <section className="space-y-8 min-h-[280px]">
        {activeTab === 'OVERVIEW' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-6">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 border-b border-[#C6B89C]/15 pb-6 text-sm">
                <div>
                  <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">CLASSIFICATION</dt>
                  <dd className="mt-1 text-[#E1E4DF]">{cryptid.category}</dd>
                </div>
                <div>
                  <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">DISTRIBUTION</dt>
                  <dd className="mt-1 text-[#E1E4DF]">
                    {cryptid.region} · {cryptid.subRegion} ({cryptid.country})
                  </dd>
                </div>
                <div>
                  <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">REPORTED HABITAT</dt>
                  <dd className="mt-1 text-[#E1E4DF]/90">{cryptid.habitat}</dd>
                </div>
                <div>
                  <dt className="font-mono-archive text-[10px] tracking-[0.14em] text-[#9BA39D]">REPORTED SIZE</dt>
                  <dd className="mt-1 text-[#E1E4DF]/90">{cryptid.reportedSize}</dd>
                </div>
              </dl>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-2xl text-[#E1E4DF]">Physical Description</h2>
                  <SpeakButton
                    idKey={`${cryptid.id}-physical`}
                    text={`Physical description of ${cryptid.name}. Reported size: ${cryptid.reportedSize}. ${cryptid.physicalDescription}`}
                    compact
                  />
                </div>
                <p className="text-sm text-[#E1E4DF]/85 leading-relaxed max-w-prose">
                  {cryptid.physicalDescription}
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-2xl text-[#E1E4DF]">Reported Behavior &amp; Claims</h2>
                  <SpeakButton
                    idKey={`${cryptid.id}-behavior`}
                    text={`Reported behavior and claims for ${cryptid.name}. ${cryptid.reportedBehavior}. Alleged abilities: ${cryptid.allegedAbilities}`}
                    compact
                  />
                </div>
                <p className="text-sm text-[#E1E4DF]/85 leading-relaxed max-w-prose">
                  {cryptid.reportedBehavior}
                </p>
                <p className="text-xs text-[#9BA39D] leading-relaxed max-w-prose">
                  Alleged abilities: {cryptid.allegedAbilities}
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-2xl text-[#E1E4DF]">Cultural Significance</h2>
                  <SpeakButton
                    idKey={`${cryptid.id}-cultural`}
                    text={`Cultural significance of ${cryptid.name}. ${cryptid.culturalSignificance}`}
                    compact
                  />
                </div>
                <p className="text-sm text-[#C6B89C]/90 leading-relaxed max-w-prose">
                  {cryptid.culturalSignificance}
                </p>
              </div>
            </div>

            <aside className="lg:col-span-4 space-y-6">
              {/* Personal Research Note */}
              <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 space-y-3">
                <p className="font-mono-archive text-[10px] tracking-[0.16em] text-[#C6B89C]">
                  PERSONAL RESEARCH NOTE
                </p>
                <textarea
                  rows={4}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder={
                    user
                      ? 'Record observations, citations, or follow-up leads…'
                      : 'Sign in with Google on Profile to sync personal notes.'
                  }
                  className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] p-2.5 text-xs text-[#E1E4DF] placeholder:text-[#9BA39D]/70 focus:border-[#63C77B] focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#63C77B]">{noteStatus}</span>
                  <button
                    type="button"
                    onClick={() => void handleSaveNote()}
                    className="px-3 py-1.5 text-xs font-medium bg-[#1B211F] text-[#E1E4DF] rounded hover:bg-[#63C77B] hover:text-[#080B0A] transition-colors"
                  >
                    Save Note
                  </button>
                </div>
              </div>

              {/* Related Cryptids */}
              {cryptid.relatedIds.length > 0 && (
                <div className="space-y-2">
                  <p className="font-mono-archive text-[10px] tracking-[0.16em] text-[#9BA39D]">
                    RELATED CASE FILES
                  </p>
                  <div className="divide-y divide-[#C6B89C]/10 border-y border-[#C6B89C]/10">
                    {cryptid.relatedIds.map((relId) => {
                      const rel = getCryptidById(relId);
                      if (!rel) return null;
                      return (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: rel.id })}
                          className="w-full py-2.5 text-left flex items-center justify-between hover:text-[#63C77B] transition-colors"
                        >
                          <span className="text-sm text-[#E1E4DF]">{rel.name}</span>
                          <span className="font-mono-archive text-[10px] text-[#9BA39D]">{rel.caseId}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}

        {activeTab === 'SIGHTINGS' && (
          <div className="space-y-4">
            <p className="text-sm text-[#9BA39D]">
              {cryptid.modernSightingsSummary} All mapped coordinates are approximate to preserve privacy and sensitive habitats.
            </p>
            {linkedSightings.length === 0 ? (
              <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-6 text-sm text-[#9BA39D]">
                No individual dated sighting logs have been digitized yet for {cryptid.name}. Refer to the History and Sources tabs for documentary context.
              </div>
            ) : (
              <div className="divide-y divide-[#C6B89C]/12 border-y border-[#C6B89C]/12">
                {linkedSightings.map((s) => (
                  <article key={s.id} className="py-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-archive">
                      <span className="text-[#C6B89C]">{s.date}</span>
                      <span className="text-[#9BA39D]">
                        {s.locationLabel} · {s.reportOrigin === 'community' ? 'Community (Unverified)' : s.evidenceType}
                      </span>
                    </div>
                    <p className="text-sm text-[#E1E4DF]/90 leading-relaxed">{s.summary}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[#9BA39D]">Attribution: {s.witnessAttribution}</span>
                      {s.sourceUrl && (
                        <a
                          href={s.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#63C77B] hover:underline"
                        >
                          {s.sourceTitle}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'EVIDENCE' && (
          <div className="space-y-8">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-[#E1E4DF]">Reported Physical &amp; Documentary Evidence</h2>
                <SpeakButton
                  idKey={`${cryptid.id}-evidence`}
                  text={`Reported physical and documentary evidence for ${cryptid.name}. ${cryptid.physicalEvidenceReported}`}
                  compact
                />
              </div>
              <p className="text-sm text-[#E1E4DF]/85 leading-relaxed max-w-prose">
                {cryptid.physicalEvidenceReported}
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-mono-archive text-xs tracking-[0.16em] text-[#63C77B]">
                HISTORICAL EVIDENCE &amp; SCIENTIFIC ASSESSMENTS
              </h3>
              {historicalEvidence.length === 0 ? (
                <p className="text-xs text-[#9BA39D]">
                  No standalone digitized archival plates are attached yet for this case file.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {historicalEvidence.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenArchive(item)}
                      className="text-left rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 hover:border-[#63C77B]/40 transition-colors space-y-2"
                    >
                      <div className="flex justify-between font-mono-archive text-[10px] text-[#9BA39D]">
                        <span>{item.referenceCode}</span>
                        <span>{item.publicationDate}</span>
                      </div>
                      <div className="text-sm font-medium text-[#E1E4DF]">{item.title}</div>
                      <p className="text-xs text-[#9BA39D] line-clamp-2">{item.authenticityAssessment}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {aiReconstructions.length > 0 && (
              <div className="space-y-3 border-t border-[#C6B89C]/15 pt-6">
                <h3 className="font-mono-archive text-xs tracking-[0.16em] text-[#C6B89C]">
                  AI VISUAL RECONSTRUCTIONS (NOT HISTORICAL EVIDENCE)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {aiReconstructions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenArchive(item)}
                      className="text-left overflow-hidden rounded border border-[#C6B89C]/20 bg-[#101C16] hover:border-[#C6B89C]/50 transition-colors"
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-44 w-full object-cover"
                        />
                      )}
                      <div className="p-3 space-y-1">
                        <div className="font-mono-archive text-[10px] text-[#C6B89C]">
                          AI Visual Reconstruction
                        </div>
                        <div className="text-sm text-[#E1E4DF]">{item.title}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'HISTORY' && (
          <div className="space-y-6 max-w-prose">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-[#E1E4DF]">Earliest Documented Reference</h2>
                <SpeakButton
                  idKey={`${cryptid.id}-earliest`}
                  text={`Earliest documented reference for ${cryptid.name}. ${cryptid.earliestReference}`}
                  compact
                />
              </div>
              <p className="text-sm text-[#E1E4DF]/85 leading-relaxed">{cryptid.earliestReference}</p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-[#E1E4DF]">Historical Origins &amp; Development</h2>
                <SpeakButton
                  idKey={`${cryptid.id}-origins`}
                  text={`Historical origins and development of ${cryptid.name}. ${cryptid.historicalOrigins}`}
                  compact
                />
              </div>
              <p className="text-sm text-[#E1E4DF]/85 leading-relaxed">{cryptid.historicalOrigins}</p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-[#E1E4DF]">Modern Era</h2>
                <SpeakButton
                  idKey={`${cryptid.id}-modern`}
                  text={`Modern era sightings of ${cryptid.name}. ${cryptid.modernSightingsSummary}`}
                  compact
                />
              </div>
              <p className="text-sm text-[#E1E4DF]/85 leading-relaxed">{cryptid.modernSightingsSummary}</p>
            </div>
          </div>
        )}

        {activeTab === 'THEORIES' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl text-[#E1E4DF]">Scientific Analysis</h2>
                <SpeakButton
                  idKey={`${cryptid.id}-science`}
                  text={`Scientific analysis of ${cryptid.name}. ${cryptid.scientificAnalysis}`}
                  compact
                />
              </div>
              <p className="text-sm text-[#E1E4DF]/85 leading-relaxed">{cryptid.scientificAnalysis}</p>
            </div>
            <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl text-[#E1E4DF]">Alternative Explanations</h2>
                <SpeakButton
                  idKey={`${cryptid.id}-alt`}
                  text={`Alternative explanations for ${cryptid.name}. ${cryptid.alternativeExplanations}`}
                  compact
                />
              </div>
              <p className="text-sm text-[#E1E4DF]/85 leading-relaxed">{cryptid.alternativeExplanations}</p>
            </div>
            <div className="rounded border border-[#963C3C]/30 bg-[#101C16] p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl text-[#E1E4DF]">Known Hoaxes</h2>
                <SpeakButton
                  idKey={`${cryptid.id}-hoaxes`}
                  text={`Known hoaxes regarding ${cryptid.name}. ${cryptid.knownHoaxes}`}
                  compact
                />
              </div>
              <p className="text-sm text-[#E1E4DF]/85 leading-relaxed">{cryptid.knownHoaxes}</p>
            </div>
            <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl text-[#E1E4DF]">Contradictory Evidence</h2>
                <SpeakButton
                  idKey={`${cryptid.id}-contradictory`}
                  text={`Contradictory evidence for ${cryptid.name}. ${cryptid.contradictoryEvidence}`}
                  compact
                />
              </div>
              <p className="text-sm text-[#E1E4DF]/85 leading-relaxed">{cryptid.contradictoryEvidence}</p>
            </div>
          </div>
        )}

        {activeTab === 'SOURCES' && (
          <div className="space-y-4">
            <p className="text-xs text-[#9BA39D]">
              External links open authoritative repositories, encyclopedias, peer-reviewed studies, or government records. Please report broken links via &ldquo;Report Issue.&rdquo;
            </p>
            <div className="divide-y divide-[#C6B89C]/12 border-y border-[#C6B89C]/12">
              {cryptid.sources.map((src) => (
                <div key={src.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[#E1E4DF]">{src.title}</div>
                    <div className="text-xs text-[#9BA39D]">
                      {src.publisher} · {src.year} · {src.type} · {src.accessNote}
                    </div>
                  </div>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-mono-archive text-[#63C77B] hover:underline shrink-0"
                  >
                    Open Source
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Flag / Correction Modal */}
      {showFlagModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={handleSubmitFlag}
            className="w-full max-w-md rounded border border-[#C6B89C]/25 bg-[#101C16] p-6 space-y-4"
          >
            <h2 className="font-display text-2xl text-[#E1E4DF]">Report Correction or Issue</h2>
            <p className="text-xs text-[#9BA39D]">Target dossier: {cryptid.name} ({cryptid.caseId})</p>
            <select
              value={flagType}
              onChange={(e) => setFlagType(e.target.value as typeof flagType)}
              className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-xs text-[#E1E4DF]"
            >
              <option value="factual_correction">Factual correction</option>
              <option value="broken_link">Broken source link</option>
              <option value="licensing">Copyright / licensing concern</option>
              <option value="removal">Removal request</option>
              <option value="other">Other</option>
            </select>
            <textarea
              rows={4}
              value={flagDetails}
              onChange={(e) => setFlagDetails(e.target.value)}
              placeholder="Describe the correction, broken URL, or source reference…"
              className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] p-2.5 text-xs text-[#E1E4DF]"
              required
            />
            {flagMsg && <p className="text-xs text-[#63C77B]">{flagMsg}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFlagModal(false)}
                className="px-3 py-2 text-xs text-[#9BA39D] hover:text-[#E1E4DF]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
