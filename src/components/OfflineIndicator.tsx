import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 right-4 sm:right-auto sm:bottom-5 z-40 inline-flex items-center gap-2 rounded border border-[#C6B89C]/35 bg-[#101C16]/96 px-3.5 py-2 font-mono-archive text-[11px] tracking-[0.06em] text-[#C6B89C] shadow-xl backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#C6B89C]" aria-hidden="true" />
      <span>Offline Mode — Viewing cached archive files.</span>
    </div>
  );
};
