import fs from 'fs';
import path from 'path';
import type { DatabaseState, NotificationItem } from '@/types';
import { buildSeedDatabase } from './seed';
import { getFirebaseAdminDb, isFirebaseAdminConfigured } from '@/lib/firebase/admin';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'db.json');

const ARRAY_COLLECTIONS = [
  'users',
  'rooms',
  'bookings',
  'tables',
  'qrCodes',
  'categories',
  'foodItems',
  'coupons',
  'orders',
  'statusHistory',
  'payments',
  'reviews',
  'gallery',
  'notifications',
] as const;

type ArrayCollectionKey = (typeof ARRAY_COLLECTIONS)[number];

declare global {
  var __gbhpDbCache: DatabaseState | undefined;
  var __gbhpDbLock: Promise<void> | undefined;
  var __gbhpFsCache: DatabaseState | undefined;
  var __gbhpFsCacheAt: number | undefined;
  var __gbhpFsInflight: Promise<DatabaseState> | undefined;
  var __gbhpFsQuotaBackoffUntil: number | undefined;
  var __gbhpFsFallbackSnapshot: DatabaseState | undefined;
}

const FIRESTORE_CACHE_TTL_MS = 120_000; // 2m cache cuts Firestore reads drastically
const FIRESTORE_QUOTA_BACKOFF_MS = 60_000;
const COLLECTION_READ_LIMITS: Partial<Record<ArrayCollectionKey, number>> = {
  notifications: 60,
  statusHistory: 100,
};

function getQuotaFallbackSnapshot(): DatabaseState {
  if (!globalThis.__gbhpFsFallbackSnapshot) {
    // Public catalog only — NEVER expose fake orders/bookings/payments/users on quota errors
    const seeded = buildSeedDatabase();
    globalThis.__gbhpFsFallbackSnapshot = {
      ...seeded,
      users: [],
      bookings: [],
      orders: [],
      statusHistory: [],
      payments: [],
      notifications: [],
    };
  }
  return globalThis.__gbhpFsFallbackSnapshot;
}

function ensureLocalDbLoaded(): DatabaseState {
  if (globalThis.__gbhpDbCache) return globalThis.__gbhpDbCache;

  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.rooms) && Array.isArray(parsed.orders)) {
        globalThis.__gbhpDbCache = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed if local JSON is missing or unreadable
  }

  const seeded = buildSeedDatabase();
  persistLocalDb(seeded);
  globalThis.__gbhpDbCache = seeded;
  return seeded;
}

function persistLocalDb(state: DatabaseState): void {
  try {
    fs.mkdirSync(DB_DIR, { recursive: true });
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  } catch {
    // Read-only serverless runtime fallback
  }
}

async function fetchStateFromFirestoreFresh(): Promise<DatabaseState> {
  const firestore = getFirebaseAdminDb();
  if (!firestore) return ensureLocalDbLoaded();

  const settingsSnap = await firestore.collection('settings').doc('hotel').get();
  if (!settingsSnap.exists) {
    // Auto-seed real Firestore collections on very first boot
    const seeded = buildSeedDatabase();
    await writeFullStateToFirestore(seeded);
    globalThis.__gbhpFsCache = seeded;
    globalThis.__gbhpFsCacheAt = Date.now();
    return seeded;
  }

  const state = {} as Record<string, unknown>;
  state.settings = settingsSnap.data();

  await Promise.all(
    ARRAY_COLLECTIONS.map(async (col) => {
      const limit = COLLECTION_READ_LIMITS[col];
      const snap = limit
        ? await firestore.collection(col).orderBy('createdAt', 'desc').limit(limit).get()
        : await firestore.collection(col).get();
      state[col] = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    })
  );

  // Preserve newest-first ordering where applicable
  const typed = state as unknown as DatabaseState;
  typed.orders.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  typed.bookings.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  typed.notifications.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  typed.statusHistory.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  typed.payments.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  typed.categories.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  typed.gallery.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  globalThis.__gbhpFsCache = typed;
  globalThis.__gbhpFsCacheAt = Date.now();
  return typed;
}

async function loadStateFromFirestore(forceFresh = false): Promise<DatabaseState> {
  const firestore = getFirebaseAdminDb();
  if (!firestore) return ensureLocalDbLoaded();

  const cached = globalThis.__gbhpFsCache;
  const cacheAge = Date.now() - (globalThis.__gbhpFsCacheAt ?? 0);
  if (!forceFresh && cached && cacheAge < FIRESTORE_CACHE_TTL_MS) {
    return cached;
  }

  // While Firestore is temporarily in quota backoff, avoid hammering it on every request
  if (
    !forceFresh &&
    globalThis.__gbhpFsQuotaBackoffUntil &&
    Date.now() < globalThis.__gbhpFsQuotaBackoffUntil
  ) {
    return cached || getQuotaFallbackSnapshot();
  }

  if (globalThis.__gbhpFsInflight) {
    return globalThis.__gbhpFsInflight;
  }

  const promise = fetchStateFromFirestoreFresh()
    .then((fresh) => {
      globalThis.__gbhpFsQuotaBackoffUntil = undefined;
      return fresh;
    })
    .catch((err) => {
      const msg = (err as Error)?.message || '';
      const isQuota = msg.includes('RESOURCE_EXHAUSTED') || (err as { code?: number })?.code === 8;
      if (isQuota) {
        globalThis.__gbhpFsQuotaBackoffUntil = Date.now() + FIRESTORE_QUOTA_BACKOFF_MS;
        console.warn('[Firestore] Quota exceeded — serving read-only fallback snapshot for 60s.');
        return globalThis.__gbhpFsCache || getQuotaFallbackSnapshot();
      }
      if (globalThis.__gbhpFsCache) {
        console.warn('[Firestore] Using stale cached snapshot after error:', msg);
        return globalThis.__gbhpFsCache;
      }
      throw err;
    })
    .finally(() => {
      globalThis.__gbhpFsInflight = undefined;
    });

  globalThis.__gbhpFsInflight = promise;
  return promise;
}

