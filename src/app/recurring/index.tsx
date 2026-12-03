import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Empty, HeaderButton, IconBubble, SheetScreen, T, Tap } from '@/components/ui';
import { dayTitle, sameDay } from '@/lib/dates';
import { formatMoney } from '@/lib/format';
import { frequencyLabel, monthlyCost, nextOccurrence } from '@/lib/recurring';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

function inDays(d: Date) {
  const today = new Date();
  if (sameDay(d, today)) return 'сегодня';
  const n = Math.round((d.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / 86400000);
  return n === 1 ? 'завтра' : `через ${n} дн.`;
}

export default function RecurringList() {
  const { c } = useTheme();
  const recurring = useStore((s) => s.recurring);
  const categories = useStore((s) => s.categories);
  const currency = useStore((s) => s.settings.currency);

  const active = recurring.filter((r) => r.active);
  const perMonth = active.filter((r) => r.type === 'expense').reduce((s, r) => s + monthlyCost(r), 0);
  const items = [...recurring]
    .map((r) => ({ r, next: nextOccurrence(r) }))
    .sort((a, b) => Number(b.r.active) - Number(a.r.active) || a.next.getTime() - b.next.getTime());

  return (
    <SheetScreen
      back
      title="Регулярные платежи"
      bottomSpace={40}
      right={<HeaderButton icon="add" label="Добавить" onPress={() => router.push('/recurring/edit')} />}
      header={
        <View style={styles.summary}>
          <T v="caption" color={c.headerMuted}>
            Обязательные расходы в месяц
          </T>
          <T v="display" color={c.headerText}>
            {formatMoney(perMonth, currency)}
          </T>
          <T v="caption" color={c.headerMuted}>
            {active.length ? `${active.length} активн. · списываются автоматически` : 'Аренда, связь, подписки'}
          </T>
        </View>
      }
    >
      {items.length ? (
        <View style={{ gap: 10 }}>
          {items.map(({ r, next }) => {
            const cat = categories.find((x) => x.id === r.categoryId);
            return (
              <Tap
                key={r.id}
                scale={0.98}
                onPress={() => router.push({ pathname: '/recurring/edit', params: { id: r.id } })}
                style={[styles.row, { backgroundColor: c.surface, opacity: r.active ? 1 : 0.55 }]}
              >
                <IconBubble icon={cat?.icon ?? 'repeat'} color={cat?.color ?? c.blue} size={48} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="h3" numberOfLines={1}>
                    {r.note || cat?.name || 'Платёж'}
                  </T>
                  <T v="caption" muted numberOfLines={1}>
                    {r.active ? `${dayTitle(next)} · ${inDays(next)}` : 'на паузе'} · {frequencyLabel[r.frequency]}
                  </T>
                </View>
                <T v="h3" color={r.type === 'income' ? c.income : c.expense}>
                  {r.type === 'income' ? '+' : '−'}
                  {formatMoney(r.amount, currency)}
                </T>
              </Tap>
            );
          })}
        </View>
      ) : (
        <Empty icon="repeat" title="Пока пусто" text="Добавьте аренду, связь или подписки — они будут записываться сами, а мы напомним перед списанием.">
          <Button title="Добавить платёж" icon="add" onPress={() => router.push('/recurring/edit')} style={{ marginTop: 8 }} />
        </Empty>
      )}
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  summary: { alignItems: 'center', gap: 4, marginTop: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22 },
});
