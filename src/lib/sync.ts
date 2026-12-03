import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth';
import { collection, doc, getDoc, getDocs, onSnapshot, writeBatch, type Unsubscribe } from 'firebase/firestore';
import { useEffect } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useStore, type RemoteDoc } from '@/store';
import { COLLECTIONS, type CollectionName, type Settings } from '@/store/types';
import { getFirebaseAuth } from './firebase/auth';
import { firebaseConfigured } from './firebase/config';
import { getDb } from './firebase/db';

/**
 * Cloud sync over Firestore. Layout: users/{uid}/{collection}/{id} with one
 * document per record, and users/{uid}/meta/settings.
 *
 * Conflict rule: last write wins per record, by `updatedAt`. Deletions are
 * written as `{ deleted: true }` tombstones so they reach other devices.
 * Order on start: pull everything first, then push local changes — so a
 * fresh install never overwrites newer cloud data with its defaults.
 */

export { firebaseConfigured };

export type SyncStatus = 'off' | 'connecting' | 'syncing' | 'ok' | 'error' | 'offline';
type SyncUser = { uid: string; email: string | null };

type SyncState = {
  user: SyncUser | null;
  status: SyncStatus;
  error?: string;
  lastSync?: number;
  /** Account this device's data was last merged into (persisted). */
  syncedUid?: string;
};

export const useSync = create<SyncState>()(
  persist((): SyncState => ({ user: null, status: 'off' }), {
    name: 'moneta-sync',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: (s) => ({ syncedUid: s.syncedUid, lastSync: s.lastSync }),
  }),
);

export const useAuthUser = () => useSync((s) => s.user);

// ---------- auth ----------

const authErrors: Record<string, string> = {
  'auth/invalid-email': 'Некорректный email',
  'auth/user-not-found': 'Неверный email или пароль',
  'auth/wrong-password': 'Неверный email или пароль',
  'auth/invalid-credential': 'Неверный email или пароль',
  'auth/email-already-in-use': 'Этот email уже зарегистрирован — войдите',
  'auth/weak-password': 'Пароль слишком простой — минимум 6 символов',
  'auth/too-many-requests': 'Слишком много попыток, попробуйте позже',
  'auth/network-request-failed': 'Нет соединения с интернетом',
};
export const authMessage = (e: unknown) => {
  const code = (e as { code?: string })?.code ?? '';
  return authErrors[code] ?? 'Не получилось. Попробуйте ещё раз.';
};

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
export const signUp = (email: string, password: string) => createUserWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
export const resetPassword = (email: string) => sendPasswordResetEmail(getFirebaseAuth(), email.trim());

export async function signOut() {
  if (!firebaseConfigured || !useSync.getState().user) return;
  await flush().catch(() => {});
  await fbSignOut(getFirebaseAuth());
  useSync.setState({ syncedUid: undefined });
}

// ---------- engine ----------

const userCol = (uid: string, c: string) => collection(getDb(), 'users', uid, c);
const settingsDoc = (uid: string) => doc(getDb(), 'users', uid, 'meta', 'settings');

let session: { uid: string; unsubs: Unsubscribe[]; timer?: ReturnType<typeof setTimeout>; pushing?: Promise<void> } | null = null;

function applySnapshotDocs(c: CollectionName, docs: { id: string; data: () => Record<string, unknown> }[]) {
  if (!docs.length) return;
  useStore.getState().applyRemote(
    c,
    docs.map((d) => ({ ...d.data(), id: d.id }) as RemoteDoc),
  );
}

/** Writes every dirty record (or its tombstone) and clears what was written. */
async function push(uid: string) {
  const s = useStore.getState();
  if (!s.dirty.length) return;
  const keys = [...s.dirty];
  // Remember the version we're sending, to detect edits made during the upload.
  const sent = new Map<string, number>();
  const ops: { path: string; data: Record<string, unknown> }[] = [];
  for (const k of keys) {
    if (k === 'settings') {
      sent.set(k, s.settings.updatedAt ?? 0);
      ops.push({ path: 'settings', data: { ...s.settings, updatedAt: s.settings.updatedAt ?? Date.now() } });
      continue;
    }
    const [c, id] = k.split('/') as [CollectionName, string];
    const rec = (s[c] as { id: string; updatedAt?: number }[] | undefined)?.find((x) => x.id === id);
    if (rec) {
      sent.set(k, rec.updatedAt ?? 0);
      ops.push({ path: k, data: { ...rec, updatedAt: rec.updatedAt ?? 0 } });
    } else if (s.tombstones[k]) {
      sent.set(k, s.tombstones[k]);
      ops.push({ path: k, data: { id, deleted: true, updatedAt: s.tombstones[k] } });
    } else sent.set(k, -1); // gone without trace: nothing to send
  }
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(getDb());
    for (const op of ops.slice(i, i + 400)) {
      if (op.path === 'settings') batch.set(settingsDoc(uid), op.data);
      else {
        const [c, id] = op.path.split('/');
        batch.set(doc(userCol(uid, c), id), op.data);
      }
    }
    await batch.commit();
  }
  const now = useStore.getState();
  const version = (k: string) => {
    if (k === 'settings') return now.settings.updatedAt ?? 0;
    const [c, id] = k.split('/') as [CollectionName, string];
    const rec = (now[c] as { id: string; updatedAt?: number }[]).find((x) => x.id === id);
    return rec ? (rec.updatedAt ?? 0) : (now.tombstones[k] ?? -1);
  };
  now.markSynced(keys.filter((k) => version(k) === sent.get(k)));
  useSync.setState({ lastSync: Date.now(), status: 'ok', error: undefined });
}

