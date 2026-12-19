export type NarratorVoice = 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr' | 'Puck';

export const NARRATOR_VOICES: Array<{
  id: NarratorVoice;
  label: string;
  description: string;
}> = [
  { id: 'Charon', label: 'Charon · Archivist', description: 'Calm, deep documentary voice' },
  { id: 'Kore', label: 'Kore · Curator', description: 'Clear, poised scholarly voice' },
  { id: 'Fenrir', label: 'Fenrir · Field', description: 'Grounded, resonant tone' },
  { id: 'Zephyr', label: 'Zephyr · Scholar', description: 'Warm, articulate narration' },
];

type PlaybackState = 'idle' | 'loading' | 'playing' | 'error';

interface ActivePlayback {
  key: string | null;
  state: PlaybackState;
  error: string | null;
}

const listeners = new Set<(snap: ActivePlayback) => void>();
const audioCache = new Map<string, string>(); // cacheKey -> objectURL

let currentAudio: HTMLAudioElement | null = null;
let currentAbort: AbortController | null = null;
let snapshot: ActivePlayback = { key: null, state: 'idle', error: null };

function emit(next: ActivePlayback) {
  snapshot = next;
  listeners.forEach((fn) => fn(snapshot));
}

function hashText(voice: string, text: string): string {
  let h = 2166136261;
  const s = `${voice}:${text}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const byteChars = atob(base64);
  const byteArray = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i += 1) {
    byteArray[i] = byteChars.charCodeAt(i);
  }
  const blob = new Blob([byteArray], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function subscribeTtsPlayback(fn: (snap: ActivePlayback) => void): () => void {
  listeners.add(fn);
  fn(snapshot);
  return () => {
    listeners.delete(fn);
  };
}

export function stopTtsPlayback(): void {
  if (currentAbort) {
    currentAbort.abort();
    currentAbort = null;
  }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  emit({ key: null, state: 'idle', error: null });
}

export async function playTtsSection(options: {
  key: string;
  text: string;
  voice: NarratorVoice;
  userId?: string;
}): Promise<void> {
  const { key, text, voice, userId } = options;

  // Toggle stop if user clicked the currently active button
  if (snapshot.key === key && (snapshot.state === 'playing' || snapshot.state === 'loading')) {
    stopTtsPlayback();
    return;
  }

  stopTtsPlayback();

  const cleanText = text.trim();
  if (!cleanText) return;

  const cacheKey = hashText(voice, cleanText);
  const cachedUrl = audioCache.get(cacheKey);

  const playUrl = async (url: string) => {
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio === audio) {
        currentAudio = null;
        emit({ key: null, state: 'idle', error: null });
      }
    };
    audio.onerror = () => {
      if (currentAudio === audio) {
        currentAudio = null;
        emit({ key, state: 'error', error: 'Audio playback failed.' });
      }
    };
    emit({ key, state: 'playing', error: null });
    await audio.play();
  };

  if (cachedUrl) {
    try {
      await playUrl(cachedUrl);
      return;
    } catch {
      audioCache.delete(cacheKey);
    }
  }

  const controller = new AbortController();
  currentAbort = controller;
  emit({ key, state: 'loading', error: null });

  try {
    const resp = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText,
        voice,
        userId: userId || 'guest-session',
      }),
      signal: controller.signal,
    });

    const data = (await resp.json()) as {
      audioBase64?: string;
      mimeType?: string;
      error?: string;
    };

    if (!resp.ok || !data.audioBase64) {
      throw new Error(data.error || 'Voice narration unavailable right now.');
    }

    if (controller.signal.aborted) return;

    const objectUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
    if (audioCache.size > 40) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) {
        const oldUrl = audioCache.get(oldestKey);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        audioCache.delete(oldestKey);
      }
    }
    audioCache.set(cacheKey, objectUrl);
    currentAbort = null;
    await playUrl(objectUrl);
  } catch (err) {
    if (controller.signal.aborted) return;
    currentAbort = null;
    const msg = err instanceof Error ? err.message : 'Unable to generate audio.';
    emit({ key, state: 'error', error: msg });
  }
}
