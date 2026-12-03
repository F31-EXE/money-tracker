import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BudgetSummary } from '@/components/BudgetSummary';
import { Ring } from '@/components/charts';
import { TransactionRow } from '@/components/TransactionList';
import { Button, Empty, HeaderButton, SectionHeader, Segmented, SheetScreen, T, Tap } from '@/components/ui';
import { formatMoney } from '@/lib/format';
import { inPeriod, type Period } from '@/lib/period';
import { byCategoryWhere, monthTotals } from '@/lib/stats';
import { useStore } from '@/store';
import { font, radius, useTheme } from '@/theme';

function greeting() {
  const h = new Date().getHours();
  if (h < 6) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}

export default function Home() {
  const { c } = useTheme();
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const { currency, name, homeGoalId } = useStore((s) => s.settings);
  const goals = useStore((s) => s.goals);
  const goal = goals.find((g) => g.id === homeGoalId) ?? goals[0];
  const loadDemo = useStore((s) => s.loadDemo);
  const [period, setPeriod] = useState<Exclude<Period, 'year'>>('month');

  const month = useMemo(() => monthTotals(transactions, new Date()), [transactions]);
  const week = useMemo(() => {
    const inWeek = transactions.filter((t) => inPeriod(t, 'week'));
    const income = inWeek.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const top = byCategoryWhere(inWeek, categories, 'expense', () => true)[0];
    return { income, top };
  }, [transactions, categories]);
  const list = useMemo(() => transactions.filter((t) => inPeriod(t, period)).slice(0, 8), [transactions, period]);
  const savings = month.income ? Math.max(0, month.net / month.income) : 0;

  return (
    <SheetScreen
      left={
        <View>
          <T v="h2" color={c.headerText}>
            Привет{name ? `, ${name}` : ''}!
          </T>
          <T v="sub" color={c.headerText}>
            {greeting()}
          </T>
        </View>
      }
      right={<HeaderButton icon="add" label="Новая операция" onPress={() => router.push('/transaction/new')} />}
      header={<BudgetSummary />}
    >
      <View style={[styles.hero, { backgroundColor: c.accent }]}>
        {/* The ring tracks a savings goal; without goals it shows the month's savings rate. */}
        <Tap
          scale={0.95}
          onPress={() => router.push(goal ? `/goals/${goal.id}` : '/goals')}
          containerStyle={styles.heroLeft}
          style={{ alignItems: 'center' }}
        >
          <Ring value={goal ? goal.saved / goal.target : savings} size={76} stroke={3.5} color={c.blueDeep} track="#F1FFF3">
            {goal ? <Ionicons name={goal.icon as any} size={22} color="#052224" /> : null}
            <T v={goal ? 'caption' : 'h3'} color="#052224" style={{ fontFamily: font.semibold }}>
              {Math.round((goal ? goal.saved / goal.target : savings) * 100)}%
            </T>
          </Ring>
          <T v="caption" color="#052224" style={{ textAlign: 'center', marginTop: 6 }} numberOfLines={2}>
            {goal ? goal.name : 'Сбережения\nза месяц'}
          </T>
        </Tap>
        <View style={styles.heroDivider} />
        <View style={{ flex: 1, gap: 12 }}>
          <View style={styles.heroStat}>
            <Ionicons name="cash-outline" size={30} color="#052224" />
            <View style={{ flex: 1 }}>
              <T v="caption" color="#052224">
                Доход за неделю
              </T>
              <T v="h3" color="#052224" style={{ fontFamily: font.semibold }} numberOfLines={1}>
                {formatMoney(week.income, currency)}
              </T>
            </View>
          </View>
          <View style={styles.heroLine} />
          <View style={styles.heroStat}>
            <Ionicons name={(week.top?.category.icon ?? 'restaurant-outline') as any} size={28} color="#052224" />
            <View style={{ flex: 1 }}>
              <T v="caption" color="#052224" numberOfLines={1}>
                {week.top ? `${week.top.category.name} за неделю` : 'Расходы за неделю'}
              </T>
              <T v="h3" color={c.blueDeep} style={{ fontFamily: font.semibold }} numberOfLines={1}>
                {week.top ? '−' + formatMoney(week.top.total, currency) : formatMoney(0, currency)}
              </T>
            </View>
          </View>
        </View>
      </View>

      <Segmented
        style={{ marginTop: 24 }}
        value={period}
        onChange={setPeriod}
        options={[
          { key: 'day', label: 'День' },
          { key: 'week', label: 'Неделя' },
          { key: 'month', label: 'Месяц' },
        ]}
      />

      {list.length ? (
        <>
          <View style={{ marginTop: 18, gap: 6 }}>
            {list.map((t) => (
              <TransactionRow key={t.id} tx={t} />
            ))}
          </View>
          <SectionHeader title="" action="Все операции →" onAction={() => router.push('/(tabs)/history')} />
        </>
      ) : transactions.length ? (
        <Empty icon="calendar-outline" title="Тишина" text="За этот период операций нет." />
      ) : (
        <Empty icon="wallet-outline" title="Пока пусто" text="Добавьте первую операцию или загрузите демо-данные, чтобы осмотреться.">
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <Button title="Добавить" icon="add" onPress={() => router.push('/transaction/new')} />
            <Button title="Демо" kind="ghost" icon="sparkles" onPress={loadDemo} />
          </View>
        </Empty>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: 22, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  heroLeft: { width: 96 },
  heroDivider: { width: 2, alignSelf: 'stretch', backgroundColor: '#F1FFF3', marginHorizontal: 16, borderRadius: 1 },
  heroStat: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroLine: { height: 2, backgroundColor: '#F1FFF3', borderRadius: 1 },
});
