import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  deleteUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {
  AdminConfigDoc,
  ResearchCollectionDoc,
  ResearchNoteDoc,
  SightingRecord,
  SubmissionDoc,
  UserProfileDoc,
  UserSettings,
} from '../types';
import { updateProfile } from 'firebase/auth';
import { HISTORICAL_SIGHTINGS } from '../data/sightings';
import { NarratorVoice } from '../lib/ttsPlayer';

const LOCAL_PREFS_KEY = 'cryptid_archives_prefs_v1';
const LOCAL_SAVED_KEY = 'cryptid_archives_saved_v1';
const LOCAL_RECENT_KEY = 'cryptid_archives_recent_v1';
const LOCAL_VOICE_KEY = 'cryptid_archives_voice_v1';
const LOCAL_IDENTITY_KEY = 'cryptid_archives_identity_v1';

const DEFAULT_SETTINGS: UserSettings = {
  highContrast: false,
  textScale: 'normal',
  showTextures: true,
  reducedMotion: false,
  notifDaily: true,
  notifDocuments: true,
  notifSightings: true,
  notifUpdates: true,
  notifSubmissions: true,
};

interface ArchiveContextValue {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  profile: UserProfileDoc | null;
  settings: UserSettings;
  savedCryptidIds: string[];
  savedArchiveIds: string[];
  followedCryptidIds: string[];
  recentCryptidIds: string[];
  collections: ResearchCollectionDoc[];
  notes: ResearchNoteDoc[];
  mySubmissions: SubmissionDoc[];
  approvedCommunitySightings: SightingRecord[];
  allSightings: SightingRecord[];
  adminConfig: AdminConfigDoc;
  authError: string | null;
  displayName: string;
  avatarUrl: string;
  narratorVoice: NarratorVoice;
  setNarratorVoice: (voice: NarratorVoice) => void;
  updateProfileIdentity: (patch: { displayName?: string; photoURL?: string }) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  toggleSaveCryptid: (id: string) => Promise<void>;
  toggleSaveArchive: (id: string) => Promise<void>;
  toggleFollowCryptid: (id: string) => Promise<void>;
  recordCryptidVisit: (id: string) => void;
  createCollection: (title: string, description?: string) => Promise<void>;
  toggleItemInCollection: (collectionId: string, itemId: string) => Promise<void>;
  deleteCollection: (collectionId: string) => Promise<void>;
  saveNote: (targetType: 'cryptid' | 'archive' | 'sighting', targetId: string, content: string) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  submitSighting: (payload: Omit<SubmissionDoc, 'id' | 'ownerId' | 'status' | 'moderatorNote'>) => Promise<void>;
  submitCorrection: (targetType: 'cryptid' | 'archive' | 'sighting' | 'source', targetId: string, issueType: 'factual_correction' | 'broken_link' | 'licensing' | 'removal' | 'other', details: string) => Promise<void>;
  refreshCommunitySightings: () => Promise<void>;
  refreshAdminConfig: () => Promise<void>;
  refreshUserData: () => Promise<void>;
}

