import type { Rule, TxType } from '@/store/types';

/**
 * Category rules: "operations described like X go to category Y".
 * Descriptions are normalised so "ПЯТЁРОЧКА 1234 Moscow" and
 * "Пятерочка 5678 MOSCOW" land in one group.
 */
export function noteKey(note: string) {
  return note
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я\s]/g, ' ')
    .replace(/\b(rus|ru|moscow|москва|spb|санкт|петербург)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Same rule → same id on every device, so syncing never duplicates it. */
export function ruleId(type: TxType, key: string) {
  let h = 0x811c9dc5;
  const s = `${type}|${key}`;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return `rule_${(h >>> 0).toString(36)}`;
}

/** Category for a description, if a rule covers it (exact key first, then contained phrase). */
export function matchRule(rules: Rule[], type: TxType, note: string) {
  const key = noteKey(note);
  if (!key) return undefined;
  const ofType = rules.filter((r) => r.type === type);
  return (ofType.find((r) => r.key === key) ?? ofType.find((r) => r.key.length >= 4 && key.includes(r.key)))?.categoryId;
}
