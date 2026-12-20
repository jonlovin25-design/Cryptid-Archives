import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  MapPin,
  Newspaper,
  Sparkles,
  User,
} from 'lucide-react';
import { ArchiveProvider, useArchive } from './context/ArchiveContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SplashScreen } from './components/SplashScreen';
import { EvidenceViewerModal } from './components/EvidenceViewerModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomeView } from './views/HomeView';
import { CryptidsView } from './views/CryptidsView';
import { DossierView } from './views/DossierView';
import { SightingsView } from './views/SightingsView';
import { ArchivesView } from './views/ArchivesView';
import { ProfileView } from './views/ProfileView';
import { ArchivistView } from './views/ArchivistView';
import { ReportSightingView } from './views/ReportSightingView';
import { NearbyView } from './views/NearbyView';
import { TimelineView } from './views/TimelineView';
import { GalleryView } from './views/GalleryView';
import { AdminView } from './views/AdminView';
import { ASSETS } from './data/assets';
import { AppTab, ArchiveItem, SecondaryView } from './types';

const SPLASH_SESSION_KEY = 'cryptid_archives_splash_seen';

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: typeof Compass;
}> = [
  { id: 'home', label: 'Home', mobileLabel: 'HOME', icon: Compass },
  { id: 'cryptids', label: 'Cryptids', mobileLabel: 'CRYPTIDS', icon: BookOpen },
  { id: 'sightings', label: 'Sightings', mobileLabel: 'SIGHTINGS', icon: MapPin },
  { id: 'archives', label: 'Archives', mobileLabel: 'ARCHIVES', icon: Newspaper },
  { id: 'profile', label: 'Profile', mobileLabel: 'PROFILE', icon: User },
];

