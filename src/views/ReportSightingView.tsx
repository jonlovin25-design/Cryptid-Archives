import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, LogIn } from 'lucide-react';
import { CRYPTIDS } from '../data/cryptids';
import { useArchive } from '../context/ArchiveContext';

interface ReportSightingViewProps {
  prefillCryptidId?: string;
  onBack: () => void;
}

export const ReportSightingView: React.FC<ReportSightingViewProps> = ({
  prefillCryptidId,
  onBack,
}) => {
  const { user, signInWithGoogle, submitSighting } = useArchive();
  const initialCryptid = CRYPTIDS.find((c) => c.id === prefillCryptidId);

  const [cryptidId, setCryptidId] = useState(initialCryptid?.id || '');
  const [cryptidName, setCryptidName] = useState(initialCryptid?.name || '');
  const [encounterDate, setEncounterDate] = useState(new Date().toISOString().slice(0, 10));
  const [approximateTime, setApproximateTime] = useState('');
  const [country, setCountry] = useState('United States');
  const [regionState, setRegionState] = useState('');
  const [approximateLocation, setApproximateLocation] = useState('');
  const [weather, setWeather] = useState('');
  const [estimatedDistance, setEstimatedDistance] = useState('');
  const [duration, setDuration] = useState('');
  const [witnessCount, setWitnessCount] = useState(1);
  const [creatureDescription, setCreatureDescription] = useState('');
  const [encounterSummary, setEncounterSummary] = useState('');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [publicDisplayName, setPublicDisplayName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSelectCryptid = (id: string) => {
    setCryptidId(id);
    const found = CRYPTIDS.find((c) => c.id === id);
    if (found) setCryptidName(found.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      setError('Please sign in with Google before submitting a report.');
      return;
    }
    if (creatureDescription.trim().length < 10 || encounterSummary.trim().length < 10) {
      setError('Please enter at least 10 characters for both description and encounter summary.');
      return;
    }
    setSubmitting(true);
    try {
      const matched = CRYPTIDS.find((c) => c.id === cryptidId);
      await submitSighting({
        cryptidId: cryptidId || undefined,
        cryptidName: cryptidName.trim() || 'Unidentified Creature',
        encounterDate,
        approximateTime,
        country,
        regionState,
        approximateLocation,
        lat: matched?.coordinates.lat,
        lng: matched?.coordinates.lng,
        weather,
        estimatedDistance,
        duration,
        witnessCount,
        creatureDescription,
        encounterSummary,
        evidenceNotes,
        anonymous,
        publicDisplayName: anonymous ? '' : publicDisplayName || user.displayName || '',
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission could not be saved.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-5 text-center">
        <CheckCircle2 className="h-10 w-10 text-[#63C77B] mx-auto" />
        <h1 className="font-display text-4xl text-[#E1E4DF]">Report Queued for Review</h1>
        <p className="text-sm text-[#9BA39D] leading-relaxed">
          Your encounter has been entered into the moderation queue with status <span className="text-[#C6B89C] font-mono-archive">PENDING REVIEW</span>. Community submissions are never auto-published and always carry an unverified label if approved.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded"
        >
          Return to Archive
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="space-y-1 border-b border-[#C6B89C]/15 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-mono-archive text-[#C6B89C] hover:text-[#E1E4DF] mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
        <h1 className="font-display text-4xl font-semibold text-[#E1E4DF]">Report a Sighting</h1>
        <p className="text-xs text-[#9BA39D] leading-relaxed">
          Never include exact street addresses, private property coordinates, or sensitive wildlife nesting sites. All submissions undergo moderator review prior to public listing.
        </p>
      </div>

      {!user ? (
        <div className="rounded border border-[#C6B89C]/25 bg-[#101C16] p-6 space-y-4">
          <p className="text-sm text-[#E1E4DF]">
            Sign in with Google to submit a field encounter report and track its moderation status.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded"
          >
            <LogIn className="h-4 w-4" />
            Sign In with Google
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">MATCH EXISTING DOSSIER</span>
              <select
                value={cryptidId}
                onChange={(e) => handleSelectCryptid(e.target.value)}
                className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
              >
                <option value="">Other / Unidentified</option>
                {CRYPTIDS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">SUSPECTED CREATURE *</span>
              <input
                type="text"
                value={cryptidName}
                onChange={(e) => setCryptidName(e.target.value)}
                placeholder="e.g., Bigfoot, Mothman, Unknown"
                className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
                required
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">DATE OF ENCOUNTER *</span>
              <input
                type="date"
                value={encounterDate}
                onChange={(e) => setEncounterDate(e.target.value)}
                className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
                required
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">APPROXIMATE TIME</span>
              <input
                type="text"
                value={approximateTime}
                onChange={(e) => setApproximateTime(e.target.value)}
                placeholder="e.g., Dusk (~7:45 PM)"
                className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">COUNTRY *</span>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
                required
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">STATE / PROVINCE</span>
              <input
                type="text"
                value={regionState}
                onChange={(e) => setRegionState(e.target.value)}
                placeholder="e.g., Oregon, Pennsylvania"
                className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-mono-archive text-[10px] text-[#9BA39D]">
              APPROXIMATE GENERAL LOCATION (NO PRIVATE ADDRESSES) *
            </span>
            <input
              type="text"
              value={approximateLocation}
              onChange={(e) => setApproximateLocation(e.target.value)}
              placeholder="e.g., Rural highway near pine ridge, northern county"
              className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
              required
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">WEATHER CONDITIONS</span>
              <input
                type="text"
                value={weather}
                onChange={(e) => setWeather(e.target.value)}
                placeholder="Foggy, clear, light rain"
                className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">EST. DISTANCE</span>
              <input
                type="text"
                value={estimatedDistance}
                onChange={(e) => setEstimatedDistance(e.target.value)}
                placeholder="e.g., 60–80 yards"
                className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-mono-archive text-[10px] text-[#9BA39D]">DURATION / WITNESSES</span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="30 sec"
                  className="w-1/2 rounded border border-[#C6B89C]/20 bg-[#101C16] px-2.5 py-2.5 text-[#E1E4DF]"
                />
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={witnessCount}
                  onChange={(e) => setWitnessCount(Number(e.target.value))}
                  aria-label="Number of witnesses"
                  className="w-1/2 rounded border border-[#C6B89C]/20 bg-[#101C16] px-2.5 py-2.5 text-[#E1E4DF]"
                />
              </div>
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-mono-archive text-[10px] text-[#9BA39D]">DESCRIPTION OF CREATURE *</span>
            <textarea
              rows={3}
              value={creatureDescription}
              onChange={(e) => setCreatureDescription(e.target.value)}
              placeholder="Size, posture, coat/color, visible features, movement…"
              className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] p-3 text-[#E1E4DF]"
              required
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono-archive text-[10px] text-[#9BA39D]">ENCOUNTER SUMMARY *</span>
            <textarea
              rows={4}
              value={encounterSummary}
              onChange={(e) => setEncounterSummary(e.target.value)}
              placeholder="Objective sequence of events from first observation to departure…"
              className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] p-3 text-[#E1E4DF]"
              required
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-mono-archive text-[10px] text-[#9BA39D]">
              SUPPORTING EVIDENCE NOTES (PHOTOS/AUDIO/TRACKS — METADATA SCRUBBED BEFORE REVIEW)
            </span>
            <input
              type="text"
              value={evidenceNotes}
              onChange={(e) => setEvidenceNotes(e.target.value)}
              placeholder="Note any photos, video, audio, or physical traces held privately (no public upload URL required)."
              className="w-full rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-[#E1E4DF]"
            />
          </label>

          <div className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 space-y-3">
            <label className="flex items-center gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className="h-4 w-4 accent-[#63C77B]"
              />
              <span className="text-[#E1E4DF]">Attribute publicly as Anonymous Contributor</span>
            </label>
            {!anonymous && (
              <input
                type="text"
                value={publicDisplayName}
                onChange={(e) => setPublicDisplayName(e.target.value)}
                placeholder="Optional public display name"
                className="w-full rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-xs text-[#E1E4DF]"
              />
            )}
          </div>

          {error && <p className="text-xs text-[#C86464]">{error}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onBack} className="px-4 py-2.5 text-xs text-[#9BA39D] hover:text-[#E1E4DF]">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c] disabled:opacity-50"
            >
              {submitting ? 'Submitting…' : 'Submit for Moderation'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
