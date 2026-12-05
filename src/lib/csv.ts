import type { Category, Rule, TxType } from '@/store/types';
import { matchRule } from './rules';

/**
 * Bank statement import. Handles the CSV exports of Т-Банк and Сбербанк
 * plus any "date; amount; description" style file. Banks export in
 * Windows-1251 or UTF-8 with `;` separators and comma decimals.
 */

export type ParsedRow = {
  date: Date;
  amount: number; // positive
  type: TxType;
  description: string;
  bankCategory: string;
  /** Stable fingerprint, so importing the same statement twice skips duplicates. */
  key: string;
};

export type ParseResult = { bank: string; rows: ParsedRow[]; skipped: number };

// ---------- decoding ----------

/** Decodes bytes as UTF-8, falling back to Windows-1251 when that yields garbage. */
export function decodeText(bytes: Uint8Array) {
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (!utf8.includes('�')) return utf8.replace(/^﻿/, '');
  return decodeCp1251(bytes);
}

function decodeCp1251(bytes: Uint8Array) {
  // TextDecoder('windows-1251') isn't available in Hermes, so map by hand.
  const high =
    'ЂЃ‚ѓ„…†‡€‰Љ‹ЊЌЋЏђ‘’“”•–—\u0098™љ›њќћџ ЎўЈ¤Ґ¦§Ё©Є«¬­®Ї°±Ііґµ¶·ё№є»јЅѕї' +
    'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя';
  let out = '';
  for (const b of bytes) out += b < 0x80 ? String.fromCharCode(b) : high[b - 0x80];
  return out;
}

// ---------- CSV ----------

export function splitCsv(text: string): string[][] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim());
  if (!lines.length) return [];
  const head = lines[0];
  const sep = [';', ',', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows: string[][] = [];
  let cur: string[] = [];
  let field = '';
  let quoted = false;
  const src = lines.join('\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      cur.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      cur.push(field.trim());
      rows.push(cur);
      cur = [];
      field = '';
    } else field += ch;
  }
  cur.push(field.trim());
  rows.push(cur);
  return rows;
}

// ---------- values ----------

export function parseNumber(s: string) {
  const clean = s.replace(/[\s ]/g, '').replace(/[^\d,.\-−+]/g, '').replace('−', '-');
  if (!clean) return NaN;
  // "1 234,56" / "1,234.56" / "-1234.56"
  const lastComma = clean.lastIndexOf(',');
  const lastDot = clean.lastIndexOf('.');
  let normal = clean;
  if (lastComma > lastDot) normal = clean.replace(/\./g, '').replace(',', '.');
  else normal = clean.replace(/,/g, '');
  return parseFloat(normal);
}

export function parseDate(s: string): Date | null {
  const t = s.trim();
  let m = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return new Date(y, Number(m[2]) - 1, Number(m[1]), Number(m[4] ?? 12), Number(m[5] ?? 0), Number(m[6] ?? 0));
  }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 12), Number(m[5] ?? 0), Number(m[6] ?? 0));
  return null;
}

// ---------- column detection ----------

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const find = (header: string[], ...patterns: RegExp[]) => {
  for (const p of patterns) {
    const i = header.findIndex((h) => p.test(norm(h)));
    if (i >= 0) return i;
  }
  return -1;
};

type Columns = { date: number; amount: number; income: number; expense: number; description: number; category: number; status: number; currency: number };

function detect(header: string[]): { bank: string; cols: Columns } | null {
  const cols: Columns = {
    date: find(header, /^дата операции/, /^дата/, /date/),
    amount: find(header, /^сумма операции$/, /^сумма платежа$/, /^сумма в валюте счета/, /^сумма операции/, /^сумма/, /amount/),
    income: find(header, /приход|поступлени|зачислени|^кредит/),
    expense: find(header, /расход|списани|^дебет/),
    description: find(header, /^описание/, /назначение/, /^контрагент/, /description|payee/, /^комментарий/),
    category: find(header, /^категория/, /category/),
    status: find(header, /^статус/),
    currency: find(header, /^валюта операции/, /^валюта/),
  };
  if (cols.date < 0 || (cols.amount < 0 && cols.income < 0 && cols.expense < 0)) return null;
  const h = header.map(norm).join('|');
  const bank = /номер карты.*статус|кэшбэк|бонусы \(включая кэшбэк\)/.test(h)
    ? 'Т-Банк'
    : /дата обработки|сумма в валюте счета|остаток по счету/.test(h)
      ? 'Сбербанк'
      : 'CSV';
  return { bank, cols };
}

// ---------- parse ----------

