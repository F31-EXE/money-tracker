import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GroupedTransactions } from '@/components/TransactionList';
import { Button, Empty, HeaderButton, IconBubble, Progress, SheetScreen, T, Tap } from '@/components/ui';
import { formatMoney, plural } from '@/lib/format';
import { budgetColor, monthTotals } from '@/lib/stats';
import { useStore } from '@/store';
import { useTheme } from '@/theme';

export default function CategoryDetail() {
  const { c } = useTheme();
  // Opened from Analytics: `from` limits the list to the chosen period.
  const { id, from, range } = useLocalSearchParams<{ id: string; from?: string; range?: string }>();
  const category = useStore((s) => s.categories.find((x) => x.id === id));
  const all = useStore((s) => s.transactions);
  const currency = useStore((s) => s.settings.currency);
  const catItems = useMemo(() => all.filter((t) => t.categoryId === id), [all, id]);
  const items = useMemo(() => (from ? catItems.filter((t) => t.date >= from) : catItems), [catItems, from]);
  const [limit, setLimit] = useState(120);
  const periodTotal = items.reduce((s, t) => s + t.amount, 0);
  const month = monthTotals(catItems, new Date());
  const total = catItems.reduce((s, t) => s + t.amount, 0);

  if (!category) {
    return (
      <SheetScreen back title="Категория" bottomSpace={40}>
        <Empty icon="trash-outline" title="Категория удалена" text="Её операции перенесены в «Другое»." />
      </SheetScreen>
    );
  }
  const monthValue = category.type === 'income' ? month.income : month.expense;

  return (
    <SheetScreen
      back
      title={category.name}
      bottomSpace={40}
      right={
        <HeaderButton
          icon="create-outline"
          label="Изменить категорию"
          onPress={() => router.push({ pathname: '/category/manage', params: { type: category.type, edit: category.id } })}
        />
      }
      header={
        <>
        <View style={styles.header}>
          <IconBubble icon={category.icon} color={category.color} size={64} />
          <View style={{ flex: 1 }}>
            <T v="caption" color={c.headerText}>
              {from ? (range ? range[0].toUpperCase() + range.slice(1) : 'За период') : 'В этом месяце'}
            </T>
            <T v="display" color="#FFFFFF" style={{ fontSize: 26 }} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(from ? periodTotal : monthValue, currency)}
            </T>
            <T v="sub" color={c.headerText}>
              {from
                ? `${items.length} ${plural(items.length, ['операция', 'операции', 'операций'])}`
                : `Всего ${formatMoney(total, currency)} · ${items.length} ${plural(items.length, ['операция', 'операции', 'операций'])}`}
            </T>
          </View>
        </View>
        {category.type === 'expense' ? (
          <Tap onPress={() => router.push('/budgets')} style={{ marginTop: 18, gap: 8 }}>
            {category.budget ? (
              <>
                <Progress value={monthValue / category.budget} color={budgetColor(monthValue / category.budget, c)} track={c.trackFill} height={10} />
                <T v="caption" color={c.headerText}>
                  {monthValue <= category.budget
                    ? `Лимит ${formatMoney(category.budget, currency)} · осталось ${formatMoney(category.budget - monthValue, currency)}`
                    : `Лимит ${formatMoney(category.budget, currency)} превышен на ${formatMoney(monthValue - category.budget, currency)}`}
                </T>
              </>
            ) : (
              <T v="caption" color={c.headerText}>
                + Задать лимит на месяц
              </T>
            )}
          </Tap>
        ) : null}
        </>
      }
    >
      {from ? (
        <Tap onPress={() => router.setParams({ from: '', range: '' })} containerStyle={{ alignSelf: 'center', marginBottom: 14 }}>
          <T v="label" color={c.income}>
            Показать за всё время
          </T>
        </Tap>
      ) : null}
      {catItems.length > 1 ? (
        <Button
          title={category.id.startsWith('other') ? 'Разобрать по категориям' : 'Разобрать по описаниям'}
          icon="funnel-outline"
          kind={category.id.startsWith('other') ? 'primary' : 'ghost'}
          style={{ marginBottom: 18 }}
          onPress={() => router.push({ pathname: '/category/sort', params: { id: category.id } })}
        />
      ) : null}
      {items.length ? (
        <>
          <GroupedTransactions items={items.slice(0, limit)} by="month" />
          {items.length > limit ? (
            <Button title={`Показать ещё ${Math.min(120, items.length - limit)}`} kind="ghost" style={{ marginTop: 16 }} onPress={() => setLimit((n) => n + 120)} />
          ) : null}
        </>
      ) : (
        <Empty icon={category.icon} title="Пока пусто" text="В этой категории ещё нет операций." />
      )}
      <Button
        title={category.type === 'income' ? 'Добавить доход' : 'Добавить расход'}
        icon="add"
        style={{ marginTop: 24, alignSelf: 'center', minWidth: 200 }}
        onPress={() => router.push({ pathname: '/transaction/new', params: { categoryId: category.id, type: category.type } })}
      />
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 24 },
});
