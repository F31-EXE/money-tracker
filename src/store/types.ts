export type TxType = 'expense' | 'income';

/** Every synced record carries the time of its last local change (ms). */
type Synced = { updatedAt?: number };

export type Category = Synced & {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TxType;
  /** Monthly limit for expense categories; 0 / undefined = none. */
  budget?: number;
};

export type Account = Synced & {
  id: string;
  name: string;
  icon: string;
  color: string;
  initialBalance: number;
};

export type Transaction = Synced & {
  id: string;
  type: TxType;
  amount: number;
  categoryId: string;
  accountId: string;
  note: string;
  /** ISO timestamp */
  date: string;
  /** Set when created by a recurring payment. */
  recurringId?: string;
  /** Set when imported from a bank statement. */
  importId?: string;
};

/** Money moved between own accounts: changes balances, not income/expense. */
export type Transfer = Synced & {
  id: string;
  fromId: string;
  toId: string;
  amount: number;
  note: string;
  date: string;
};

export type Frequency = 'week' | 'month' | 'year';

export type Recurring = Synced & {
  id: string;
  type: TxType;
  amount: number;
  categoryId: string;
  accountId: string;
  note: string;
  frequency: Frequency;
  /** First occurrence, ISO date (local midnight). Later ones repeat from it. */
  start: string;
  /** Days before a charge to send a reminder; -1 = no reminder. */
  remindDays: number;
  active: boolean;
  /** Charges before this ISO date are not generated (set when resuming from pause). */
  skipBefore?: string;
};

export type Goal = Synced & {
  id: string;
  name: string;
  icon: string;
  color: string;
  target: number;
  saved: number;
  /** Optional ISO date to reach the target by. */
  deadline?: string;
};

/** "Operations described like `key` belong to `categoryId`" — learned when sorting, used on import. */
export type Rule = Synced & {
  id: string;
  type: TxType;
  /** Normalised description, see noteKey(). */
  key: string;
  /** Description as the user saw it. */
  label: string;
  categoryId: string;
};

export type ThemePref = 'system' | 'dark' | 'light';

export type Settings = {
  currency: string;
  theme: ThemePref;
  /** Monthly spending limit, 0 = disabled */
  monthlyBudget: number;
  /** Shown in the greeting and on the profile */
  name: string;
  /** Goal shown in the home ring; falls back to the first goal. */
  homeGoalId?: string;
  updatedAt?: number;
};

/** Collections that sync one document per record. */
export const COLLECTIONS = ['transactions', 'categories', 'accounts', 'transfers', 'recurring', 'goals', 'rules'] as const;
export type CollectionName = (typeof COLLECTIONS)[number];
