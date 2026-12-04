import type { AppleMusicLiveSnapshot } from '@/lib/apple-music/types';
import type { ImportedSourceMeta, PlayRecord } from '@/lib/music/types';
import type { NeteaseLiveSnapshot } from '@/lib/netease/types';
import type { SpotifyLiveSnapshot } from '@/lib/spotify/types';
import type { PersistedBrowserState } from './backup';

const DB_NAME = 'musicreport_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const STATE_KEY = 'app_state_v2';
const FALLBACK_LS_KEY = 'musicreport_app_state_v2_fallback';

const LEGACY_KEYS = {
  dataset: 'musicreport_dataset_v1',
  appleLive: 'musicreport_apple_live_v1',
  spotifyLive: 'musicreport_spotify_live_v1',
  neteaseLive: 'musicreport_netease_live_v1',
} as const;

export type BrowserStorageBackend = 'indexeddb' | 'localstorage' | 'memory';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
    tx.oncomplete = () => db.close();
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB write failed'));
    };
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB delete failed'));
    };
  });
}

function readJsonLocalStorage<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function clearLegacyLocalStorage(): void {
  try {
    window.localStorage.removeItem(LEGACY_KEYS.dataset);
    window.localStorage.removeItem(LEGACY_KEYS.appleLive);
    window.localStorage.removeItem(LEGACY_KEYS.spotifyLive);
    window.localStorage.removeItem(LEGACY_KEYS.neteaseLive);
  } catch {
    // Ignore storage errors
  }
}

function readLegacyLocalStorageState(): PersistedBrowserState | null {
  if (typeof window === 'undefined') return null;

  const legacyDataset = readJsonLocalStorage<{
    isDemo?: boolean;
    records?: PlayRecord[];
    sources?: ImportedSourceMeta[];
  }>(LEGACY_KEYS.dataset);
  const appleMusicSnapshot = readJsonLocalStorage<AppleMusicLiveSnapshot>(LEGACY_KEYS.appleLive);
  const spotifySnapshot = readJsonLocalStorage<SpotifyLiveSnapshot>(LEGACY_KEYS.spotifyLive);
  const neteaseSnapshot = readJsonLocalStorage<NeteaseLiveSnapshot>(LEGACY_KEYS.neteaseLive);

  const hasDataset =
    Boolean(legacyDataset) &&
    !legacyDataset?.isDemo &&
    Array.isArray(legacyDataset?.records) &&
    legacyDataset.records.length > 0;

  if (!hasDataset && !appleMusicSnapshot && !spotifySnapshot && !neteaseSnapshot) {
    return null;
  }

  return {
    isDemo: !hasDataset,
    records: hasDataset ? (legacyDataset?.records ?? []) : [],
    sources: hasDataset && Array.isArray(legacyDataset?.sources) ? legacyDataset.sources : [],
    appleMusicSnapshot:
      appleMusicSnapshot && typeof appleMusicSnapshot.syncedAt === 'number'
        ? appleMusicSnapshot
        : null,
    spotifySnapshot:
      spotifySnapshot && typeof spotifySnapshot.syncedAt === 'number' ? spotifySnapshot : null,
    neteaseSnapshot:
      neteaseSnapshot && typeof neteaseSnapshot.syncedAt === 'number' ? neteaseSnapshot : null,
  };
}

export async function loadBrowserState(): Promise<{
  state: PersistedBrowserState | null;
  backend: BrowserStorageBackend;
}> {
  if (typeof window === 'undefined') {
    return { state: null, backend: 'memory' };
  }

  if (typeof window.indexedDB !== 'undefined') {
    try {
      const existing = await idbGet<PersistedBrowserState>(STATE_KEY);
      if (existing) {
        return { state: existing, backend: 'indexeddb' };
      }

      const legacy = readLegacyLocalStorageState();
      if (legacy) {
        await idbSet(STATE_KEY, legacy);
        clearLegacyLocalStorage();
        return { state: legacy, backend: 'indexeddb' };
      }

      const fallback = readJsonLocalStorage<PersistedBrowserState>(FALLBACK_LS_KEY);
      if (fallback) {
        await idbSet(STATE_KEY, fallback);
        window.localStorage.removeItem(FALLBACK_LS_KEY);
        return { state: fallback, backend: 'indexeddb' };
      }

      return { state: null, backend: 'indexeddb' };
    } catch {
      // Fall back to localStorage below if IndexedDB is blocked (e.g. private browsing)
    }
  }

  const fallback = readJsonLocalStorage<PersistedBrowserState>(FALLBACK_LS_KEY) ?? readLegacyLocalStorageState();
  if (typeof window.localStorage !== 'undefined') {
    return { state: fallback, backend: 'localstorage' };
  }
  return { state: null, backend: 'memory' };
}

export async function saveBrowserState(state: PersistedBrowserState): Promise<void> {
  if (typeof window === 'undefined') return;

  if (typeof window.indexedDB !== 'undefined') {
    try {
      await idbSet(STATE_KEY, state);
      return;
    } catch {
      // Fall back to localStorage below
    }
  }

  try {
    const serialized = JSON.stringify({
      ...state,
      records: state.records.slice(0, 12_000),
      // Keep the baseline snapshot plus the most recent ones.
      neteaseHistory:
        state.neteaseHistory && state.neteaseHistory.length > 30
          ? [state.neteaseHistory[0], ...state.neteaseHistory.slice(-29)]
          : state.neteaseHistory,
    });
    if (serialized.length < 4_200_000) {
      window.localStorage.setItem(FALLBACK_LS_KEY, serialized);
    }
  } catch {
    // Ignore storage quota exceeded errors
  }
}

export async function clearBrowserState(): Promise<void> {
  if (typeof window === 'undefined') return;

  if (typeof window.indexedDB !== 'undefined') {
    try {
      await idbDelete(STATE_KEY);
    } catch {
      // Ignore IDB delete error
    }
  }

  clearLegacyLocalStorage();
  try {
    window.localStorage.removeItem(FALLBACK_LS_KEY);
  } catch {
    // Ignore localStorage error
  }
}
