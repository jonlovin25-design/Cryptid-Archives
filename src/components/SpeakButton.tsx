import React, { useEffect, useState } from 'react';
import { Loader2, Square, Volume2 } from 'lucide-react';
import { playTtsSection, subscribeTtsPlayback } from '../lib/ttsPlayer';
import { useArchive } from '../context/ArchiveContext';

interface SpeakButtonProps {
  idKey: string;
  text: string;
  label?: string;
  compact?: boolean;
  className?: string;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  idKey,
  text,
  label = 'Speak',
  compact = false,
  className = '',
}) => {
  const { narratorVoice, user } = useArchive();
  const [snap, setSnap] = useState<{ key: string | null; state: string; error: string | null }>({
    key: null,
    state: 'idle',
    error: null,
  });

  useEffect(() => subscribeTtsPlayback(setSnap), []);

  const isThis = snap.key === idKey;
  const isLoading = isThis && snap.state === 'loading';
  const isPlaying = isThis && snap.state === 'playing';
  const isError = isThis && snap.state === 'error';

  const handleClick = () => {
    void playTtsSection({
      key: idKey,
      text,
      voice: narratorVoice,
      userId: user?.uid,
    });
  };

  return (
    <div className={`inline-flex flex-col items-end gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        aria-label={isPlaying ? `Stop reading ${label}` : `Read aloud: ${label}`}
        aria-pressed={isPlaying}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded border font-mono-archive tracking-[0.1em] uppercase transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#63C77B]/50 ${
          compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-[10px]'
        } ${
          isPlaying
            ? 'border-[#63C77B] bg-[#63C77B]/15 text-[#63C77B]'
            : isLoading
              ? 'border-[#C6B89C]/40 bg-[#1B211F] text-[#C6B89C]'
              : 'border-[#C6B89C]/20 bg-transparent text-[#C6B89C] hover:border-[#63C77B]/50 hover:text-[#E1E4DF]'
        }`}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            <span>Loading</span>
          </>
        ) : isPlaying ? (
          <>
            <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
            <span>Stop</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3 w-3" aria-hidden="true" />
            <span>{label}</span>
          </>
        )}
      </button>
      {isError && snap.error && (
        <span className="max-w-[220px] text-right text-[10px] leading-snug text-[#C86464]">
          {snap.error}
        </span>
      )}
    </div>
  );
};
