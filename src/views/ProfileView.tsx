import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  FolderPlus,
  LogIn,
  LogOut,
  Save,
  Shield,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useArchive } from '../context/ArchiveContext';
import { getCryptidById } from '../data/cryptids';
import { ARCHIVE_ITEMS } from '../data/archives';
import { SecondaryView } from '../types';
import { processAvatarImage } from '../lib/imageUpload';
import { NARRATOR_VOICES, NarratorVoice } from '../lib/ttsPlayer';

interface ProfileViewProps {
  onOpenSecondary: (view: SecondaryView) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({ onOpenSecondary }) => {
  const {
    user,
    isAdmin,
    settings,
    savedCryptidIds,
    savedArchiveIds,
    followedCryptidIds,
    collections,
    mySubmissions,
    adminConfig,
    authError,
    displayName,
    avatarUrl,
    narratorVoice,
    setNarratorVoice,
    updateProfileIdentity,
    signInWithGoogle,
    signOutUser,
    deleteAccount,
    updateSettings,
    createCollection,
    deleteCollection,
  } = useArchive();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [nameDraft, setNameDraft] = useState(displayName);
  const [identityStatus, setIdentityStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [savingIdentity, setSavingIdentity] = useState(false);

  const [newColTitle, setNewColTitle] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setNameDraft(displayName);
  }, [displayName]);

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSavingIdentity(true);
    setIdentityStatus(null);
    try {
      const dataUrl = await processAvatarImage(file);
      await updateProfileIdentity({ photoURL: dataUrl });
      setIdentityStatus({
        text: user ? 'Profile photo updated and synced.' : 'Profile photo saved locally on this device.',
      });
    } catch (err) {
      setIdentityStatus({
        text: err instanceof Error ? err.message : 'Could not update profile photo.',
        error: true,
      });
    } finally {
      setSavingIdentity(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setSavingIdentity(true);
    setIdentityStatus(null);
    try {
      await updateProfileIdentity({ photoURL: '' });
      setIdentityStatus({ text: 'Custom profile photo removed.' });
    } catch (err) {
      setIdentityStatus({
        text: err instanceof Error ? err.message : 'Could not remove photo.',
        error: true,
      });
    } finally {
      setSavingIdentity(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIdentity(true);
    setIdentityStatus(null);
    try {
      await updateProfileIdentity({ displayName: nameDraft });
      setIdentityStatus({
        text: user ? 'Username saved and synced.' : 'Username saved locally on this device.',
      });
    } catch (err) {
      setIdentityStatus({
        text: err instanceof Error ? err.message : 'Could not update username.',
        error: true,
      });
    } finally {
      setSavingIdentity(false);
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColTitle.trim()) return;
    await createCollection(newColTitle, newColDesc);
    setNewColTitle('');
    setNewColDesc('');
    setStatusMsg('Collection created.');
    window.setTimeout(() => setStatusMsg(''), 2000);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      <header className="border-b border-[#C6B89C]/15 pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-[#C6B89C]/35 bg-[#101C16] flex items-center justify-center">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <UserIcon className="h-7 w-7 text-[#C6B89C]/70" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1">
            <p className="font-mono-archive text-[11px] tracking-[0.2em] text-[#C6B89C]">
              RESEARCHER PROFILE
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#E1E4DF]">
              {displayName}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onOpenSecondary({ type: 'admin' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#C6B89C] text-[#080B0A] rounded hover:opacity-90 transition-opacity"
            >
              <Shield className="h-3.5 w-3.5" />
              Admin Console
            </button>
          )}
          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs border border-[#C6B89C]/25 text-[#E1E4DF] rounded hover:bg-[#1B211F]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c]"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In with Google
            </button>
          )}
        </div>
      </header>

      {authError && (
        <div className="rounded border border-[#963C3C]/50 bg-[#963C3C]/10 px-4 py-3 text-xs text-[#E1E4DF]">
          {authError}
        </div>
      )}

      {/* Profile Identity Editor (Avatar Upload & Custom Username) */}
      <section className="rounded border border-[#C6B89C]/20 bg-[#101C16] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex items-center gap-4 shrink-0">
            <div className="relative h-20 w-20 overflow-hidden rounded-full border border-[#C6B89C]/35 bg-[#080B0A] flex items-center justify-center">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Profile preview"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserIcon className="h-8 w-8 text-[#C6B89C]/60" aria-hidden="true" />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleAvatarSelected(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={savingIdentity}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded border border-[#C6B89C]/30 bg-[#080B0A] px-3 py-1.5 text-xs text-[#E1E4DF] hover:border-[#63C77B] hover:text-[#63C77B] disabled:opacity-50 transition-colors"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Upload Photo
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  disabled={savingIdentity}
                  onClick={() => void handleRemoveAvatar()}
                  className="text-left text-[11px] text-[#9BA39D] hover:text-[#C86464] disabled:opacity-50"
                >
                  Remove photo
                </button>
              )}
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveName(e)} className="flex-1 space-y-2">
            <label htmlFor="profile-username" className="block font-mono-archive text-[10px] tracking-[0.16em] text-[#C6B89C]">
              DISPLAY NAME / USERNAME
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="profile-username"
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                minLength={2}
                maxLength={60}
                placeholder="Enter your researcher name"
                className="flex-1 rounded border border-[#C6B89C]/25 bg-[#080B0A] px-3 py-2 text-sm text-[#E1E4DF] placeholder:text-[#9BA39D]/70 focus:border-[#63C77B] focus:outline-none"
                required
              />
              <button
                type="submit"
                disabled={savingIdentity || nameDraft.trim().length < 2}
                className="inline-flex items-center justify-center gap-1.5 rounded bg-[#63C77B] px-4 py-2 text-xs font-medium text-[#080B0A] hover:bg-[#77d48c] disabled:opacity-45 transition-colors"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Name
              </button>
            </div>
            <p className="text-[11px] text-[#9BA39D]">
              JPG, PNG, or WebP images are cropped to a square and optimized automatically.{' '}
              {user ? 'Changes sync to your Google account profile.' : 'Sign in with Google to sync across devices.'}
            </p>
          </form>
        </div>

        {identityStatus && (
          <p className={`text-xs ${identityStatus.error ? 'text-[#C86464]' : 'text-[#63C77B]'}`}>
            {identityStatus.text}
          </p>
        )}
      </section>

      {!user && (
        <div className="rounded border border-[#C6B89C]/20 bg-[#101C16] p-5 text-sm text-[#9BA39D] leading-relaxed">
          You are browsing in Guest mode. All encyclopedia dossiers, historical archive records, and sighting maps are freely accessible. Sign in with Google to sync personal research collections, notes, profile identity, and sighting submissions across devices.
        </div>
      )}

      {/* Personal Research Collections */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl text-[#E1E4DF]">Personal Research Collections</h2>
        {user ? (
          <>
            <form
              onSubmit={handleCreateCollection}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 rounded border border-[#C6B89C]/15 bg-[#101C16] p-4"
            >
              <input
                type="text"
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                placeholder="Folder name (e.g., Appalachian Legends)"
                className="sm:col-span-4 rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-xs text-[#E1E4DF]"
                required
              />
              <input
                type="text"
                value={newColDesc}
                onChange={(e) => setNewColDesc(e.target.value)}
                placeholder="Short research note (optional)"
                className="sm:col-span-5 rounded border border-[#C6B89C]/20 bg-[#080B0A] px-3 py-2 text-xs text-[#E1E4DF]"
              />
              <button
                type="submit"
                className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#63C77B] text-[#080B0A] rounded hover:bg-[#77d48c]"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Create Folder
              </button>
              {statusMsg && <p className="sm:col-span-12 text-xs text-[#63C77B]">{statusMsg}</p>}
            </form>

            {collections.length === 0 ? (
              <p className="text-xs text-[#9BA39D]">No custom collections created yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {collections.map((col) => (
                  <div
                    key={col.id}
                    className="rounded border border-[#C6B89C]/15 bg-[#101C16] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-2xl text-[#E1E4DF]">{col.title}</h3>
                        {col.description && (
                          <p className="text-xs text-[#9BA39D]">{col.description}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteCollection(col.id)}
                        aria-label={`Delete collection ${col.title}`}
                        className="p-1 text-[#9BA39D] hover:text-[#963C3C]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="text-xs font-mono-archive text-[#C6B89C]">
                      {col.itemIds.length} saved case file{col.itemIds.length === 1 ? '' : 's'}
                    </div>
                    {col.itemIds.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {col.itemIds.map((cid) => {
                          const c = getCryptidById(cid);
                          return c ? (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: cid })}
                              className="text-xs text-[#63C77B] hover:underline"
                            >
                              {c.name}
                            </button>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-[#9BA39D]">Sign in to create synced investigation folders.</p>
        )}
      </section>

      {/* Saved Bookmarks & Followed Cryptids */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-[#C6B89C]/15 pt-6">
        <div className="space-y-3">
          <h2 className="font-display text-2xl text-[#E1E4DF]">Bookmarked Case Files ({savedCryptidIds.length})</h2>
          {savedCryptidIds.length === 0 ? (
            <p className="text-xs text-[#9BA39D]">No cryptids bookmarked yet.</p>
          ) : (
            <div className="divide-y divide-[#C6B89C]/10">
              {savedCryptidIds.map((id) => {
                const c = getCryptidById(id);
                return c ? (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onOpenSecondary({ type: 'dossier', cryptidId: id })}
                    className="w-full py-2.5 flex items-center justify-between text-left hover:text-[#63C77B]"
                  >
                    <span className="text-sm text-[#E1E4DF]">{c.name}</span>
                    <Bookmark className="h-3.5 w-3.5 fill-[#63C77B] text-[#63C77B]" />
                  </button>
                ) : null;
              })}
            </div>
          )}
        </div>
        <div className="space-y-3">
          <h2 className="font-display text-2xl text-[#E1E4DF]">Saved Archive Docs ({savedArchiveIds.length})</h2>
          {savedArchiveIds.length === 0 ? (
            <p className="text-xs text-[#9BA39D]">No historical records saved yet.</p>
          ) : (
            <div className="divide-y divide-[#C6B89C]/10">
              {savedArchiveIds.map((id) => {
                const a = ARCHIVE_ITEMS.find((x) => x.id === id);
                return a ? (
                  <div key={id} className="py-2.5 text-sm text-[#E1E4DF]">
                    {a.title} <span className="text-xs text-[#9BA39D]">· {a.publicationDate}</span>
                  </div>
                ) : null;
              })}
            </div>
          )}
        </div>
      </section>

      {/* Followed & Submitted */}
      {user && (
        <section className="space-y-4 border-t border-[#C6B89C]/15 pt-6">
          <h2 className="font-display text-2xl text-[#E1E4DF]">
            My Sighting Submissions ({mySubmissions.length})
          </h2>
          {mySubmissions.length === 0 ? (
            <p className="text-xs text-[#9BA39D]">You have not submitted any field sighting reports.</p>
          ) : (
            <div className="divide-y divide-[#C6B89C]/10 border-y border-[#C6B89C]/10">
              {mySubmissions.map((s) => (
                <div key={s.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="text-sm text-[#E1E4DF] font-medium">{s.cryptidName}</div>
                    <div className="text-[#9BA39D]">
                      {s.encounterDate} · {s.approximateLocation}, {s.country}
                    </div>
                  </div>
                  <span className="font-mono-archive text-[#C6B89C]">
                    {s.status.replace('_', ' ').toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="text-xs text-[#9BA39D]">
            Followed investigations: {followedCryptidIds.length}
          </div>
        </section>
      )}

      {/* Accessibility, Reading & Notification Settings */}
      <section className="space-y-5 border-t border-[#C6B89C]/15 pt-6">
        <h2 className="font-display text-2xl text-[#E1E4DF]">Reading, Accessibility &amp; Notifications</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <label className="flex items-center justify-between rounded border border-[#C6B89C]/12 bg-[#101C16] p-4 cursor-pointer">
            <span>High-contrast reading mode</span>
            <input
              type="checkbox"
              checked={settings.highContrast}
              onChange={(e) => void updateSettings({ highContrast: e.target.checked })}
              className="h-4 w-4 accent-[#63C77B]"
            />
          </label>
          <label className="flex items-center justify-between rounded border border-[#C6B89C]/12 bg-[#101C16] p-4 cursor-pointer">
            <span>Reduced animations</span>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => void updateSettings({ reducedMotion: e.target.checked })}
              className="h-4 w-4 accent-[#63C77B]"
            />
          </label>
          <label className="flex items-center justify-between rounded border border-[#C6B89C]/12 bg-[#101C16] p-4 cursor-pointer">
            <span>Subtle archival film grain</span>
            <input
              type="checkbox"
              checked={settings.showTextures}
              onChange={(e) => void updateSettings({ showTextures: e.target.checked })}
              className="h-4 w-4 accent-[#63C77B]"
            />
          </label>
          <div className="flex items-center justify-between rounded border border-[#C6B89C]/12 bg-[#101C16] p-4">
            <span>Document text size</span>
            <select
              value={settings.textScale}
              onChange={(e) => void updateSettings({ textScale: e.target.value as 'normal' | 'large' | 'xl' })}
              className="rounded border border-[#C6B89C]/20 bg-[#080B0A] px-2.5 py-1 text-xs text-[#E1E4DF]"
            >
              <option value="normal">Standard</option>
              <option value="large">Large</option>
              <option value="xl">Extra Large</option>
            </select>
          </div>
          <div className="flex items-center justify-between rounded border border-[#C6B89C]/12 bg-[#101C16] p-4 md:col-span-2">
            <div>
              <div>AI Narrator voice</div>
              <div className="text-[11px] text-[#9BA39D]">
                Used when clicking Speak on case files and Archivist answers
              </div>
            </div>
            <select
              value={narratorVoice}
              onChange={(e) => setNarratorVoice(e.target.value as NarratorVoice)}
              className="rounded border border-[#C6B89C]/20 bg-[#080B0A] px-2.5 py-1.5 text-xs text-[#E1E4DF]"
            >
              {NARRATOR_VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.description}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            ['notifDaily', 'Cryptid of the Day'],
            ['notifDocuments', 'Newly added documents'],
            ['notifSightings', 'Published sightings'],
            ['notifUpdates', 'Case file updates'],
            ['notifSubmissions', 'Submission status updates'],
          ].map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between rounded border border-[#C6B89C]/12 bg-[#101C16] px-4 py-3 cursor-pointer"
            >
              <span className="text-[#E1E4DF]">{label}</span>
              <input
                type="checkbox"
                checked={Boolean(settings[key as keyof typeof settings])}
                onChange={(e) => void updateSettings({ [key]: e.target.checked })}
                className="h-4 w-4 accent-[#63C77B]"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Optional Future Membership Status (No fake checkout!) */}
      <section className="rounded border border-[#C6B89C]/20 bg-[#101C16] p-5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl text-[#E1E4DF]">Archivist Access</h2>
          <span className="font-mono-archive text-[10px] tracking-[0.14em] text-[#C6B89C]">
            {adminConfig.archivistAccessEnabled ? 'CONFIGURED' : 'CURRENTLY FREE & OPEN'}
          </span>
        </div>
        <p className="text-xs text-[#9BA39D] leading-relaxed">
          All core dossiers, historical archive metadata, and sightings maps are free. Billing for optional future features (exportable dossiers, extended AI queries, expanded offline packs) remains disabled until App Store and Google Play billing are configured.
        </p>
      </section>

      {/* Account Deletion & Legal Attribution */}
      <section className="border-t border-[#C6B89C]/15 pt-6 space-y-4 text-xs text-[#9BA39D]">
        <p>
          Historical references attribute original holding repositories including the Library of Congress, National Library of Australia (Trove), Smithsonian Institution, Royal Society Publishing, NFSA Australia, and Wikimedia Commons. Generated creature portraits are labeled <span className="text-[#C6B89C]">AI Visual Reconstruction</span> and are never presented as historical evidence.
        </p>
        {user && (
          <div>
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="text-[#C86464] hover:underline"
              >
                Delete my account and synced data
              </button>
            ) : (
              <div className="inline-flex flex-wrap items-center gap-3 rounded border border-[#963C3C]/40 bg-[#963C3C]/10 p-3">
                <span className="text-[#E1E4DF]">Permanently delete your profile, collections, and notes?</span>
                <button
                  type="button"
                  onClick={() => void deleteAccount()}
                  className="px-3 py-1 bg-[#963C3C] text-[#E1E4DF] rounded font-medium"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1 text-[#9BA39D]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
