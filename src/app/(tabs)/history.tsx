import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GroupedTransactions } from '@/components/TransactionList';
import { Button, Empty, HeaderButton, SheetScreen, T, Tap } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { totalBalance } from '@/lib/stats';
import { useStore, type TxType } from '@/store';
import { font, radius, useTheme } from '@/theme';

const PAGE = 60;

export default function History() {
  const { c, mode } = useTheme();
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.settings.currency);
  const [filter, setFilter] = useState<TxType | null>(null);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const income = useMemo(() => transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0), [transactions]);
  const expense = useMemo(() => transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0), [transactions]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filter && t.type !== filter) return false;
      if (!q) return true;
      const cat = categories.find((x) => x.id === t.categoryId)?.name ?? '';
      return t.note.toLowerCase().includes(q) || cat.toLowerCase().includes(q) || String(t.amount).includes(q);
    });
  }, [transactions, categories, filter, query]);

  const toggle = (t: TxType) => {
    setFilter((f) => (f === t ? null : t));
    setLimit(PAGE);
  };
  const blue = mode === 'light' ? c.blueDeep : c.blue;

  const statCard = (type: TxType) => {
    const active = filter === type;
    const isIncome = type === 'income';
    const fg = active ? '#FFFFFF' : c.text;
    return (
      <Tap
        onPress={() => toggle(type)}
        containerStyle={{ flex: 1 }}
        style={[styles.stat, { backgroundColor: active ? (isIncome ? c.income : c.blueDeep) : c.bg }]}
      >
        <View style={[styles.statIcon, { borderColor: active ? '#FFFFFF' : isIncome ? c.income : blue }]}>
          <Ionicons
            name={isIncome ? 'arrow-up-outline' : 'arrow-down-outline'}
            size={18}
            color={active ? '#FFFFFF' : isIncome ? c.income : blue}
            style={{ transform: [{ rotate: isIncome ? '45deg' : '-45deg' }] }}
          />
        </View>
        <T v="h3" color={fg}>
          {isIncome ? 'Доходы' : 'Расходы'}
        </T>
        <T v="h2" color={active ? '#FFFFFF' : isIncome ? c.text : blue} numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(isIncome ? income : expense, currency)}
        </T>
      </Tap>
    );
  };

  return (
    <SheetScreen
      title="Операции"
      right={<HeaderButton icon="add" label="Новая операция" onPress={() => router.push('/transaction/new')} />}
      header={
        <View style={{ marginTop: 24, gap: 12 }}>
          <View style={[styles.balance, { backgroundColor: c.bg }]}>
            <T v="h3">Общий баланс</T>
            <T v="display" style={{ fontSize: 26 }}>
              {formatMoney(totalBalance(transactions, accounts), currency)}
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {statCard('income')}
            {statCard('expense')}
          </View>
        </View>
      }
    >
      <View style={[styles.search, { backgroundColor: c.surface }]}>
        <Ionicons name="search" size={18} color={c.textMuted} />
        <TextInput
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setLimit(PAGE);
          }}
          placeholder="Поиск по заметкам и категориям"
          placeholderTextColor={c.textFaint}
          style={[styles.input, { color: c.text }]}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={10}>
            <Ionicons name="close" size={18} color={c.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={{ marginTop: 22 }}>
        {items.length ? (
          <>
            <GroupedTransactions items={items.slice(0, limit)} by="month" />
            {items.length > limit ? (
              <Button title="Показать ещё" kind="ghost" onPress={() => setLimit((l) => l + PAGE)} style={{ marginTop: 18 }} />
            ) : null}
          </>
        ) : (
          <Empty
            icon={query ? 'search' : 'swap-horizontal-outline'}
            title={query ? 'Ничего не найдено' : 'Нет операций'}
            text={query ? 'Попробуйте другой запрос.' : 'Добавьте первую операцию кнопкой «+».'}
          />
        )}
      </View>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  balance: { borderRadius: 15, paddingVertical: 14, alignItems: 'center', gap: 2 },
  stat: { borderRadius: 15, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center', gap: 2 },
  statIcon: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.md, paddingHorizontal: 18, height: 46 },
  input: { flex: 1, fontFamily: font.regular, fontSize: 14, height: '100%', outlineStyle: 'none' } as any,
});