const ArchiveContext = createContext<ArchiveContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const ArchiveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const userRef = useRef<User | null>(user);
  const profileRef = useRef<UserProfileDoc | null>(profile);

  useEffect(() => {
    userRef.current = user;
    profileRef.current = profile;
  }, [user, profile]);

  const [localSettings, setLocalSettings] = useState<UserSettings>(() =>
    readLocalJson<UserSettings>(LOCAL_PREFS_KEY, DEFAULT_SETTINGS),
  );
  const [localSaved, setLocalSaved] = useState<{ cryptids: string[]; archives: string[]; followed: string[] }>(() =>
    readLocalJson(LOCAL_SAVED_KEY, { cryptids: [], archives: [], followed: [] }),
  );
  const [localRecent, setLocalRecent] = useState<string[]>(() =>
    readLocalJson<string[]>(LOCAL_RECENT_KEY, ['bigfoot-sasquatch', 'mothman', 'loch-ness-monster']),
  );
  const [narratorVoice, setNarratorVoiceState] = useState<NarratorVoice>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_VOICE_KEY);
      if (saved === 'Charon' || saved === 'Kore' || saved === 'Fenrir' || saved === 'Zephyr' || saved === 'Puck') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'Charon';
  });
  const [localIdentity, setLocalIdentity] = useState<{ displayName: string; photoURL: string }>(() =>
    readLocalJson(LOCAL_IDENTITY_KEY, { displayName: '', photoURL: '' }),
  );

  const [collections, setCollections] = useState<ResearchCollectionDoc[]>([]);
  const [notes, setNotes] = useState<ResearchNoteDoc[]>([]);
  const [mySubmissions, setMySubmissions] = useState<SubmissionDoc[]>([]);
  const [approvedCommunitySightings, setApprovedCommunitySightings] = useState<SightingRecord[]>([]);
  const [adminConfig, setAdminConfig] = useState<AdminConfigDoc>({
    featuredCryptidId: 'mothman',
    dailyAiLimit: 40,
    archivistAccessEnabled: false,
    broadcastMessage: '',
  });

  const isAdmin = useMemo(() => {
    return Boolean(
      user &&
        user.emailVerified &&
        user.email &&
        user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
    );
  }, [user]);

  const effectiveSettings = useMemo<UserSettings>(() => {
    if (profile) {
      return {
        highContrast: profile.highContrast,
        textScale: profile.textScale,
        showTextures: profile.showTextures,
        reducedMotion: profile.reducedMotion,
        notifDaily: profile.notifDaily,
        notifDocuments: profile.notifDocuments,
        notifSightings: profile.notifSightings,
        notifUpdates: profile.notifUpdates,
        notifSubmissions: profile.notifSubmissions,
      };
    }
    return localSettings;
  }, [profile, localSettings]);

  // Apply accessibility classes globally to documentElement & body
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('high-contrast', effectiveSettings.highContrast);
    html.classList.toggle('text-large', effectiveSettings.textScale === 'large');
    html.classList.toggle('text-xl', effectiveSettings.textScale === 'xl');
    html.classList.toggle('reduced-motion', effectiveSettings.reducedMotion);
    document.body.classList.toggle('no-textures', !effectiveSettings.showTextures);
  }, [effectiveSettings]);

  const refreshAdminConfig = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'admin_config', 'global'));
      if (snap.exists()) {
        const data = snap.data();
        setAdminConfig({
          featuredCryptidId: String(data.featuredCryptidId || 'mothman'),
          dailyAiLimit: Number(data.dailyAiLimit || 40),
          archivistAccessEnabled: Boolean(data.archivistAccessEnabled),
          broadcastMessage: typeof data.broadcastMessage === 'string' ? data.broadcastMessage : '',
        });
      }
    } catch {
      // Guest config fallback stays active if doc does not yet exist
    }
  }, []);

  const refreshCommunitySightings = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'submissions'),
        where('status', '==', 'approved'),
        limit(50),
      );
      const snap = await getDocs(q);
      const mapped: SightingRecord[] = snap.docs.map((d) => {
        const data = d.data();
        const yearNum = Number(String(data.encounterDate || '2026').slice(0, 4)) || 2026;
        const decade = `${Math.floor(yearNum / 10) * 10}s`;
        return {
          id: `comm-${d.id}`,
          cryptidId: String(data.cryptidId || 'bigfoot-sasquatch'),
          cryptidName: String(data.cryptidName || 'Unidentified'),
          date: String(data.encounterDate || ''),
          year: yearNum,
          decade,
          monthDay: typeof data.encounterDate === 'string' && data.encounterDate.length >= 10
            ? data.encounterDate.slice(5, 10)
            : undefined,
          country: String(data.country || 'Unknown'),
          regionState: String(data.regionState || ''),
          locationLabel: `${String(data.approximateLocation || 'Approximate region')} (Community Report · Unverified)`,
          lat: typeof data.lat === 'number' ? data.lat : 39.8,
          lng: typeof data.lng === 'number' ? data.lng : -98.5,
          approximateLocation: true,
          classification: 'Under review',
          evidenceType: data.evidenceNotes ? 'Community report with notes' : 'Community eyewitness report',
          reportOrigin: 'community',
          summary: String(data.encounterSummary || ''),
          witnessAttribution: data.anonymous
            ? 'Anonymous Contributor'
            : String(data.publicDisplayName || 'Registered Researcher'),
          sourceTitle: 'Community Submission (Unverified)',
          sourceUrl: '',
        };
      });
      setApprovedCommunitySightings(mapped);
    } catch {
      // Public approved query silently returns empty on permission/offline issues
    }
  }, []);

  const loadUserRecords = useCallback(async (u: User) => {
    // Profile
    const userPath = `users/${u.uid}`;
    try {
      const userRef = doc(db, 'users', u.uid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const d = snap.data();
        setProfile({
          uid: u.uid,
          email: d.email,
          displayName: d.displayName || u.displayName || 'Field Researcher',
          photoURL: d.photoURL || u.photoURL || '',
          membershipTier: d.membershipTier || 'free',
          savedCryptidIds: Array.isArray(d.savedCryptidIds) ? d.savedCryptidIds : [],
          savedArchiveIds: Array.isArray(d.savedArchiveIds) ? d.savedArchiveIds : [],
          followedCryptidIds: Array.isArray(d.followedCryptidIds) ? d.followedCryptidIds : [],
          recentCryptidIds: Array.isArray(d.recentCryptidIds) ? d.recentCryptidIds : [],
          highContrast: Boolean(d.highContrast),
          textScale: d.textScale === 'large' || d.textScale === 'xl' ? d.textScale : 'normal',
          showTextures: d.showTextures !== false,
          reducedMotion: Boolean(d.reducedMotion),
          notifDaily: d.notifDaily !== false,
          notifDocuments: d.notifDocuments !== false,
          notifSightings: d.notifSightings !== false,
          notifUpdates: d.notifUpdates !== false,
          notifSubmissions: d.notifSubmissions !== false,
        });
      } else {
        const seedProfile: UserProfileDoc = {
          uid: u.uid,
          email: u.email || '',
          displayName: (u.displayName || 'Field Researcher').slice(0, 100),
          photoURL: (u.photoURL || '').slice(0, 500),
          membershipTier: 'free',
          savedCryptidIds: [],
          savedArchiveIds: [],
          followedCryptidIds: [],
          recentCryptidIds: [],
          ...DEFAULT_SETTINGS,
        };
        await setDoc(userRef, {
          ...seedProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setProfile(seedProfile);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, userPath);
    }

    // Collections
    try {
      const colQ = query(collection(db, 'collections'), where('ownerId', '==', u.uid), limit(50));
      const colSnap = await getDocs(colQ);
      setCollections(
        colSnap.docs.map((d) => ({
          id: d.id,
          ownerId: String(d.data().ownerId),
          title: String(d.data().title),
          description: typeof d.data().description === 'string' ? d.data().description : '',
          itemIds: Array.isArray(d.data().itemIds) ? d.data().itemIds : [],
        })),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'collections');
    }

    // Notes
    try {
      const noteQ = query(collection(db, 'notes'), where('ownerId', '==', u.uid), limit(100));
      const noteSnap = await getDocs(noteQ);
      setNotes(
        noteSnap.docs.map((d) => ({
          id: d.id,
          ownerId: String(d.data().ownerId),
          targetType: d.data().targetType,
          targetId: String(d.data().targetId),
          content: String(d.data().content),
        })),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'notes');
    }

    // Own submissions
    try {
      const subQ = query(collection(db, 'submissions'), where('ownerId', '==', u.uid), limit(50));
      const subSnap = await getDocs(subQ);
      setMySubmissions(
        subSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SubmissionDoc, 'id'>),
        })),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'submissions');
    }
  }, []);

  useEffect(() => {
    void refreshAdminConfig();
    void refreshCommunitySightings();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (nextUser) {
        try {
          await loadUserRecords(nextUser);
        } catch (err) {
          console.error('Failed to hydrate user archive records:', err);
        }
      } else {
        setProfile(null);
        setCollections([]);
        setNotes([]);
        setMySubmissions([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserRecords, refreshAdminConfig, refreshCommunitySightings]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;
    try {
      // Remove owned notes & collections before profile & auth user
      for (const n of notes) {
        await deleteDoc(doc(db, 'notes', n.id));
      }
      for (const c of collections) {
        await deleteDoc(doc(db, 'collections', c.id));
      }
      await deleteDoc(doc(db, 'users', uid));
      await deleteUser(auth.currentUser);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Re-authentication required to delete account.';
      setAuthError(msg);
      throw err;
    }
  }, [notes, collections]);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      if (user && profile) {
        const next: UserProfileDoc = { ...profile, ...patch };
        setProfile(next);
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      } else {
        const next = { ...localSettings, ...patch };
        setLocalSettings(next);
        localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(next));
      }
    },
    [user, profile, localSettings],
  );

  const setNarratorVoice = useCallback((voice: NarratorVoice) => {
    setNarratorVoiceState(voice);
    try {
      localStorage.setItem(LOCAL_VOICE_KEY, voice);
    } catch {
      // ignore storage errors
    }
  }, []);

  const updateProfileIdentity = useCallback(
    async (patch: { displayName?: string; photoURL?: string }) => {
      const cleanName =
        typeof patch.displayName === 'string'
          ? patch.displayName.trim().slice(0, 100)
          : undefined;
      const cleanPhoto =
        typeof patch.photoURL === 'string' ? patch.photoURL.trim() : undefined;

      if (cleanName !== undefined && cleanName.length < 2) {
        throw new Error('Username must be at least 2 characters.');
      }

      if (user && profile) {
        const updatePayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
        const nextProfile: UserProfileDoc = { ...profile };
        if (cleanName !== undefined) {
          updatePayload.displayName = cleanName;
          nextProfile.displayName = cleanName;
        }
        if (cleanPhoto !== undefined) {
          updatePayload.photoURL = cleanPhoto;
          nextProfile.photoURL = cleanPhoto;
        }
        try {
          await updateDoc(doc(db, 'users', user.uid), updatePayload);
          setProfile(nextProfile);
          if (cleanName !== undefined) {
            await updateProfile(user, { displayName: cleanName }).catch(() => undefined);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      } else {
        const nextIdentity = {
          displayName: cleanName !== undefined ? cleanName : localIdentity.displayName,
          photoURL: cleanPhoto !== undefined ? cleanPhoto : localIdentity.photoURL,
        };
        setLocalIdentity(nextIdentity);
        try {
          localStorage.setItem(LOCAL_IDENTITY_KEY, JSON.stringify(nextIdentity));
        } catch {
          throw new Error('Could not save profile locally (browser storage full).');
        }
      }
    },
    [user, profile, localIdentity],
  );

  const toggleSaveCryptid = useCallback(
    async (id: string) => {
      if (user && profile) {
        const exists = profile.savedCryptidIds.includes(id);
        const nextIds = exists
          ? profile.savedCryptidIds.filter((x) => x !== id)
          : [id, ...profile.savedCryptidIds].slice(0, 200);
        setProfile({ ...profile, savedCryptidIds: nextIds });
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            savedCryptidIds: nextIds,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      } else {
        const exists = localSaved.cryptids.includes(id);
        const next = {
          ...localSaved,
          cryptids: exists ? localSaved.cryptids.filter((x) => x !== id) : [id, ...localSaved.cryptids],
        };
        setLocalSaved(next);
        localStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(next));
      }
    },
    [user, profile, localSaved],
  );

  const toggleSaveArchive = useCallback(
    async (id: string) => {
      if (user && profile) {
        const exists = profile.savedArchiveIds.includes(id);
        const nextIds = exists
          ? profile.savedArchiveIds.filter((x) => x !== id)
          : [id, ...profile.savedArchiveIds].slice(0, 200);
        setProfile({ ...profile, savedArchiveIds: nextIds });
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            savedArchiveIds: nextIds,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      } else {
        const exists = localSaved.archives.includes(id);
        const next = {
          ...localSaved,
          archives: exists ? localSaved.archives.filter((x) => x !== id) : [id, ...localSaved.archives],
        };
        setLocalSaved(next);
        localStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(next));
      }
    },
    [user, profile, localSaved],
  );

  const toggleFollowCryptid = useCallback(
    async (id: string) => {
      if (user && profile) {
        const exists = profile.followedCryptidIds.includes(id);
        const nextIds = exists
          ? profile.followedCryptidIds.filter((x) => x !== id)
          : [id, ...profile.followedCryptidIds].slice(0, 100);
        setProfile({ ...profile, followedCryptidIds: nextIds });
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            followedCryptidIds: nextIds,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      } else {
        const exists = localSaved.followed.includes(id);
        const next = {
          ...localSaved,
          followed: exists ? localSaved.followed.filter((x) => x !== id) : [id, ...localSaved.followed],
        };
        setLocalSaved(next);
        localStorage.setItem(LOCAL_SAVED_KEY, JSON.stringify(next));
      }
    },
    [user, profile, localSaved],
  );

  const recordCryptidVisit = useCallback((id: string) => {
    setLocalRecent((prev) => {
      if (prev[0] === id) return prev;
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 12);
      try {
        localStorage.setItem(LOCAL_RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
    const activeUser = userRef.current;
    const activeProfile = profileRef.current;
    if (activeUser && activeProfile && activeProfile.recentCryptidIds[0] !== id) {
      const synced = [id, ...activeProfile.recentCryptidIds.filter((x) => x !== id)].slice(0, 20);
      profileRef.current = { ...activeProfile, recentCryptidIds: synced };
      setProfile((prev) =>
        prev && prev.recentCryptidIds[0] !== id ? { ...prev, recentCryptidIds: synced } : prev,
      );
      void updateDoc(doc(db, 'users', activeUser.uid), {
        recentCryptidIds: synced,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
  }, []);

  const createCollection = useCallback(
    async (title: string, description = '') => {
      if (!user) throw new Error('Please sign in with Google to save collections.');
      const id = makeId('col');
      const cleanTitle = title.trim().slice(0, 120);
      const cleanDesc = description.trim().slice(0, 600);
      try {
        await setDoc(doc(db, 'collections', id), {
          ownerId: user.uid,
          title: cleanTitle,
          description: cleanDesc,
          itemIds: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCollections((prev) => [{ id, ownerId: user.uid, title: cleanTitle, description: cleanDesc, itemIds: [] }, ...prev]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `collections/${id}`);
      }
    },
    [user],
  );

  const toggleItemInCollection = useCallback(
    async (collectionId: string, itemId: string) => {
      if (!user) return;
      const target = collections.find((c) => c.id === collectionId);
      if (!target) return;
      const exists = target.itemIds.includes(itemId);
      const nextItems = exists
        ? target.itemIds.filter((x) => x !== itemId)
        : [itemId, ...target.itemIds].slice(0, 100);
      try {
        await updateDoc(doc(db, 'collections', collectionId), {
          itemIds: nextItems,
          updatedAt: serverTimestamp(),
        });
        setCollections((prev) =>
          prev.map((c) => (c.id === collectionId ? { ...c, itemIds: nextItems } : c)),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `collections/${collectionId}`);
      }
    },
    [user, collections],
  );

  const deleteCollection = useCallback(
    async (collectionId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'collections', collectionId));
        setCollections((prev) => prev.filter((c) => c.id !== collectionId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `collections/${collectionId}`);
      }
    },
    [user],
  );

  const saveNote = useCallback(
    async (targetType: 'cryptid' | 'archive' | 'sighting', targetId: string, content: string) => {
      if (!user) throw new Error('Please sign in with Google to save research notes.');
      const trimmed = content.trim().slice(0, 4000);
      if (!trimmed) return;
      const existing = notes.find((n) => n.targetType === targetType && n.targetId === targetId);
      if (existing) {
        try {
          await updateDoc(doc(db, 'notes', existing.id), {
            content: trimmed,
            updatedAt: serverTimestamp(),
          });
          setNotes((prev) => prev.map((n) => (n.id === existing.id ? { ...n, content: trimmed } : n)));
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `notes/${existing.id}`);
        }
      } else {
        const id = makeId('note');
        try {
          await setDoc(doc(db, 'notes', id), {
            ownerId: user.uid,
            targetType,
            targetId,
            content: trimmed,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setNotes((prev) => [{ id, ownerId: user.uid, targetType, targetId, content: trimmed }, ...prev]);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `notes/${id}`);
        }
      }
    },
    [user, notes],
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'notes', noteId));
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `notes/${noteId}`);
      }
    },
    [user],
  );

  const submitSighting = useCallback(
    async (payload: Omit<SubmissionDoc, 'id' | 'ownerId' | 'status' | 'moderatorNote'>) => {
      if (!user) throw new Error('Please sign in with Google before submitting a sighting.');
      const id = makeId('sub');
      const docPayload: Record<string, unknown> = {
        ownerId: user.uid,
        cryptidName: payload.cryptidName.trim().slice(0, 120),
        encounterDate: payload.encounterDate.trim().slice(0, 32),
        country: payload.country.trim().slice(0, 80),
        approximateLocation: payload.approximateLocation.trim().slice(0, 160),
        creatureDescription: payload.creatureDescription.trim().slice(0, 3000),
        encounterSummary: payload.encounterSummary.trim().slice(0, 4000),
        anonymous: Boolean(payload.anonymous),
        status: 'pending_review',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.cryptidId) docPayload.cryptidId = payload.cryptidId.slice(0, 128);
      if (payload.approximateTime) docPayload.approximateTime = payload.approximateTime.slice(0, 40);
      if (payload.regionState) docPayload.regionState = payload.regionState.slice(0, 80);
      if (typeof payload.lat === 'number' && Number.isFinite(payload.lat)) docPayload.lat = payload.lat;
      if (typeof payload.lng === 'number' && Number.isFinite(payload.lng)) docPayload.lng = payload.lng;
      if (payload.weather) docPayload.weather = payload.weather.slice(0, 120);
      if (payload.estimatedDistance) docPayload.estimatedDistance = payload.estimatedDistance.slice(0, 60);
      if (payload.duration) docPayload.duration = payload.duration.slice(0, 60);
      if (typeof payload.witnessCount === 'number' && payload.witnessCount >= 1) docPayload.witnessCount = Math.min(500, Math.round(payload.witnessCount));
      if (!payload.anonymous && payload.publicDisplayName) docPayload.publicDisplayName = payload.publicDisplayName.slice(0, 80);
      if (payload.evidenceNotes) docPayload.evidenceNotes = payload.evidenceNotes.slice(0, 1000);

      try {
        await setDoc(doc(db, 'submissions', id), docPayload);
        setMySubmissions((prev) => [
          {
            id,
            ownerId: user.uid,
            status: 'pending_review',
            ...payload,
          },
          ...prev,
        ]);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `submissions/${id}`);
      }
    },
    [user],
  );

  const submitCorrection = useCallback(
    async (
      targetType: 'cryptid' | 'archive' | 'sighting' | 'source',
      targetId: string,
      issueType: 'factual_correction' | 'broken_link' | 'licensing' | 'removal' | 'other',
      details: string,
    ) => {
      if (!user) throw new Error('Please sign in with Google to submit a correction request.');
      const id = makeId('cor');
      try {
        await setDoc(doc(db, 'correction_requests', id), {
          ownerId: user.uid,
          targetType,
          targetId: targetId.slice(0, 128),
          issueType,
          details: details.trim().slice(0, 2000),
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `correction_requests/${id}`);
      }
    },
    [user],
  );

  const refreshUserData = useCallback(async () => {
    if (user) await loadUserRecords(user);
  }, [user, loadUserRecords]);

  const savedCryptidIds = profile ? profile.savedCryptidIds : localSaved.cryptids;
  const savedArchiveIds = profile ? profile.savedArchiveIds : localSaved.archives;
  const followedCryptidIds = profile ? profile.followedCryptidIds : localSaved.followed;
  const recentCryptidIds = profile && profile.recentCryptidIds.length > 0 ? profile.recentCryptidIds : localRecent;

  const allSightings = useMemo(
    () => [...approvedCommunitySightings, ...HISTORICAL_SIGHTINGS],
    [approvedCommunitySightings],
  );

  const displayName = profile?.displayName || user?.displayName || localIdentity.displayName || 'Field Researcher';
  const avatarUrl = profile?.photoURL || localIdentity.photoURL || user?.photoURL || '';

  const value = useMemo<ArchiveContextValue>(
    () => ({
      authReady,
      user,
      isAdmin,
      profile,
      settings: effectiveSettings,
      savedCryptidIds,
      savedArchiveIds,
      followedCryptidIds,
      recentCryptidIds,
      collections,
      notes,
      mySubmissions,
      approvedCommunitySightings,
      allSightings,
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
      toggleSaveCryptid,
      toggleSaveArchive,
      toggleFollowCryptid,
      recordCryptidVisit,
      createCollection,
      toggleItemInCollection,
      deleteCollection,
      saveNote,
      deleteNote,
      submitSighting,
      submitCorrection,
      refreshCommunitySightings,
      refreshAdminConfig,
      refreshUserData,
    }),
    [
      authReady,
      user,
      isAdmin,
      profile,
      effectiveSettings,
      savedCryptidIds,
      savedArchiveIds,
      followedCryptidIds,
      recentCryptidIds,
      collections,
      notes,
      mySubmissions,
      approvedCommunitySightings,
      allSightings,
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
      toggleSaveCryptid,
      toggleSaveArchive,
      toggleFollowCryptid,
      recordCryptidVisit,
      createCollection,
      toggleItemInCollection,
      deleteCollection,
      saveNote,
      deleteNote,
      submitSighting,
      submitCorrection,
      refreshCommunitySightings,
      refreshAdminConfig,
      refreshUserData,
    ],
  );

  return <ArchiveContext.Provider value={value}>{children}</ArchiveContext.Provider>;
};

export function useArchive(): ArchiveContextValue {
  const ctx = useContext(ArchiveContext);
  if (!ctx) throw new Error('useArchive must be used inside ArchiveProvider');
  return ctx;
}