function schedulePush(delay = 1200) {
  if (!session) return;
  clearTimeout(session.timer);
  const current = session;
  current.timer = setTimeout(() => {
    if (session !== current) return;
    useSync.setState({ status: 'syncing' });
    current.pushing = push(current.uid)
      .catch((e) => {
        useSync.setState({ status: 'error', error: String((e as Error)?.message ?? e) });
        // Retry later; dirty keys stay queued.
        setTimeout(() => session === current && schedulePush(15000), 0);
      })
      .finally(() => {
        current.pushing = undefined;
      });
  }, delay);
}

/** Push pending changes right away (e.g. before signing out). */
export async function flush() {
  if (!session) return;
  clearTimeout(session.timer);
  await session.pushing;
  await push(session.uid);
}

async function start(uid: string) {
  stop();
  const current: NonNullable<typeof session> = { uid, unsubs: [] };
  session = current;
  useSync.setState({ status: 'connecting' });
  try {
    // 1) Pull everything (collections in parallel — on a real network this is the slow part).
    const snaps = await Promise.all(COLLECTIONS.map((c) => getDocs(userCol(uid, c))));
    if (session !== current) return;
    COLLECTIONS.forEach((c, i) => applySnapshotDocs(c, snaps[i].docs));
    const st = await getDoc(settingsDoc(uid));
    if (st.exists()) useStore.getState().applyRemoteSettings(st.data() as Settings);

    // 2) First time this device meets this account: upload everything it has.
    if (useSync.getState().syncedUid !== uid) {
      useStore.getState().markAllDirty();
      useSync.setState({ syncedUid: uid });
    }
    // Charges generated on this device fill gaps; ids are deterministic, so no duplicates.
    useStore.getState().runRecurring();
    await push(uid);
    if (session !== current) return;

    // 3) Live updates from other devices.
    for (const c of COLLECTIONS) {
      current.unsubs.push(
        onSnapshot(
          userCol(uid, c),
          (snap) => applySnapshotDocs(c, snap.docChanges().filter((ch) => ch.type !== 'removed').map((ch) => ch.doc)),
          () => useSync.setState({ status: 'offline' }),
        ),
      );
    }
    current.unsubs.push(
      onSnapshot(settingsDoc(uid), (d) => d.exists() && useStore.getState().applyRemoteSettings(d.data() as Settings)),
    );
    // 4) Push local edits as they happen.
    current.unsubs.push(
      useStore.subscribe((s, prev) => {
        if (s.dirty !== prev.dirty && s.dirty.length) schedulePush();
      }),
    );
    // Edits made while we were connecting haven't triggered a push yet.
    if (useStore.getState().dirty.length) schedulePush(0);
    useSync.setState({ status: 'ok', lastSync: Date.now(), error: undefined });
  } catch (e) {
    if (session !== current) return;
    useSync.setState({ status: 'error', error: String((e as Error)?.message ?? e) });
    // Try again in a while; e.g. the device was offline on launch.
    current.timer = setTimeout(() => session === current && start(uid), 30000);
  }
}

function stop() {
  if (!session) return;
  clearTimeout(session.timer);
  session.unsubs.forEach((u) => u());
  session = null;
}

/** Manual "sync now". */
export async function syncNow() {
  const user = useSync.getState().user;
  if (user) await start(user.uid);
}

/** Mount once at the root: follows the auth state and runs sync while signed in. */
export function useCloudSync() {
  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(getFirebaseAuth(), (u) => {
      if (u) {
        useSync.setState({ user: { uid: u.uid, email: u.email } });
        start(u.uid);
      } else {
        stop();
        useSync.setState({ user: null, status: 'off' });
      }
    });
  }, []);
}

/** For the emulator test script. */
export const _testing = { start, stop };
