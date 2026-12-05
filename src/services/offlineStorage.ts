import { Track } from '../types/music';

const STORAGE_DOWNLOADS_KEY = 'nagham_offline_downloads_v1';
const DB_NAME = 'nagham_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'audio_blobs';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function storeAudioBlob(trackId: string, blob: Blob): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(blob, trackId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export async function getStoredAudioBlob(trackId: string): Promise<Blob | null> {
  try {
    const db = await openDatabase();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(trackId);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function removeStoredAudioBlob(trackId: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(trackId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

export function loadOfflineTracks(): Track[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_DOWNLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineTracks(tracks: Track[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_DOWNLOADS_KEY, JSON.stringify(tracks));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Generate a deterministic offline synthesizer profile for tracks lacking audio files
 * so they can be generated and played 100% offline via Web Audio.
 */
function createOfflineSynthProfile(track: Track) {
  // Deterministic seed from track title + artist
  let hash = 0;
  const str = `${track.id}-${track.title}-${track.artist}`;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const posHash = Math.abs(hash);

  const bpms = [82, 88, 94, 102, 110, 118];
  const bpm = bpms[posHash % bpms.length];

  // Base roots: D (293.66), E (329.63), A (440), G (392)
  const scales = [
    // Hijaz
    [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33],
    // Bayati / Minor
    [293.66, 329.63, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33],
    // Pentatonic chill
    [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
  ];
  const scaleNotes = scales[posHash % scales.length];

  return {
    bpm,
    waveform: (['triangle', 'sine', 'sawtooth'] as const)[posHash % 3],
    filterCutoff: 1100 + (posHash % 600),
    drumPattern: (['arabic_pulse', 'lofi', 'ambient', 'groove'] as const)[
      posHash % 4
    ],
    bassStyle: (['warm', 'sub', 'pluck'] as const)[posHash % 3],
    scaleNotes,
    chordProgression: [
      [scaleNotes[0] / 2, scaleNotes[2], scaleNotes[4]],
      [scaleNotes[3] / 2, scaleNotes[5], scaleNotes[0]],
      [scaleNotes[4] / 2, scaleNotes[6], scaleNotes[1]],
      [scaleNotes[0] / 2, scaleNotes[2], scaleNotes[4]],
    ],
    melodyPattern: [0, 2, 3, 4, 3, 2, 1, 0, 4, 5, 4, 3, 2, 1, 0, -1],
  };
}

export async function downloadTrackOffline(track: Track): Promise<Track> {
  const existing = loadOfflineTracks();
  const existingIndex = existing.findIndex((t) => t.id === track.id);

  // If local file, save audio blob to IndexedDB
  if (track.isLocal && track.localAudioUrl) {
    try {
      const res = await fetch(track.localAudioUrl);
      if (res.ok) {
        const blob = await res.blob();
        await storeAudioBlob(track.id, blob);
      }
    } catch {
      // Ignore
    }
  }

  // Cache cover image in browser Cache API so image works offline
  if (track.coverImage && typeof caches !== 'undefined') {
    try {
      const cache = await caches.open('nagham-offline-assets');
      await cache.add(track.coverImage).catch(() => undefined);
    } catch {
      // Ignore
    }
  }

  // Ensure an offline playable synth profile exists if no local file
  const offlineTrack: Track = {
    ...track,
    synth: track.synth || createOfflineSynthProfile(track),
  };

  if (existingIndex >= 0) {
    existing[existingIndex] = offlineTrack;
  } else {
    existing.unshift(offlineTrack);
  }

  saveOfflineTracks(existing);
  return offlineTrack;
}

export async function deleteOfflineTrack(trackId: string): Promise<void> {
  const existing = loadOfflineTracks();
  const filtered = existing.filter((t) => t.id !== trackId);
  saveOfflineTracks(filtered);
  await removeStoredAudioBlob(trackId);
}