async function writeFullStateToFirestore(state: DatabaseState): Promise<void> {
  const firestore = getFirebaseAdminDb();
  if (!firestore) return;

  let batch = firestore.batch();
  let ops = 0;
  const flush = async () => {
    if (ops === 0) return;
    await batch.commit();
    batch = firestore.batch();
    ops = 0;
  };

  batch.set(firestore.collection('settings').doc('hotel'), state.settings);
  ops += 1;

  for (const col of ARRAY_COLLECTIONS) {
    const items = state[col] as Array<{ id: string }>;
    for (const item of items) {
      if (!item.id) continue;
      batch.set(firestore.collection(col).doc(item.id), JSON.parse(JSON.stringify(item)));
      ops += 1;
      if (ops >= 400) await flush();
    }
  }
  await flush();
}

function buildSnapshots(state: DatabaseState): {
  settings: string;
  collections: Record<ArrayCollectionKey, Map<string, string>>;
} {
  const collections = {} as Record<ArrayCollectionKey, Map<string, string>>;
  for (const col of ARRAY_COLLECTIONS) {
    const map = new Map<string, string>();
    const items = state[col] as Array<{ id: string }>;
    for (const item of items) {
      map.set(item.id, JSON.stringify(item));
    }
    collections[col] = map;
  }
  return { settings: JSON.stringify(state.settings), collections };
}

async function commitDiffToFirestore(
  before: ReturnType<typeof buildSnapshots>,
  after: DatabaseState
): Promise<void> {
  const firestore = getFirebaseAdminDb();
  if (!firestore) return;

  let batch = firestore.batch();
  let ops = 0;
  const flush = async () => {
    if (ops === 0) return;
    await batch.commit();
    batch = firestore.batch();
    ops = 0;
  };

  if (JSON.stringify(after.settings) !== before.settings) {
    batch.set(
      firestore.collection('settings').doc('hotel'),
      JSON.parse(JSON.stringify(after.settings))
    );
    ops += 1;
  }

  for (const col of ARRAY_COLLECTIONS) {
    const oldMap = before.collections[col];
    const items = after[col] as Array<{ id: string }>;
    const seen = new Set<string>();

    for (const item of items) {
      if (!item.id) continue;
      seen.add(item.id);
      const serialized = JSON.stringify(item);
      if (oldMap.get(item.id) !== serialized) {
        batch.set(firestore.collection(col).doc(item.id), JSON.parse(serialized));
        ops += 1;
        if (ops >= 400) await flush();
      }
    }

    for (const oldId of oldMap.keys()) {
      if (!seen.has(oldId)) {
        // Never delete un-fetched older history/notification docs pruned by read limits
        if (COLLECTION_READ_LIMITS[col]) continue;
        batch.delete(firestore.collection(col).doc(oldId));
        ops += 1;
        if (ops >= 400) await flush();
      }
    }
  }

  await flush();
}

async function withLock<T>(fn: () => T | Promise<T>): Promise<T> {
  const prev = globalThis.__gbhpDbLock ?? Promise.resolve();
  let release!: () => void;
  globalThis.__gbhpDbLock = new Promise<void>((res) => {
    release = res;
  });
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export async function readDb(): Promise<DatabaseState> {
  if (isFirebaseAdminConfigured()) {
    return loadStateFromFirestore();
  }
  return ensureLocalDbLoaded();
}

export async function mutateDb<T>(mutator: (db: DatabaseState) => T | Promise<T>): Promise<T> {
  return withLock(async () => {
    if (isFirebaseAdminConfigured()) {
      // Never mutate against a quota fallback snapshot — always require live Firestore state
      const current =
        globalThis.__gbhpFsCache &&
        Date.now() - (globalThis.__gbhpFsCacheAt ?? 0) < FIRESTORE_CACHE_TTL_MS
          ? globalThis.__gbhpFsCache
          : await fetchStateFromFirestoreFresh();
      const working = JSON.parse(JSON.stringify(current)) as DatabaseState;
      const before = buildSnapshots(working);
      const result = await mutator(working);
      await commitDiffToFirestore(before, working);
      globalThis.__gbhpFsCache = working;
      globalThis.__gbhpFsCacheAt = Date.now();
      return result;
    }

    const db = ensureLocalDbLoaded();
    const result = await mutator(db);
    persistLocalDb(db);
    return result;
  });
}

export async function appendNotification(notification: NotificationItem): Promise<void> {
  if (isFirebaseAdminConfigured()) {
    const firestore = getFirebaseAdminDb();
    if (firestore) {
      await firestore
        .collection('notifications')
        .doc(notification.id)
        .set(JSON.parse(JSON.stringify(notification)));
      if (globalThis.__gbhpFsCache) {
        globalThis.__gbhpFsCache.notifications.unshift(notification);
        if (globalThis.__gbhpFsCache.notifications.length > 200) {
          globalThis.__gbhpFsCache.notifications = globalThis.__gbhpFsCache.notifications.slice(0, 200);
        }
      }
      return;
    }
  }

  await mutateDb((db) => {
    db.notifications.unshift(notification);
    if (db.notifications.length > 200) {
      db.notifications = db.notifications.slice(0, 200);
    }
  });
}
