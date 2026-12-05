import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { dayKey, dayTitle, monthTitle, timeLabel } from '@/lib/dates';
import { formatMoney } from '@/lib/format';
import { signed } from '@/lib/stats';
import { useStore, type Transaction } from '@/store';
import { font, useTheme } from '@/theme';
import { IconBubble, T, Tap } from './ui';

const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

export function TransactionRow({ tx }: { tx: Transaction }) {
  const { c, mode } = useTheme();
  const category = useStore((s) => s.categories.find((x) => x.id === tx.categoryId));
  const account = useStore((s) => s.accounts.find((x) => x.id === tx.accountId));
  const currency = useStore((s) => s.settings.currency);
  const income = tx.type === 'income';
  const d = new Date(tx.date);
  const blue = mode === 'light' ? c.blueDeep : c.blue;
  return (
    <Tap
      scale={0.98}
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })}
      style={styles.row}
    >
      <IconBubble icon={category?.icon ?? 'help'} color={category?.color ?? c.blue} />
      {/* Stacked lines instead of columns, so nothing gets squeezed on narrow phones. */}
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.top}>
          <T v="h3" numberOfLines={1} style={{ flex: 1 }}>
            {category?.name ?? 'Без категории'}
          </T>
          <T v="h3" color={income ? c.text : blue} numberOfLines={1} style={styles.amount}>
            {formatMoney(signed(tx), currency, { sign: true })}
          </T>
        </View>
        {tx.note ? (
          <T v="caption" muted numberOfLines={2}>
            {tx.note}
          </T>
        ) : null}
        <T v="caption" color={blue} numberOfLines={1} style={{ fontFamily: font.semibold }}>
          {timeLabel(d)} · {d.getDate()} {MONTHS_GEN[d.getMonth()]}
          {account ? ` · ${account.name}` : ''}
        </T>
      </View>
    </Tap>
  );
}

type Group = { key: string; title: string; items: Transaction[]; total: number };

/** Transactions grouped by day or month, kit-style headers with an optional action icon. */
export function GroupedTransactions({
  items,
  by = 'day',
  onHeaderAction,
}: {
  items: Transaction[];
  by?: 'day' | 'month';
  onHeaderAction?: () => void;
}) {
  const { c } = useTheme();
  const currency = useStore((s) => s.settings.currency);
  const groups = useMemo(() => {
    const out: Group[] = [];
    for (const t of items) {
      const d = new Date(t.date);
      const key = by === 'day' ? dayKey(t.date) : `${d.getFullYear()}-${d.getMonth()}`;
      let g = out[out.length - 1];
      if (!g || g.key !== key) {
        g = { key, title: by === 'day' ? dayTitle(d) : monthTitle(d), items: [], total: 0 };
        out.push(g);
      }
      g.items.push(t);
      g.total += signed(t);
    }
    return out;
  }, [items, by]);

  return (
    <View style={{ gap: 18 }}>
      {groups.map((g, gi) => (
        <View key={g.key}>
          <View style={styles.header}>
            <T v="h3">{g.title}</T>
            {gi === 0 && onHeaderAction ? (
              <Pressable onPress={onHeaderAction} hitSlop={8} style={[styles.headerBtn, { backgroundColor: c.accent }]}>
                <Ionicons name="calendar-outline" size={17} color="#093030" />
              </Pressable>
            ) : (
              <T v="caption" faint>
                {formatMoney(g.total, currency, { sign: true })}
              </T>
            )}
          </View>
          <View style={{ gap: 6 }}>
            {g.items.map((t) => (
              <TransactionRow key={t.id} tx={t} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  amount: { flexShrink: 0, textAlign: 'right' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  headerBtn: { width: 32, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
