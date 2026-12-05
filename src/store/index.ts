import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { occurrencesUntil, recurringTxId } from '@/lib/recurring';
import { defaultAccounts, defaultCategories, demoTransactions, makeId } from './defaults';
import {
  COLLECTIONS,
  type Account,
  type Category,
  type CollectionName,
  type Goal,
  type Recurring,
  type Rule,
  type Settings,
  type Transaction,
  type Transfer,
} from './types';

export * from './types';

type Data = {
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  transfers: Transfer[];
  recurring: Recurring[];
  goals: Goal[];
  rules: Rule[];
  settings: Settings;
};

type State = Data & {
  /** `${collection}/${id}` → deletion time, so deletes win over stale copies during sync. */
  tombstones: Record<string, number>;
  /** Keys (`${collection}/${id}` or `settings`) changed locally and not yet pushed. */
  dirty: string[];
};

type Draft<T> = Omit<T, 'id' | 'updatedAt'> & { id?: string };
export type RemoteDoc = { id: string; updatedAt?: number; deleted?: boolean } & Record<string, unknown>;

type Actions = {
  saveTransaction: (t: Draft<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  importTransactions: (list: Draft<Transaction>[]) => number;
  saveCategory: (c: Draft<Category>) => void;
  deleteCategory: (id: string) => void;
  saveAccount: (a: Draft<Account>) => void;
  deleteAccount: (id: string) => void;
  saveTransfer: (t: Draft<Transfer>) => void;
  deleteTransfer: (id: string) => void;
  saveRecurring: (r: Draft<Recurring>) => string;
  deleteRecurring: (id: string) => void;
  /** Creates transactions for recurring payments that came due. Returns how many. */
  runRecurring: (now?: Date) => number;
  saveGoal: (g: Draft<Goal>) => void;
  deleteGoal: (id: string) => void;
  contributeGoal: (id: string, delta: number) => void;
  /** Moves the given transactions to another category. */
  recategorize: (ids: string[], categoryId: string) => void;
  saveRule: (r: Omit<Rule, 'updatedAt'>) => void;
  deleteRule: (id: string) => void;
  updateSettings: (s: Partial<Settings>) => void;
  loadDemo: () => void;
  resetAll: () => void;
  /** Clears this device only (sign-out, forgotten PIN) — nothing is deleted in the cloud. */
  wipeLocal: () => void;
  // Sync plumbing (used by src/lib/sync.ts)
  applyRemote: (collection: CollectionName, docs: RemoteDoc[]) => void;
  applyRemoteSettings: (s: Settings) => void;
  markSynced: (keys: string[]) => void;
  markAllDirty: () => void;
};

const initialData = (): Data => ({
  transactions: [],
  categories: defaultCategories,
  accounts: defaultAccounts,
  transfers: [],
  recurring: [],
  goals: [],
  rules: [],
  settings: { currency: 'RUB', theme: 'system', monthlyBudget: 0, name: '' },
});

const byDateDesc = <T extends { date: string }>(list: T[]) => [...list].sort((a, b) => b.date.localeCompare(a.date));
const key = (c: CollectionName, id: string) => `${c}/${id}`;
const addDirty = (dirty: string[], keys: string[]) => {
  const set = new Set(dirty);
  for (const k of keys) set.add(k);
  return [...set];
};

function upsert<T extends { id: string; updatedAt?: number }>(list: T[], item: Draft<T>, now: number): [T[], string] {
  const id = item.id ?? makeId();
  const next = { ...item, id, updatedAt: now } as unknown as T;
  const exists = list.some((x) => x.id === id);
  return [exists ? list.map((x) => (x.id === id ? { ...x, ...next } : x)) : [...list, next], id];
}

const SORTED: Partial<Record<CollectionName, boolean>> = { transactions: true, transfers: true };

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => {
      /** Upsert into a collection and mark it for sync. */
      const put = <C extends CollectionName>(c: C, item: Draft<Data[C][number]>) => {
        let id = '';
        set((s) => {
          const [list, newId] = upsert(s[c] as Data[C][number][], item as never, Date.now());
          id = newId;
          return { [c]: SORTED[c] ? byDateDesc(list as never) : list, dirty: addDirty(s.dirty, [key(c, newId)]) } as Partial<State>;
        });
        return id;
      };
      /** Remove from a collection, leaving a tombstone for sync. */
      const drop = (c: CollectionName, ids: string[], s: State): Partial<State> => {
        const now = Date.now();
        const tombstones = { ...s.tombstones };
        for (const id of ids) tombstones[key(c, id)] = now;
        const gone = new Set(ids);
        return {
          [c]: (s[c] as { id: string }[]).filter((x) => !gone.has(x.id)),
          tombstones,
          dirty: addDirty(s.dirty, ids.map((id) => key(c, id))),
        } as Partial<State>;
      };
      /** Rewrite some records in place (bumping updatedAt) and mark them dirty. */
      const touch = <T extends { id: string; updatedAt?: number }>(c: CollectionName, list: T[], match: (x: T) => boolean, patch: (x: T) => T) => {
        const now = Date.now();
        const keys: string[] = [];
        const next = list.map((x) => {
          if (!match(x)) return x;
          keys.push(key(c, x.id));
          return { ...patch(x), updatedAt: now };
        });
        return [next, keys] as const;
      };

      return {
        ...initialData(),
        tombstones: {},
        dirty: [],

        saveTransaction: (t) => void put('transactions', t),
        deleteTransaction: (id) => set((s) => drop('transactions', [id], s)),
        importTransactions: (list) => {
          const s = get();
          const have = new Set(s.transactions.map((t) => t.id));
          const now = Date.now();
          // Imported rows get deterministic ids, so re-importing a statement skips duplicates.
          const fresh = list
            .filter((t) => t.id && !have.has(t.id) && !s.tombstones[key('transactions', t.id)])
            .map((t) => ({ ...t, id: t.id!, updatedAt: now }) as Transaction);
          if (!fresh.length) return 0;
          set((st) => ({
            transactions: byDateDesc([...st.transactions, ...fresh]),
            dirty: addDirty(st.dirty, fresh.map((t) => key('transactions', t.id))),
          }));
          return fresh.length;
        },

        saveCategory: (c) => void put('categories', c),
        deleteCategory: (id) =>
          set((s) => {
            const cat = s.categories.find((c) => c.id === id);
            // Keep history intact: move orphaned transactions to the "other" bucket.
            const fallback = cat?.type === 'income' ? 'other-inc' : 'other-exp';
            if (!cat || id === fallback) return s;
            const [transactions, txKeys] = touch('transactions', s.transactions, (t) => t.categoryId === id, (t) => ({ ...t, categoryId: fallback }));
            const [recurring, rKeys] = touch('recurring', s.recurring, (r) => r.categoryId === id, (r) => ({ ...r, categoryId: fallback }));
            const deadRules = s.rules.filter((r) => r.categoryId === id).map((r) => r.id);
            const afterRules = drop('rules', deadRules, s);
            const dropped = drop('categories', [id], { ...s, ...afterRules } as State);
            return { ...afterRules, ...dropped, transactions, recurring, dirty: addDirty(dropped.dirty!, [...txKeys, ...rKeys]) };
          }),

        saveAccount: (a) => void put('accounts', a),
        deleteAccount: (id) =>
          set((s) => {
            if (s.accounts.length <= 1) return s;
            const target = s.accounts.find((a) => a.id !== id)!.id;
            const [transactions, txKeys] = touch('transactions', s.transactions, (t) => t.accountId === id, (t) => ({ ...t, accountId: target }));
            const [recurring, rKeys] = touch('recurring', s.recurring, (r) => r.accountId === id, (r) => ({ ...r, accountId: target }));
            // Transfers touching the account lose their meaning; remove them.
            const deadTransfers = s.transfers.filter((t) => t.fromId === id || t.toId === id).map((t) => t.id);
            const afterAcc = drop('accounts', [id], s);
            const afterTr = drop('transfers', deadTransfers, { ...s, ...afterAcc } as State);
            return {
              ...afterAcc,
              ...afterTr,
              transactions,
              recurring,
              dirty: addDirty(afterTr.dirty!, [...txKeys, ...rKeys]),
            };
          }),

        saveTransfer: (t) => void put('transfers', t),
        deleteTransfer: (id) => set((s) => drop('transfers', [id], s)),

        saveRecurring: (r) => {
          const id = put('recurring', r);
          get().runRecurring();
          return id;
        },
        deleteRecurring: (id) => set((s) => drop('recurring', [id], s)),
        runRecurring: (now = new Date()) => {
          const s = get();
          const have = new Set(s.transactions.map((t) => t.id));
          const created: Transaction[] = [];
          const stamp = Date.now();
          for (const r of s.recurring) {
            if (!r.active) continue;
            const skip = r.skipBefore ? new Date(r.skipBefore) : null;
            for (const d of occurrencesUntil(r, now)) {
              if (skip && d < skip) continue;
              const id = recurringTxId(r, d);
              // Skip ones already made, or that the user deleted on purpose.
              if (have.has(id) || s.tombstones[key('transactions', id)]) continue;
              const at = new Date(d);
              at.setHours(9, 0, 0, 0);
              created.push({
                id,
                type: r.type,
                amount: r.amount,
                categoryId: r.categoryId,
                accountId: r.accountId,
                note: r.note,
                date: at.toISOString(),
                recurringId: r.id,
                updatedAt: stamp,
              });
            }
          }
          if (created.length) {
            set((st) => ({
              transactions: byDateDesc([...st.transactions, ...created]),
              dirty: addDirty(st.dirty, created.map((t) => key('transactions', t.id))),
            }));
          }
          return created.length;
        },

        saveGoal: (g) => void put('goals', g),
        deleteGoal: (id) => set((s) => drop('goals', [id], s)),
        contributeGoal: (id, delta) => {
          const g = get().goals.find((x) => x.id === id);
          if (g) put('goals', { ...g, saved: Math.max(0, Math.round((g.saved + delta) * 100) / 100) });
        },

        recategorize: (ids, categoryId) =>
          set((s) => {
            const wanted = new Set(ids);
            const [transactions, keys] = touch('transactions', s.transactions, (t) => wanted.has(t.id), (t) => ({ ...t, categoryId }));
            return { transactions, dirty: addDirty(s.dirty, keys) };
          }),
        saveRule: (r) => void put('rules', r),
        deleteRule: (id) => set((s) => drop('rules', [id], s)),

        updateSettings: (patch) =>
          set((s) => ({ settings: { ...s.settings, ...patch, updatedAt: Date.now() }, dirty: addDirty(s.dirty, ['settings']) })),

        loadDemo: () => {
          const s = get();
          const cash = s.accounts.find((a) => a.id === 'cash');
          // Demo spends some cash, so give that wallet a starting stash.
          if (cash && !cash.initialBalance) put('accounts', { ...cash, initialBalance: 40000 });
          get().importTransactions(demoTransactions());
          if (!s.settings.monthlyBudget) get().updateSettings({ monthlyBudget: 90000 });
          if (!s.goals.length) {
            put('goals', { name: 'Отпуск', icon: 'airplane', color: '#3299FF', target: 150000, saved: 64000 });
            put('goals', { name: 'Подушка безопасности', icon: 'shield-checkmark', color: '#00D09E', target: 300000, saved: 120000 });
          }
          if (!s.recurring.length) {
            // Rent and a subscription come from recurring payments, three months back.
            const start = new Date();
            start.setMonth(start.getMonth() - 3, 1);
            start.setHours(0, 0, 0, 0);
            put('recurring', {
              type: 'expense', amount: 45000, categoryId: 'home', accountId: 'card', note: 'Аренда',
              frequency: 'month', start: start.toISOString(), remindDays: 2, active: true,
            });
            put('recurring', {
              type: 'expense', amount: 799, categoryId: 'subs', accountId: 'card', note: 'Музыка',
              frequency: 'month', start: start.toISOString(), remindDays: 1, active: true,
            });
            get().runRecurring();
          }
          if (!s.transfers.length) {
            const d = new Date();
            d.setDate(d.getDate() - 6);
            put('transfers', { fromId: 'card', toId: 'cash', amount: 5000, note: 'Снял наличные', date: d.toISOString() });
          }
          for (const [id, budget] of [['cafe', 8000], ['shopping', 15000]] as const) {
            const cat = get().categories.find((x) => x.id === id);
            if (cat && !cat.budget) put('categories', { ...cat, budget });
          }
        },

        resetAll: () =>
          set((s) => {
            // Tombstone everything so the reset also reaches other devices.
            const now = Date.now();
            const tombstones = { ...s.tombstones };
            const keys: string[] = [];
            for (const c of COLLECTIONS) {
              for (const x of s[c] as { id: string }[]) {
                tombstones[key(c, x.id)] = now;
                keys.push(key(c, x.id));
              }
            }
            const fresh = initialData();
            // Built-in categories/accounts come back as new versions.
            for (const c of ['categories', 'accounts'] as const) {
              for (const x of fresh[c]) {
                delete tombstones[key(c, x.id)];
                (x as { updatedAt?: number }).updatedAt = now + 1;
              }
            }
            fresh.settings.updatedAt = now;
            return { ...fresh, tombstones, dirty: addDirty(s.dirty, [...keys, 'settings']) };
          }),

        wipeLocal: () => set({ ...initialData(), tombstones: {}, dirty: [] }),

        applyRemote: (c, docs) =>
          set((s) => {
            const list = [...(s[c] as { id: string; updatedAt?: number }[])];
            const index = new Map(list.map((x, i) => [x.id, i]));
            const tombstones = { ...s.tombstones };
            const removed = new Set<string>();
            let changed = false;
            for (const doc of docs) {
              const k = key(c, doc.id);
              const remoteAt = doc.updatedAt ?? 0;
              const i = index.get(doc.id);
              const localAt = i === undefined ? -1 : (list[i].updatedAt ?? 0);
              if (doc.deleted) {
                if (i !== undefined && localAt <= remoteAt) {
                  removed.add(doc.id);
                  changed = true;
                }
                if ((tombstones[k] ?? 0) < remoteAt) tombstones[k] = remoteAt;
                continue;
              }
              if ((tombstones[k] ?? -1) >= remoteAt) continue; // deleted here after that edit
              if (remoteAt <= localAt) continue; // local copy is newer or same
              const { deleted: _deleted, ...data } = doc;
              if (i === undefined) {
                index.set(doc.id, list.length);
                list.push(data as never);
              } else list[i] = data as never;
              delete tombstones[k];
              changed = true;
            }
            if (!changed) return { tombstones };
            const next = list.filter((x) => !removed.has(x.id));
            return { [c]: SORTED[c] ? byDateDesc(next as never) : next, tombstones } as Partial<State>;
          }),
        applyRemoteSettings: (remote) =>
          set((s) => ((remote.updatedAt ?? 0) > (s.settings.updatedAt ?? 0) ? { settings: { ...s.settings, ...remote } } : s)),
        markSynced: (keys) =>
          set((s) => {
            const done = new Set(keys);
            return { dirty: s.dirty.filter((k) => !done.has(k)) };
          }),
        markAllDirty: () =>
          set((s) => {
            const keys = ['settings'];
            for (const c of COLLECTIONS) for (const x of s[c] as { id: string }[]) keys.push(key(c, x.id));
            for (const k of Object.keys(s.tombstones)) keys.push(k);
            return { dirty: addDirty(s.dirty, keys) };
          }),
      };
    },
    {
      name: 'moneta-store',
      version: 4,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persisted, version) => {
        const s = persisted as State;
        if (version < 2) {
          // v2 redesign: built-in categories/accounts adopt the new palette.
          const recolor = <T extends { id: string; color: string }>(list: T[], defs: T[]) =>
            list.map((x) => ({ ...x, color: defs.find((d) => d.id === x.id)?.color ?? x.color }));
          s.categories = recolor(s.categories, defaultCategories);
          s.accounts = recolor(s.accounts, defaultAccounts);
          s.settings = { ...initialData().settings, ...s.settings };
        }
        if (version < 3) {
          // v3: transfers, recurring payments, goals and sync bookkeeping.
          s.transfers = s.transfers ?? [];
          s.recurring = s.recurring ?? [];
          s.goals = s.goals ?? [];
          s.tombstones = s.tombstones ?? {};
          s.dirty = s.dirty ?? [];
        }
        if (version < 4) s.rules = s.rules ?? [];
        return s;
      },
    },
  ),
);

/** Persisted state loads asynchronously; render nothing data-dependent until it has. */
export function useHydrated() {
  return useSyncExternalStore(
    (cb) => useStore.persist.onFinishHydration(cb),
    () => useStore.persist.hasHydrated(),
    () => false,
  );
}
