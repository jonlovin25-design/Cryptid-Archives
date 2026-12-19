import React, { useEffect, useState } from 'react';
import { ASSETS } from '../data/assets';

interface SplashScreenProps {
  onComplete: () => void;
  reducedMotion: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete, reducedMotion }) => {
  const [phase, setPhase] = useState<'connecting' | 'granted' | 'fade'>('connecting');

  useEffect(() => {
    if (reducedMotion) {
      const t = window.setTimeout(onComplete, 450);
      return () => window.clearTimeout(t);
    }
    const t1 = window.setTimeout(() => setPhase('granted'), 1150);
    const t2 = window.setTimeout(() => setPhase('fade'), 1850);
    const t3 = window.setTimeout(onComplete, 2350);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onComplete, reducedMotion]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080B0A] transition-opacity duration-500 ${
        phase === 'fade' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="status"
      aria-live="polite"
    >
      {/* Emerging forest backdrop */}
      <img
        src={ASSETS.splashForest}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
          phase === 'connecting' ? 'opacity-25' : 'opacity-45'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#080B0A]/85 via-[#080B0A]/55 to-[#080B0A]" />

      {/* Subtle radar sweep ring */}
      <div className="relative mb-8 flex h-40 w-40 items-center justify-center">
        <div className="absolute inset-0 rounded-full border border-[#C6B89C]/20" />
        <div className="absolute inset-3 rounded-full border border-[#63C77B]/15" />
        {!reducedMotion && (
          <div
            className="animate-radar absolute inset-0 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, rgba(99, 199, 123, 0.22) 38deg, transparent 60deg)',
            }}
          />
        )}
        <img
          src={ASSETS.insigniaSeal}
          alt="Cryptid Archives Official Insignia"
          referrerPolicy="no-referrer"
          className="relative h-28 w-28 rounded-full object-cover ring-1 ring-[#C6B89C]/35"
        />
      </div>

      <div className="relative z-10 text-center px-6 space-y-2">
        <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-[0.14em] text-[#E1E4DF]">
          CRYPTID ARCHIVES
        </h1>
        <p className="font-mono-archive text-xs tracking-[0.32em] text-[#C6B89C]">
          THE UNEXPLAINED FILES
        </p>
        <p
          className={`pt-6 font-mono-archive text-[11px] tracking-[0.26em] transition-colors duration-300 ${
            phase === 'granted' || phase === 'fade' ? 'text-[#63C77B]' : 'text-[#9BA39D]'
          }`}
        >
          {phase === 'connecting' ? 'ESTABLISHING ARCHIVE CONNECTION...' : 'ACCESS GRANTED'}
        </p>
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="absolute bottom-8 font-mono-archive text-[11px] tracking-[0.18em] text-[#9BA39D] hover:text-[#E1E4DF] px-4 py-2 transition-colors"
      >
        Skip Intro
      </button>
    </div>
  );
};
