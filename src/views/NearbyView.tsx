import React, { useMemo, useState } from 'react';
import { ArrowLeft, Compass, MapPin, ShieldAlert } from 'lucide-react';
import { CRYPTIDS } from '../data/cryptids';
import { useArchive } from '../context/ArchiveContext';
import { SecondaryView } from '../types';

interface NearbyViewProps {
  onBack: () => void;
  onOpenSecondary: (view: SecondaryView) => void;
}

const PRESET_REGIONS = [
  { label: 'Seattle / Pacific Northwest', lat: 47.61, lng: -122.33 },
  { label: 'Pittsburgh / Pennsylvania', lat: 40.44, lng: -79.99 },
  { label: 'Charleston / West Virginia', lat: 38.35, lng: -81.63 },
  { label: 'Burlington / Vermont', lat: 44.48, lng: -73.21 },
  { label: 'Philadelphia / New Jersey', lat: 39.95, lng: -75.16 },
  { label: 'Miami / Everglades', lat: 25.76, lng: -80.19 },
  { label: 'Chicago / Great Lakes', lat: 41.88, lng: -87.63 },
  { label: 'Inverness / Scotland', lat: 57.48, lng: -4.22 },
  { label: 'Sydney / NSW Australia', lat: -33.87, lng: 151.21 },
];

function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 3958.8;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const NearbyView: React.FC<NearbyViewProps> = ({ onBack, onOpenSecondary }) => {
  const { allSightings } = useArchive();
  const [coords, setCoords] = useState<{ lat: number; lng: number; label: string }>({
    lat: 40.44,
    lng: -79.99,
    label: 'Pittsburgh / Pennsylvania',
  });
  const [radius, setRadius] = useState<25 | 50 | 100 | 250>(250);
  const [locMsg, setLocMsg] = useState('');

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setLocMsg('Browser geolocation is unavailable. Select a region manually.');
      return;
    }
    setLocMsg('Requesting approximate location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'Current Approximate Coordinates',
        });
        setLocMsg('Location updated.');
      },
      () => {
        setLocMsg('Location permission declined. Use the manual region selector below.');
      },
      { timeout: 7000 },
    );
  };

  const nearbyCryptids = useMemo(() => {
    return CRYPTIDS.map((c) => ({
      cryptid: c,
      miles: Math.round(haversineMiles(coords.lat, coords.lng, c.coordinates.lat, c.coordinates.lng)),
    }))
      .filter((x) => x.miles <= radius)
      .sort((a, b) => a.miles - b.miles);
  }, [coords, radius]);

  const nearbySightings = useMemo(() => {
    return allSightings
      .map((s) => ({
        sighting: s,
        miles: Math.round(haversineMiles(coords.lat, coords.lng, s.lat, s.lng)),
      }))
      .filter((x) => x.miles <= radius)
      .sort((a, b) => a.miles - b.miles);
  }, [allSightings, coords, radius]);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="space-y-1 border-b border-[#C6B89C]/15 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-mono-archive text-[#C6B89C] hover:text-[#E1E4DF] mb-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
        <h1 className="font-display text-4xl font-semibold text-[#E1E4DF]">Cryptids Near You</h1>
        <p className="text-xs text-[#9BA39D]">
          Discover documented case files and historical encounters within your chosen radius.
        </p>
      </div>

      {/* Safety reminder */}
      <div className="flex items-start gap-3 rounded border border-[#C6B89C]/25 bg-[#101C16] p-4 text-xs text-[#C6B89C] leading-relaxed">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          Field Safety Notice: Respect private property, active railways, restricted reserves, and wildlife habitats. Never trespass or harass animals during outdoor research.
        </span>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <select
          value={coords.label}
          onChange={(e) => {
            const p = PRESET_REGIONS.find((r) => r.label === e.target.value);
            if (p) setCoords(p);
          }}
          className="md:col-span-5 rounded border border-[#C6B89C]/20 bg-[#101C16] px-3 py-2.5 text-xs text-[#E1E4DF]"
        >
          {coords.label === 'Current Approximate Coordinates' && (
            <option value={coords.label}>{coords.label}</option>
          )}
          {PRESET_REGIONS.map((p) => (
            <option key={p.label} value={p.label}>
              {p.label}
            </option>
          ))}
        </select>
        <div className="md:col-span-4 flex items-center gap-1 rounded border border-[#C6B89C]/15 bg-[#101C16] p-1">
          {([25, 50, 100, 250] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRadius(r)}
              className={`flex-1 py-1.5 text-xs font-mono-archive rounded transition-colors ${
                radius === r ? 'bg-[#63C77B] text-[#080B0A] font-medium' : 'text-[#9BA39D] hover:text-[#E1E4DF]'
              }`}
            >
              {r}mi
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleUseLocation}
          className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium border border-[#63C77B]/40 text-[#63C77B] rounded hover:bg-[#63C77B]/10"
        >
          <Compass className="h-4 w-4" />
          Use My Location
        </button>
      </div>
      {locMsg && <p className="text-xs text-[#9BA39D]">{locMsg}</p>}

      {/* Results */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="space-y-3">
          <h2 className="font-display text-2xl text-[#E1E4DF]">
            Case Files Within {radius} Miles ({nearbyCryptids.length})
          </h2>
          {nearbyCryptids.length === 0 ? (
            <p className="text-xs text-[#9BA39D]">
              No cataloged dossiers fall within {radius} miles of {coords.label}. Try expanding the radius.
            </p>
          ) : (
            <div className="divide-y divide-[#C6B89C]/10 border-y border-[#C6B89C]/10">
              {nearbyCryptids.map(({ cryptid, miles }) => (
                <button
                  key={cryptid.id}
                  type="button"
                  onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: cryptid.id })}
                  className="w-full py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#101C16]/60 px-2"
                >
                  <div>
                    <div className="text-sm font-medium text-[#E1E4DF]">{cryptid.name}</div>
                    <div className="text-xs text-[#9BA39D]">
                      {cryptid.subRegion} · {cryptid.status}
                    </div>
                  </div>
                  <span className="font-mono-archive text-xs text-[#63C77B] shrink-0">~{miles} mi</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl text-[#E1E4DF]">
            Documented Sightings ({nearbySightings.length})
          </h2>
          {nearbySightings.length === 0 ? (
            <p className="text-xs text-[#9BA39D]">No dated sighting logs within {radius} miles.</p>
          ) : (
            <div className="divide-y divide-[#C6B89C]/10 border-y border-[#C6B89C]/10">
              {nearbySightings.map(({ sighting, miles }) => (
                <button
                  key={sighting.id}
                  type="button"
                  onClick={() =>
                    onOpenSecondary({ type: 'dossier', cryptidId: sighting.cryptidId, initialTab: 'SIGHTINGS' })
                  }
                  className="w-full py-3.5 text-left flex items-start justify-between gap-3 hover:bg-[#101C16]/60 px-2"
                >
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-[#E1E4DF] flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#C6B89C]" />
                      {sighting.cryptidName}
                    </div>
                    <div className="text-xs text-[#9BA39D]">
                      {sighting.date} · {sighting.locationLabel}
                    </div>
                  </div>
                  <span className="font-mono-archive text-xs text-[#C6B89C] shrink-0">~{miles} mi</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
