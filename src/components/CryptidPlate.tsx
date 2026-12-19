import React, { useState } from 'react';
import { CryptidRecord } from '../types';

interface CryptidPlateProps {
  cryptid: CryptidRecord;
  className?: string;
  aspect?: 'hero' | 'card' | 'thumb';
  showLabel?: boolean;
}

const SILHOUETTE_PATHS: Record<CryptidRecord['silhouetteKey'], React.ReactNode> = {
  hominid: (
    <path
      d="M50 18c4 0 7 3.5 7 8 0 2.8-1.2 5-3 6.2 4.5 1.8 8.5 6.5 9.8 14l3.7 19.5c.5 2.4-1.2 4.3-3.2 4.3-1.8 0-3-1.2-3.4-3l-2.6-13-1.3 15.2 2.4 17.5c.4 2.8-1.7 5.3-4.3 5.3-2.1 0-3.8-1.4-4.2-3.4L48.5 70h-2l-2.4 18.6c-.4 2-2.1 3.4-4.2 3.4-2.6 0-4.7-2.5-4.3-5.3L38 69.2 36.8 54l-2.6 13c-.4 1.8-1.6 3-3.4 3-2 0-3.7-1.9-3.2-4.3L31.3 46.2c1.3-7.5 5.3-12.2 9.8-14-1.8-1.2-3-3.4-3-6.2 0-4.5 3-8 7-8h4.9z"
      fill="currentColor"
    />
  ),
  winged: (
    <path
      d="M50 26c3 0 5.5 2.5 5.5 5.8 0 1.8-.8 3.4-2 4.5 9-6 21-13 33-15-6 9-12 18-17 28-5.5 2.2-10 4.8-14 8.5L56 80l-3.8 12h-4.4L44 80l.5-22.2c-4-3.7-8.5-6.3-14-8.5-5-10-11-19-17-28 12 2 24 9 33 15-1.2-1.1-2-2.7-2-4.5 0-3.3 2.5-5.8 5.5-5.8z"
      fill="currentColor"
    />
  ),
  aquatic: (
    <path
      d="M8 67c10-2 18-10 26-10 8 0 13 6 20 6 8 0 12-10 15-21 1.8-6.8 4.4-12 9.5-12 3.2 0 5.5 2 5.5 4.2 0 2-1.8 3.3-4.2 3.3-2.4 0-3.5 1.5-4.3 5-2.6 11-6 23-18.5 25-9 1.5-14-4.5-22-4.5-8 0-16 6-27 8.5z"
      fill="currentColor"
    />
  ),
  canine: (
    <path
      d="M16 74l6-17c1.5-4 4.5-6 9-7l14-3 12-14c1.5-1.8 3.2-2.8 5-2.5l4-5 2 5 6 2.5c2 1 3 2.5 2.5 4.2-.6 2-2.4 2.8-5 2.8h-5l-4 7 4 21-4.5 4-4.5-14-14 2-6 14h-5l3-15-9-1-6 14h-5z"
      fill="currentColor"
    />
  ),
  reptilian: (
    <path
      d="M12 68c9-4 18-13 28-14 10-1 19-9 26-18 3-4 8-5 12-3 2 1 4 3 3 5-1.5 2-4.5 2-7.5 1.2-3.5-.8-6 1.5-8.5 5.2-6 9-12 17-22 20-7 2-14 3-20 8l-11-4z"
      fill="currentColor"
    />
  ),
  mammal: (
    <path
      d="M18 72l4-18c1-5 5-10 11-11l20-3c6-1 11-5 15-9 3-3 7-3 10-1 2.5 1.8 4 5 2 8-2 2-5 1.5-7 1l-3 7 3 26h-6l-4-16-14 1-5 15h-6l2-16-6 16h-6z"
      fill="currentColor"
    />
  ),
  serpent: (
    <path
      d="M8 62c8-12 18-14 27-4s18 10 27 0 18-12 30-4c-10 2-18 4-25 11s-19 14-31 4-19-8-28 1z"
      fill="currentColor"
    />
  ),
  insectoid: (
    <path
      d="M50 20l6 10 14 2-8 10 12 16-14-4-6 22-4-14-4 14-6-22-14 4 12-16-8-10 14-2z"
      fill="currentColor"
    />
  ),
  terrestrial: (
    <path
      d="M20 72l5-20 12-12 22-2 16 10 5 24h-7l-4-14-14 2-5 12h-7l2-14-10 2-8 12h-7z"
      fill="currentColor"
    />
  ),
  legendary: (
    <path
      d="M50 18a32 32 0 100 64 32 32 0 000-64zm0 10a22 22 0 0118.2 9.7L50 56 31.8 37.7A22 22 0 0150 28zm0 44a22 22 0 01-21.1-15.8L50 64l21.1-7.8A22 22 0 0150 72z"
      fill="currentColor"
      fillOpacity="0.65"
    />
  ),
};