function parseAppHash(hash: string): { tab: AppTab; secondary: SecondaryView } {
  const clean = hash.replace(/^#\/?/, '').split('?')[0].replace(/\/+$/, '');
  const parts = clean ? clean.split('/') : [];
  const head = parts[0] || '';
  const arg = parts[1] ? decodeURIComponent(parts[1]) : '';

  if (head === 'dossier' && arg) {
    return { tab: 'cryptids', secondary: { type: 'dossier', cryptidId: arg } };
  }
  if (head === 'archivist') return { tab: 'home', secondary: { type: 'archivist' } };
  if (head === 'report') return { tab: 'sightings', secondary: { type: 'report', prefillCryptidId: arg || undefined } };
  if (head === 'nearby') return { tab: 'sightings', secondary: { type: 'nearby' } };
  if (head === 'timeline') return { tab: 'archives', secondary: { type: 'timeline', cryptidId: arg || undefined } };
  if (head === 'gallery') return { tab: 'archives', secondary: { type: 'gallery' } };
  if (head === 'admin') return { tab: 'profile', secondary: { type: 'admin' } };

  if (head === 'cryptids' || head === 'sightings' || head === 'archives' || head === 'profile' || head === 'home') {
    return { tab: head, secondary: { type: 'none' } };
  }
  return { tab: 'home', secondary: { type: 'none' } };
}

function buildAppHash(tab: AppTab, secondary: SecondaryView): string {
  switch (secondary.type) {
    case 'dossier':
      return `#/dossier/${encodeURIComponent(secondary.cryptidId)}`;
    case 'archivist':
      return '#/archivist';
    case 'report':
      return secondary.prefillCryptidId ? `#/report/${encodeURIComponent(secondary.prefillCryptidId)}` : '#/report';
    case 'nearby':
      return '#/nearby';
    case 'timeline':
      return secondary.cryptidId ? `#/timeline/${encodeURIComponent(secondary.cryptidId)}` : '#/timeline';
    case 'gallery':
      return '#/gallery';
    case 'admin':
      return '#/admin';
    case 'none':
    default:
      return tab === 'home' ? '#/' : `#/${tab}`;
  }
}

function AppShell() {
  const { settings, recordCryptidVisit } = useArchive();
  const initialRoute = parseAppHash(typeof window !== 'undefined' ? window.location.hash : '');
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [activeTab, setActiveTab] = useState<AppTab>(initialRoute.tab);
  const [secondaryView, setSecondaryView] = useState<SecondaryView>(initialRoute.secondary);
  const [, setViewHistory] = useState<SecondaryView[]>([]);
  const [inspectedArchive, setInspectedArchive] = useState<ArchiveItem | null>(null);

  useEffect(() => {
    const desiredHash = buildAppHash(activeTab, secondaryView);
    if (window.location.hash !== desiredHash) {
      window.history.replaceState(null, '', desiredHash);
    }
  }, [activeTab, secondaryView]);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseAppHash(window.location.hash);
      setActiveTab(next.tab);
      setSecondaryView(next.secondary);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleNavigateTab = useCallback(
    (tab: AppTab) => {
      setActiveTab(tab);
      setSecondaryView({ type: 'none' });
      setViewHistory([]);
      scrollToTop();
    },
    [scrollToTop],
  );

  const handleOpenSecondary = useCallback(
    (next: SecondaryView) => {
      if (next.type === 'none') {
        setSecondaryView({ type: 'none' });
        setViewHistory([]);
        scrollToTop();
        return;
      }
      if (next.type === 'dossier') {
        recordCryptidVisit(next.cryptidId);
      }
      setViewHistory((prev) =>
        secondaryView.type !== 'none' ? [...prev.slice(-8), secondaryView] : prev,
      );
      setSecondaryView(next);
      scrollToTop();
    },
    [recordCryptidVisit, scrollToTop, secondaryView],
  );

  const handleBack = useCallback(() => {
    setViewHistory((prev) => {
      if (prev.length === 0) {
        setSecondaryView({ type: 'none' });
        return prev;
      }
      const previousView = prev[prev.length - 1];
      setSecondaryView(previousView);
      return prev.slice(0, -1);
    });
    scrollToTop();
  }, [scrollToTop]);

  const handleOpenArchive = useCallback((item: ArchiveItem) => {
    setInspectedArchive(item);
  }, []);

  const handleOpenCryptidFromModal = useCallback(
    (cryptidId: string) => {
      setInspectedArchive(null);
      handleOpenSecondary({ type: 'dossier', cryptidId });
    },
    [handleOpenSecondary],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && inspectedArchive) {
        setInspectedArchive(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedArchive]);

  const renderMainContent = () => {
    switch (secondaryView.type) {
      case 'dossier':
        return (
          <DossierView
            cryptidId={secondaryView.cryptidId}
            initialTab={secondaryView.initialTab}
            onBack={handleBack}
            onOpenSecondary={handleOpenSecondary}
            onOpenArchive={handleOpenArchive}
          />
        );
      case 'archivist':
        return (
          <ArchivistView
            seedQuery={secondaryView.seedQuery}
            onBack={handleBack}
          />
        );
      case 'report':
        return (
          <ReportSightingView
            prefillCryptidId={secondaryView.prefillCryptidId}
            onBack={handleBack}
          />
        );
      case 'nearby':
        return (
          <NearbyView
            onBack={handleBack}
            onOpenSecondary={handleOpenSecondary}
          />
        );
      case 'timeline':
        return (
          <TimelineView
            initialCryptidId={secondaryView.cryptidId}
            onBack={handleBack}
            onOpenSecondary={handleOpenSecondary}
            onOpenArchive={handleOpenArchive}
          />
        );
      case 'gallery':
        return (
          <GalleryView
            onBack={handleBack}
            onOpenArchive={handleOpenArchive}
          />
        );
      case 'admin':
        return <AdminView onBack={handleBack} />;
      case 'none':
      default:
        break;
    }

    switch (activeTab) {
      case 'cryptids':
        return <CryptidsView onOpenSecondary={handleOpenSecondary} />;
      case 'sightings':
        return <SightingsView onOpenSecondary={handleOpenSecondary} />;
      case 'archives':
        return <ArchivesView onOpenArchive={handleOpenArchive} />;
      case 'profile':
        return <ProfileView onOpenSecondary={handleOpenSecondary} />;
      case 'home':
      default:
        return (
          <HomeView
            onNavigateTab={handleNavigateTab}
            onOpenSecondary={handleOpenSecondary}
            onOpenArchive={handleOpenArchive}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#080B0A] text-[#E1E4DF] antialiased selection:bg-[#63C77B]/30 selection:text-[#E1E4DF]">
      <div className="archive-grain" aria-hidden="true" />

      {showSplash && (
        <SplashScreen
          onComplete={handleSplashComplete}
          reducedMotion={settings.reducedMotion}
        />
      )}

      {/* Desktop Top Navigation Bar */}
      <header className="sticky top-0 z-30 hidden h-16 border-b border-[#C6B89C]/15 bg-[#080B0A]/92 backdrop-blur-md lg:block">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => handleNavigateTab('home')}
            className="flex shrink-0 items-center gap-3 whitespace-nowrap text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#63C77B]/50"
          >
            <img
              src={ASSETS.insigniaSeal}
              alt="Cryptid Archives insignia"
              className="h-9 w-9 shrink-0 rounded-full border border-[#C6B89C]/30 object-cover"
            />
            <span className="font-display text-xl font-semibold tracking-wider text-[#E1E4DF]">
              Cryptid Archives
            </span>
          </button>

          <nav aria-label="Primary navigation" className="flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const isActive = secondaryView.type === 'none' && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateTab(item.id)}
                  className={`relative whitespace-nowrap py-1 text-sm font-medium tracking-wide transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#63C77B]/50 ${
                    isActive
                      ? 'text-[#E1E4DF]'
                      : 'text-[#9BA39D] hover:text-[#E1E4DF]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#63C77B]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => handleOpenSecondary({ type: 'archivist' })}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded border border-[#63C77B]/50 bg-[#101C16] px-4 py-2 text-xs font-medium uppercase tracking-widest text-[#63C77B] transition-colors hover:border-[#63C77B] hover:bg-[#63C77B]/12 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#63C77B]/50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              The Archivist
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar */}
      <header className="sticky top-0 z-30 flex min-h-14 items-center justify-between gap-2 border-b border-[#C6B89C]/15 bg-[#080B0A]/94 px-4 pt-safe backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => handleNavigateTab('home')}
          className="flex min-w-0 items-center gap-2.5 text-left focus:outline-none py-2"
        >
          <img
            src={ASSETS.insigniaSeal}
            alt="Cryptid Archives insignia"
            className="h-8 w-8 shrink-0 rounded-full border border-[#C6B89C]/30 object-cover"
          />
          <span className="truncate font-display text-lg font-semibold tracking-wide text-[#E1E4DF]">
            Cryptid Archives
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => handleOpenSecondary({ type: 'archivist' })}
            aria-label="Open The Archivist research assistant"
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded border px-2.5 text-[11px] font-medium uppercase tracking-wider transition-colors ${
              secondaryView.type === 'archivist'
                ? 'border-[#63C77B] bg-[#63C77B]/15 text-[#63C77B]'
                : 'border-[#C6B89C]/25 bg-[#101C16] text-[#E1E4DF]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#63C77B]" aria-hidden="true" />
            <span>Archivist</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto min-h-[calc(100vh-8rem)] max-w-7xl px-4 pb-24 pt-5 sm:px-6 lg:min-h-[calc(100vh-4rem)] lg:pb-14 lg:pt-8">
        {renderMainContent()}
      </main>

      {/* Desktop Minimal Footer */}
      <footer className="hidden border-t border-[#C6B89C]/10 bg-[#080B0A] lg:block">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[#9BA39D]">
          <p className="font-mono tracking-wider text-[#C6B89C]/80">
            CRYPTID ARCHIVES: THE UNEXPLAINED FILES — Every legend leaves a trail.
          </p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => handleOpenSecondary({ type: 'timeline' })}
              className="transition-colors hover:text-[#E1E4DF]"
            >
              Timeline
            </button>
            <button
              type="button"
              onClick={() => handleOpenSecondary({ type: 'gallery' })}
              className="transition-colors hover:text-[#E1E4DF]"
            >
              Evidence Gallery
            </button>
            <button
              type="button"
              onClick={() => handleOpenSecondary({ type: 'nearby' })}
              className="transition-colors hover:text-[#E1E4DF]"
            >
              Nearby Reports
            </button>
            <button
              type="button"
              onClick={() => handleOpenSecondary({ type: 'report' })}
              className="transition-colors hover:text-[#63C77B]"
            >
              Report Sighting
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Persistent Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[#C6B89C]/15 bg-[#080B0A]/96 backdrop-blur-md pb-safe lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = secondaryView.type === 'none' && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigateTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 px-1 transition-colors focus:outline-none focus-visible:bg-[#101C16] ${
                isActive ? 'text-[#63C77B]' : 'text-[#9BA39D] active:text-[#E1E4DF]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 top-0 h-[2px] bg-[#63C77B]"
                />
              )}
              <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.1 : 1.7} aria-hidden="true" />
              <span className="font-mono text-[10px] font-medium tracking-wider">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Offline Status Indicator */}
      <OfflineIndicator />

      {/* Non-Destructive Evidence Viewer Modal */}
      {inspectedArchive && (
        <EvidenceViewerModal
          item={inspectedArchive}
          onClose={() => setInspectedArchive(null)}
          onOpenCryptid={handleOpenCryptidFromModal}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ArchiveProvider>
        <AppShell />
      </ArchiveProvider>
    </ErrorBoundary>
  );
}
