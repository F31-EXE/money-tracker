import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { formatMoney } from '@/lib/format';
import { monthTotals, totalBalance } from '@/lib/stats';
import { useStore } from '@/store';
import { font, useTheme } from '@/theme';
import { T } from './ui';

/** Balance / expense pair + budget bar that sits in the coloured header. */
export function BudgetSummary() {
  const { c, mode } = useTheme();
  const transactions = useStore((s) => s.transactions);
  const accounts = useStore((s) => s.accounts);
  const { currency, monthlyBudget } = useStore((s) => s.settings);

  const balance = totalBalance(transactions, accounts);
  const month = monthTotals(transactions, new Date());
  // Without a budget, compare spending to this month's income instead.
  const limit = monthlyBudget || month.income;
  const ratio = limit ? month.expense / limit : 0;
  const pct = Math.round(ratio * 100);

  let message: string;
  let icon = 'checkbox-outline';
  if (!limit) message = 'Задайте месячный бюджет в профиле';
  else if (!monthlyBudget) message = `${pct}% дохода потрачено в этом месяце`;
  else if (ratio < 0.5) message = `${pct}% бюджета. Отличный темп!`;
  else if (ratio < 0.8) message = `${pct}% бюджета. Всё под контролем`;
  else if (ratio <= 1) {
    message = `${pct}% бюджета. Пора притормозить`;
    icon = 'alert-circle-outline';
  } else {
    message = `Бюджет превышен на ${formatMoney(month.expense - monthlyBudget, currency)}`;
    icon = 'alert-circle-outline';
  }

  const expenseColor = mode === 'light' ? c.blueDeep : c.blue;

  return (
    <View style={{ marginTop: 26 }}>
      <View style={styles.row}>
        <View style={styles.col}>
          <View style={styles.label}>
            <Ionicons name="trending-up-outline" size={14} color={c.headerText} />
            <T v="caption" color={c.headerText}>
              Общий баланс
            </T>
          </View>
          <T v="display" color="#FFFFFF" style={{ fontSize: 24 }} numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(balance, currency)}
          </T>
        </View>
        <View style={[styles.divider, { backgroundColor: c.headerText + '55' }]} />
        <View style={styles.col}>
          <View style={styles.label}>
            <Ionicons name="trending-down-outline" size={14} color={c.headerText} />
            <T v="caption" color={c.headerText}>
              Расходы за месяц
            </T>
          </View>
          <T v="display" color={expenseColor} style={{ fontSize: 24 }} numberOfLines={1} adjustsFontSizeToFit>
            {month.expense ? '−' : ''}
            {formatMoney(month.expense, currency)}
          </T>
        </View>
      </View>

      <View style={[styles.bar, { backgroundColor: c.track }]}>
        <View style={[styles.fill, { width: `${Math.max(16, Math.min(100, pct))}%`, backgroundColor: ratio > 1 ? c.blueDeep : c.trackFill }]}>
          <T v="caption" color={c.spark} style={{ fontFamily: font.semibold }}>
            {pct}%
          </T>
        </View>
        <T v="caption" color="#052224" style={styles.limit} numberOfLines={1}>
          {limit ? formatMoney(limit, currency) : '—'}
        </T>
      </View>

      <View style={[styles.label, { marginTop: 12 }]}>
        <Ionicons name={icon as any} size={16} color={c.headerText} />
        <T v="sub" color={c.headerText} style={{ fontSize: 15 }}>
          {message}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  col: { flex: 1, gap: 4 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  divider: { width: 1, height: 44, marginHorizontal: 18 },
  bar: { height: 27, borderRadius: 14, marginTop: 18, overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 14, justifyContent: 'center', paddingLeft: 18 },
  limit: { position: 'absolute', right: 14, fontFamily: font.medium, fontStyle: 'italic' },
});
