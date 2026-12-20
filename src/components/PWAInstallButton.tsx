import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-1.5 rounded border border-[#63C77B]/45 bg-[#101C16] px-3 py-1.5 text-[11px] font-mono-archive uppercase tracking-[0.12em] text-[#63C77B] transition-colors hover:border-[#63C77B] hover:bg-[#63C77B]/15 ${className}`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Install' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-1.5 rounded border border-[#C6B89C]/30 bg-[#101C16] px-3 py-1.5 text-[11px] font-mono-archive uppercase tracking-[0.12em] text-[#C6B89C] transition-colors hover:border-[#C6B89C]/60 hover:text-[#E1E4DF] ${className}`}
        >
          <Share className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{compact ? 'Install' : 'Add to Home'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#080B0A]/80 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-lg border border-[#C6B89C]/25 bg-[#101C16] p-6 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono-archive text-[10px] tracking-[0.18em] text-[#C6B89C] uppercase">
                    iPhone &amp; iPad
                  </p>
                  <h3 id="ios-install-title" className="font-display text-2xl font-semibold text-[#E1E4DF]">
                    Install Cryptid Archives
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close installation guide"
                  className="rounded p-1 text-[#9BA39D] hover:bg-[#1B211F] hover:text-[#E1E4DF]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-[#E1E4DF]/90 leading-relaxed list-decimal list-inside">
                <li>
                  Tap the <strong className="text-[#C6B89C]">Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and select <strong className="text-[#C6B89C]">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="text-[#63C77B]">Add</strong> to launch Cryptid Archives in full-screen app mode.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded border border-[#63C77B]/45 bg-[#63C77B]/15 py-2 font-mono-archive text-xs uppercase tracking-[0.14em] text-[#63C77B] hover:bg-[#63C77B] hover:text-[#080B0A] transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