export function parseStatement(text: string): ParseResult {
  const table = splitCsv(text);
  // The header may be preceded by a few lines of account info.
  let headerAt = -1;
  let found: ReturnType<typeof detect> = null;
  for (let i = 0; i < Math.min(table.length, 25); i++) {
    found = detect(table[i]);
    if (found) {
      headerAt = i;
      break;
    }
  }
  if (!found) throw new Error('Не нашли колонки с датой и суммой. Проверьте, что это выписка в CSV.');
  const { bank, cols } = found;

  type Raw = { date: Date; amount: number; raw: string; description: string; bankCategory: string };
  const raws: Raw[] = [];
  let skipped = 0;
  for (const r of table.slice(headerAt + 1)) {
    const at = (i: number) => (i >= 0 ? (r[i] ?? '') : '');
    const date = parseDate(at(cols.date));
    const status = norm(at(cols.status));
    if (!date || /отклон|ошибк|failed/.test(status)) {
      skipped++;
      continue;
    }
    let amount = cols.amount >= 0 ? parseNumber(at(cols.amount)) : NaN;
    if (Number.isNaN(amount)) {
      // Separate income / expense columns.
      const inc = parseNumber(at(cols.income));
      const exp = parseNumber(at(cols.expense));
      amount = (Number.isNaN(inc) ? 0 : Math.abs(inc)) - (Number.isNaN(exp) ? 0 : Math.abs(exp));
    }
    if (!amount || Number.isNaN(amount)) {
      skipped++;
      continue;
    }
    raws.push({ date, amount, raw: at(cols.amount), description: at(cols.description).replace(/\s+/g, ' ').slice(0, 120), bankCategory: at(cols.category) });
  }

  // Sign convention is decided per file: negatives = expenses (Т-Банк), or
  // all positive with "+" marking income (Сбер); no signs at all = expenses.
  const hasNegative = raws.some((x) => x.amount < 0);
  const hasPlus = raws.some((x) => /^\s*\+/.test(x.raw));
  const rows: ParsedRow[] = [];
  const seen = new Map<string, number>();
  for (const x of raws) {
    const type: TxType = hasNegative ? (x.amount < 0 ? 'expense' : 'income') : hasPlus && /^\s*\+/.test(x.raw) ? 'income' : 'expense';
    const base = `${x.date.getTime()}|${Math.abs(x.amount).toFixed(2)}|${x.description.toLowerCase()}`;
    // Identical rows (two coffees in the same minute) stay distinct.
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    rows.push({
      date: x.date,
      amount: Math.round(Math.abs(x.amount) * 100) / 100,
      type,
      description: x.description,
      bankCategory: x.bankCategory,
      key: `${base}|${n}`,
    });
  }
  return { bank, rows, skipped };
}

// ---------- categories ----------

const keywordRules: [RegExp, string][] = [
  [/супермаркет|продукт|пятерочк|перекрест|магнит|вкусвилл|лента|ашан|дикси|азбука|окей|metro|самокат|food|grocer/, 'food'],
  [/ресторан|кафе|кофе|фастфуд|(^|\s)бар(\s|$)|coffee|burger|kfc|вкусно|шоколадниц|додо|якитория|restaurant|cafe/, 'cafe'],
  [/такси|транспорт|метро|каршеринг|топливо|азс|лукойл|газпромнефть|роснефть|yandex.?go|uber|парковк|авто/, 'transport'],
  [/жкх|коммунал|аренд|квартплат|электроэнерг|интернет|связь|мтс|билайн|мегафон|теле2|ростелеком/, 'home'],
  [/одежд|обув|маркетплейс|wildberries|ozon|озон|вайлдберриз|lamoda|dns|м\.видео|эльдорадо|ikea|leroy|леруа|хозтовар/, 'shopping'],
  [/аптек|медицин|здоровь|клиник|стоматолог|фитнес|спорт/, 'health'],
  [/кино|развлечен|театр|концерт|(^|\s)игр(ы|а)?(\s|$)|steam|playstation|книг/, 'fun'],
  [/подписк|yandex.?plus|яндекс плюс|кинопоиск|ivi|okko|spotify|apple\.com|google|netflix|youtube/, 'subs'],
  [/путешеств|авиа|отел|ржд|аэрофлот|booking|туту|ostrovok|airbnb/, 'travel'],
  [/зарплат|заработн|аванс|salary/, 'salary'],
  [/кэшбэк|кешбэк|cashback|бонус|процент|вклад|инвест|дивиденд/, 'invest'],
];

/** Guess a category from the bank's own category and the description. */
export function guessCategory(row: ParsedRow, categories: Category[], rules: Rule[] = []) {
  // The user's own rules win over any guessing.
  const ruled = matchRule(rules, row.type, row.description);
  if (ruled && categories.some((c) => c.id === ruled)) return ruled;
  const text = norm(`${row.bankCategory} ${row.description}`);
  const ofType = categories.filter((c) => c.type === row.type);
  // A user category whose name appears in the text wins.
  const byName = ofType.find((c) => c.name.length > 2 && text.includes(norm(c.name)));
  if (byName) return byName.id;
  for (const [re, id] of keywordRules) {
    if (re.test(text) && ofType.some((c) => c.id === id)) return id;
  }
  return row.type === 'income' ? 'other-inc' : 'other-exp';
}

/** Transfers between own cards look like income/expense; flag them so the user can skip them. */
export const looksLikeTransfer = (row: ParsedRow) =>
  /перевод между (своими )?счетами|между своими|пополнение.*(карты|счета).*с (карты|счета)|внутренний перевод/.test(norm(`${row.bankCategory} ${row.description}`));

/** Deterministic transaction id for an imported row. */
export function importId(key: string) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < key.length; i++) {
    const ch = key.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 16777619);
    h2 = Math.imul(h2 ^ ch, 2246822507);
  }
  return `imp_${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}
