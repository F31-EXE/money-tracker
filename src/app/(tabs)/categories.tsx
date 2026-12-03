import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BudgetSummary } from '@/components/BudgetSummary';
import { HeaderButton, Progress, Segmented, SheetScreen, T, Tap } from '@/components/ui';
import { formatCompact, currencySymbol } from '@/lib/format';
import { budgetColor, byCategory } from '@/lib/stats';
import { useStore, type TxType } from '@/store';
import { useTheme } from '@/theme';

export default function Categories() {
  const { c } = useTheme();
  const categories = useStore((s) => s.categories);
  const transactions = useStore((s) => s.transactions);
  const currency = useStore((s) => s.settings.currency);
  const [type, setType] = useState<TxType>('expense');

  const totals = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of byCategory(transactions, categories, new Date(), type)) m.set(s.category.id, s.total);
    return m;
  }, [transactions, categories, type]);
  const list = categories.filter((x) => x.type === type);

  return (
    <SheetScreen
      title="Категории"
      right={<HeaderButton icon="add" label="Новая операция" onPress={() => router.push('/transaction/new')} />}
      header={<BudgetSummary />}
    >
      <Segmented
        value={type}
        onChange={setType}
        options={[
          { key: 'expense', label: 'Расходы' },
          { key: 'income', label: 'Доходы' },
        ]}
      />
      <View style={styles.grid}>
        {list.map((cat) => {
          const total = totals.get(cat.id) ?? 0;
          return (
            <Tap
              key={cat.id}
              onPress={() => router.push({ pathname: '/category/[id]', params: { id: cat.id } })}
              containerStyle={styles.cellBox}
              style={styles.cell}
            >
              <View style={[styles.tile, { backgroundColor: cat.color }]}>
                <Ionicons name={cat.icon as any} size={44} color="#FFFFFF" />
                {total ? (
                  <View style={[styles.badge, { backgroundColor: c.bg }]}>
                    <T v="caption" style={{ fontSize: 10 }}>
                      {formatCompact(total)} {currencySymbol(currency)}
                    </T>
                  </View>
                ) : null}
              </View>
              <T v="h3" numberOfLines={1} style={{ textAlign: 'center' }}>
                {cat.name}
              </T>
              {cat.budget ? (
                <View style={styles.budget}>
                  <Progress value={total / cat.budget} color={budgetColor(total / cat.budget, c)} track={c.surface} height={5} />
                </View>
              ) : null}
            </Tap>
          );
        })}
        <Tap
          onPress={() => router.push({ pathname: '/category/manage', params: { type } })}
          containerStyle={styles.cellBox}
          style={styles.cell}
        >
          <View style={[styles.tile, { backgroundColor: c.blueLight }]}>
            <Ionicons name="add" size={54} color="#FFFFFF" />
          </View>
          <T v="h3" style={{ textAlign: 'center' }}>
            Ещё
          </T>
        </Tap>
      </View>
      <T v="caption" faint style={{ textAlign: 'center', marginTop: 18 }}>
        Суммы на плитках — за текущий месяц
      </T>
      {type === 'expense' ? (
        <Tap onPress={() => router.push('/budgets')} containerStyle={{ alignSelf: 'center', marginTop: 10 }} style={styles.link}>
          <Ionicons name="speedometer-outline" size={16} color={c.income} />
          <T v="label" color={c.income}>
            Лимиты по категориям
          </T>
        </Tap>
      ) : null}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 24, rowGap: 22, marginHorizontal: -6 },
  cellBox: { width: '33.333%', paddingHorizontal: 6 },
  cell: { alignItems: 'center', gap: 14 },
  tile: { width: '100%', maxWidth: 110, aspectRatio: 1.08, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  budget: { width: '80%', maxWidth: 90, marginTop: -8 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8 },
  badge: { position: 'absolute', bottom: -8, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
});
