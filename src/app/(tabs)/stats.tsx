import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BudgetSummary } from '@/components/BudgetSummary';
import { Donut, IncomeExpenseChart } from '@/components/charts';
import { Card, Empty, HeaderButton, IconBubble, Progress, SectionHeader, Segmented, SheetScreen, T, Tap } from '@/components/ui';
import { formatMoney, plural } from '@/lib/format';
import { buckets, periodOptions, rangeLabel, type Period } from '@/lib/period';
import { byCategoryWhere } from '@/lib/stats';
import { useStore } from '@/store';
import { font, useTheme } from '@/theme';

export default function Stats() {
  const { c, mode } = useTheme();
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const currency = useStore((s) => s.settings.currency);
  const [period, setPeriod] = useState<Period>('day');

  const data = useMemo(() => buckets(transactions, period), [transactions, period]);
  const from = data[0].from;
  const income = data.reduce((s, b) => s + b.income, 0);
  const expense = data.reduce((s, b) => s + b.expense, 0);
  const slices = useMemo(
    () => byCategoryWhere(transactions, categories, 'expense', (d) => d >= from),
    [transactions, categories, from],
  );
  const blue = mode === 'light' ? c.blueDeep : c.blue;

  return (
    <SheetScreen
      title="Аналитика"
      right={<HeaderButton icon="add" label="Новая операция" onPress={() => router.push('/transaction/new')} />}
      header={<BudgetSummary />}
    >
      <Segmented value={period} onChange={setPeriod} options={periodOptions} />

      <Card style={{ marginTop: 20 }}>
        <View style={styles.cardHead}>
          <T v="h3">Доходы и расходы</T>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Legend color={c.accent} label="Доход" />
            <Legend color={blue} label="Расход" />
          </View>
        </View>
        <IncomeExpenseChart data={data} />
      </Card>

      <View style={styles.kpis}>
        <Kpi icon="arrow-up-outline" color={c.income} label="Доходы" value={formatMoney(income, currency)} />
        <Kpi icon="arrow-down-outline" color={blue} label="Расходы" value={formatMoney(expense, currency)} valueColor={blue} />
      </View>
      <T v="caption" faint style={{ textAlign: 'center', marginTop: 4 }}>
        {rangeLabel[period]}
      </T>

      <SectionHeader title="Куда ушли деньги" />
      {slices.length ? (
        <>
          <View style={{ alignItems: 'center', marginBottom: 18 }}>
            <Donut data={slices.map((s) => ({ value: s.total, color: s.category.color }))} size={190} stroke={20}>
              <T v="caption" muted>
                Потрачено
              </T>
              <T v="h3" style={{ fontFamily: font.semibold, fontSize: 17 }}>
                {formatMoney(expense, currency)}
              </T>
            </Donut>
          </View>
          <View style={{ gap: 14 }}>
            {slices.map((s) => (
              <Tap
                key={s.category.id}
                scale={0.98}
                onPress={() =>
                  router.push({ pathname: '/category/[id]', params: { id: s.category.id, from: from.toISOString(), range: rangeLabel[period] } })
                }
                style={styles.catRow}
              >
                <IconBubble icon={s.category.icon} color={s.category.color} size={44} />
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={styles.between}>
                    <T v="h3">{s.category.name}</T>
                    <T v="h3" color={blue}>
                      {formatMoney(s.total, currency)}
                    </T>
                  </View>
                  <Progress value={s.share} color={s.category.color} track={c.surface} />
                  <T v="caption" faint>
                    {Math.round(s.share * 100)}% · {s.count} {plural(s.count, ['операция', 'операции', 'операций'])}
                  </T>
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
              </Tap>
            ))}
          </View>
        </>
      ) : (
        <Empty icon="pie-chart-outline" title="Нет расходов" text="За выбранный период расходов не было." />
      )}
    </SheetScreen>
  );
}

function Kpi({ icon, color, label, value, valueColor }: { icon: string; color: string; label: string; value: string; valueColor?: string }) {
  return (
    <View style={styles.kpi}>
      <View style={[styles.kpiIcon, { borderColor: color }]}>
        <Ionicons name={icon as any} size={18} color={color} style={{ transform: [{ rotate: icon.startsWith('arrow-up') ? '45deg' : '-45deg' }] }} />
      </View>
      <T v="h3">{label}</T>
      <T v="h2" color={valueColor} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <T v="caption" muted>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  kpis: { flexDirection: 'row', marginTop: 22 },
  kpi: { flex: 1, alignItems: 'center', gap: 4 },
  kpiIcon: { width: 30, height: 30, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
