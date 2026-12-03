import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { cleanAmount, parseAmount } from '@/components/forms';
import { IconBubble, Progress, SectionHeader, SheetScreen, T } from '@/components/ui';
import { monthTitle } from '@/lib/dates';
import { currencySymbol, formatMoney } from '@/lib/format';
import { budgetColor, categorySpent, monthTotals } from '@/lib/stats';
import { useStore, type Category } from '@/store';
import { font, useTheme } from '@/theme';

function LimitInput({ value, onCommit }: { value: number; onCommit: (n: number) => void }) {
  const { c } = useTheme();
  const currency = useStore((s) => s.settings.currency);
  const [text, setText] = useState(value ? String(value) : '');
  return (
    <View style={[styles.limit, { backgroundColor: c.bg }]}>
      <TextInput
        value={text}
        onChangeText={(v) => setText(cleanAmount(v, 8))}
        onBlur={() => onCommit(parseAmount(text))}
        onSubmitEditing={() => onCommit(parseAmount(text))}
        placeholder="без лимита"
        placeholderTextColor={c.textFaint}
        keyboardType="decimal-pad"
        returnKeyType="done"
        style={[styles.limitInput, { color: c.text }]}
      />
      <T v="caption" muted>
        {currencySymbol(currency)}
      </T>
    </View>
  );
}

export default function Budgets() {
  const { c } = useTheme();
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const saveCategory = useStore((s) => s.saveCategory);
  const now = new Date();

  const spent = useMemo(() => categorySpent(transactions, new Date()), [transactions]);
  const month = useMemo(() => monthTotals(transactions, new Date()), [transactions]);
  const expense = categories.filter((x) => x.type === 'expense');
  // Categories with limits first, most stretched on top.
  const sorted = [...expense].sort((a, b) => {
    const ra = a.budget ? (spent.get(a.id) ?? 0) / a.budget : -1;
    const rb = b.budget ? (spent.get(b.id) ?? 0) / b.budget : -1;
    return rb - ra || (spent.get(b.id) ?? 0) - (spent.get(a.id) ?? 0);
  });
  const limited = expense.filter((x) => x.budget);
  const over = limited.filter((x) => (spent.get(x.id) ?? 0) > x.budget!).length;
  const total = settings.monthlyBudget;

  const setLimit = (cat: Category, n: number) => {
    if ((cat.budget ?? 0) !== n) saveCategory({ ...cat, budget: n || undefined });
  };

  return (
    <SheetScreen
      back
      title="Бюджеты"
      bottomSpace={40}
      header={
        <View style={{ marginTop: 20, gap: 10 }}>
          <View style={styles.headRow}>
            <T v="caption" color={c.headerMuted}>
              {monthTitle(now)}
            </T>
            <T v="caption" color={c.headerMuted}>
              {limited.length ? (over ? `превышено: ${over}` : 'все лимиты в норме') : 'лимиты по категориям не заданы'}
            </T>
          </View>
          <T v="display" color={c.headerText}>
            {formatMoney(month.expense, settings.currency)}
          </T>
          {total ? (
            <>
              <Progress value={month.expense / total} color={month.expense > total ? '#FF6B6B' : c.spark} track={c.trackFill} height={12} />
              <T v="caption" color={c.headerMuted}>
                {month.expense <= total
                  ? `Осталось ${formatMoney(total - month.expense, settings.currency)} из ${formatMoney(total, settings.currency)}`
                  : `Перерасход ${formatMoney(month.expense - total, settings.currency)}`}
              </T>
            </>
          ) : null}
        </View>
      }
    >
      <View style={[styles.card, { backgroundColor: c.surface }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="h3">Общий бюджет на месяц</T>
          <T v="caption" muted>
            Показывается в шапке главного экрана
          </T>
        </View>
        <LimitInput value={total} onCommit={(n) => n !== total && update({ monthlyBudget: n })} />
      </View>

      <SectionHeader title="По категориям" />
      <View style={{ gap: 10 }}>
        {sorted.map((cat) => {
          const s = spent.get(cat.id) ?? 0;
          const ratio = cat.budget ? s / cat.budget : 0;
          return (
            <View key={cat.id} style={[styles.catCard, { backgroundColor: c.surface }]}>
              <View style={styles.catTop}>
                <IconBubble icon={cat.icon} color={cat.color} size={42} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="h3" numberOfLines={1}>
                    {cat.name}
                  </T>
                  <T v="caption" muted numberOfLines={1}>
                    {cat.budget
                      ? s > cat.budget
                        ? `Перерасход ${formatMoney(s - cat.budget, settings.currency)}`
                        : `Потрачено ${formatMoney(s, settings.currency)} · осталось ${formatMoney(cat.budget - s, settings.currency)}`
                      : `Потрачено ${formatMoney(s, settings.currency)}`}
                  </T>
                </View>
                <LimitInput value={cat.budget ?? 0} onCommit={(n) => setLimit(cat, n)} />
              </View>
              {cat.budget ? <Progress value={ratio} color={budgetColor(ratio, c)} track={c.bg} height={8} /> : null}
            </View>
          );
        })}
      </View>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', justifyContent: 'space-between' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, padding: 16 },
  catCard: { borderRadius: 22, padding: 12, gap: 12 },
  catTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  limit: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, paddingHorizontal: 10, height: 40, width: 120, gap: 4 },
  limitInput: { flex: 1, minWidth: 0, width: '100%', fontFamily: font.semibold, fontSize: 14, textAlign: 'right', padding: 0, outlineStyle: 'none' } as any,
});