export const CryptidPlate: React.FC<CryptidPlateProps> = ({
  cryptid,
  className = '',
  aspect = 'card',
  showLabel = true,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const heightClass =
    aspect === 'hero'
      ? 'h-64 sm:h-80 lg:h-full lg:min-h-[340px]'
      : aspect === 'thumb'
        ? 'h-20 w-20 shrink-0'
        : 'aspect-[4/3] w-full';

  if (cryptid.imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#101C16] ${heightClass} ${className}`}>
        <img
          src={cryptid.imageUrl}
          alt={`${cryptid.name} — ${cryptid.imageLabel || 'AI Visual Reconstruction'}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B0A]/80 via-[#080B0A]/15 to-transparent" />
        {showLabel && aspect !== 'thumb' && (
          <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10px] tracking-[0.14em] text-[#C6B89C]/90 font-mono-archive">
            <span>{cryptid.imageLabel || 'AI Visual Reconstruction'}</span>
            <span className="opacity-75">{cryptid.caseId}</span>
          </div>
        )}
      </div>
    );
  }

  // Bespoke museum-grade archival plate fallback / silhouette card
  const latStr = `${Math.abs(cryptid.coordinates.lat).toFixed(1)}°${cryptid.coordinates.lat >= 0 ? 'N' : 'S'}`;
  const lngStr = `${Math.abs(cryptid.coordinates.lng).toFixed(1)}°${cryptid.coordinates.lng >= 0 ? 'E' : 'W'}`;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#101C16] via-[#0B120F] to-[#1B211F] ${heightClass} ${className}`}
      role="img"
      aria-label={`Archival field plate for ${cryptid.name}`}
    >
      {/* Topographic contour rings & reticle */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full text-[#C6B89C]/10"
        aria-hidden="true"
      >
        <circle cx="50" cy="50" r="18" fill="none" stroke="currentColor" strokeWidth="0.35" />
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="0.3" strokeDasharray="1.5 1.8" />
        <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="0.25" />
        <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" strokeWidth="0.2" />
        <line x1="50" y1="0" x2="50" y2="100" stroke="currentColor" strokeWidth="0.2" />
      </svg>

      {/* Silhouette specimen */}
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <svg
          viewBox="0 0 100 100"
          className={`text-[#63C77B]/30 drop-shadow-[0_4px_20px_rgba(99,199,123,0.12)] ${
            aspect === 'thumb' ? 'h-12 w-12' : 'h-3/4 w-3/4 max-h-48'
          }`}
          aria-hidden="true"
        >
          {SILHOUETTE_PATHS[cryptid.silhouetteKey] ?? SILHOUETTE_PATHS.legendary}
        </svg>
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B0A]/85 via-transparent to-[#080B0A]/25" />

      {showLabel && aspect !== 'thumb' && (
        <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-between text-[10px] tracking-[0.12em] font-mono-archive text-[#C6B89C]/80">
          <span>Archival Field Plate</span>
          <span>
            {latStr} {lngStr}
          </span>
        </div>
      )}
    </div>
  );
};
