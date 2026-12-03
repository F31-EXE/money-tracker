import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { dayTitle, startOfDay, timeLabel } from '@/lib/dates';
import { currencySymbol } from '@/lib/format';
import { useStore, type Transaction, type TxType } from '@/store';
import { font, useTheme } from '@/theme';
import { Calendar } from './Calendar';
import { Button, Field, HeaderButton, IconBubble, Segmented, SheetScreen, T, Tap, goBack, haptic } from './ui';

function toInput(n: number) {
  return n ? String(n).replace('.', ',') : '';
}

/** Cross-platform confirm: Alert on native, window.confirm on web. */
export function confirm(title: string, message: string, onOk: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Отмена', style: 'cancel' },
    { text: 'Удалить', style: 'destructive', onPress: onOk },
  ]);
}

export function TransactionEditor({ existing }: { existing?: Transaction }) {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ categoryId?: string; type?: TxType }>();
  const categories = useStore((s) => s.categories);
  const accounts = useStore((s) => s.accounts);
  const currency = useStore((s) => s.settings.currency);
  const save = useStore((s) => s.saveTransaction);
  const remove = useStore((s) => s.deleteTransaction);

  const [type, setType] = useState<TxType>(existing?.type ?? (params.type === 'income' ? 'income' : 'expense'));
  const [amount, setAmount] = useState(toInput(existing?.amount ?? 0));
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? params.categoryId ?? '');
  const [accountId, setAccountId] = useState(existing?.accountId ?? accounts[0]?.id);
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(() => (existing ? new Date(existing.date) : new Date()));
  const [open, setOpen] = useState<'date' | 'category' | null>(existing || params.categoryId ? null : 'category');

  const cats = useMemo(() => categories.filter((x) => x.type === type), [categories, type]);
  const selected = cats.find((x) => x.id === categoryId);
  const value = parseFloat(amount.replace(/\s/g, '').replace(',', '.')) || 0;
  const valid = value > 0 && !!selected && !!accountId;

  const onAmount = (v: string) => {
    let s = v.replace('.', ',').replace(/[^\d,]/g, '');
    const [int, ...rest] = s.split(',');
    s = rest.length ? `${int.slice(0, 9)},${rest.join('').slice(0, 2)}` : int.slice(0, 9);
    setAmount(s);
  };

  const onSave = () => {
    if (!valid) return;
    save({
      id: existing?.id,
      type,
      amount: Math.round(value * 100) / 100,
      categoryId: selected!.id,
      accountId,
      note: note.trim(),
      date: date.toISOString(),
    });
    haptic('medium');
    goBack();
  };

  const onDelete = () =>
    existing &&
    confirm('Удалить операцию?', 'Это действие нельзя отменить.', () => {
      remove(existing.id);
      goBack();
    });

  const toggle = (k: 'date' | 'category') => {
    haptic('select');
    setOpen((o) => (o === k ? null : k));
  };

  const isToday = startOfDay(date).getTime() === startOfDay(new Date()).getTime();
  const title = existing ? 'Редактирование' : type === 'income' ? 'Новый доход' : 'Новый расход';

  return (
    <SheetScreen
      back
      title={title}
      bottomSpace={40}
      right={existing ? <HeaderButton icon="trash-outline" label="Удалить" onPress={onDelete} /> : undefined}
      header={
        <View style={{ marginTop: 22, alignItems: 'center' }}>
          <Segmented<TxType | 'transfer'>
            value={type}
            onChange={(t) => {
              if (t === 'transfer') return router.replace('/transfer/new');
              setType(t);
              setCategoryId('');
              setOpen('category');
            }}
            options={[
              { key: 'expense', label: 'Расход' },
              { key: 'income', label: 'Доход' },
              ...(existing ? [] : [{ key: 'transfer' as const, label: 'Перевод' }]),
            ]}
            style={{ alignSelf: 'stretch', backgroundColor: c.bg }}
          />
          <View style={styles.amountRow}>
            <T v="display" color={c.headerText} style={{ fontSize: 34 }}>
              {type === 'income' ? '+' : '−'}
            </T>
            <TextInput
              value={amount}
              onChangeText={onAmount}
              placeholder="0"
              placeholderTextColor={c.headerMuted}
              keyboardType="decimal-pad"
              autoFocus={!existing && Platform.OS === 'web'}
              onSubmitEditing={onSave}
              style={[styles.amountInput, { color: '#FFFFFF', width: Math.max(1, amount.length) * 30 + 16 }]}
            />
            <T v="display" color={c.headerText} style={{ fontSize: 30 }}>
              {currencySymbol(currency)}
            </T>
          </View>
        </View>
      }
    >
      <View style={{ gap: 18 }}>
        <Field label="Дата">
          <Pressable style={styles.fieldPress} onPress={() => toggle('date')}>
            <T v="body" style={{ flex: 1 }}>
              {dayTitle(date)} · {timeLabel(date)}
            </T>
            {!isToday ? (
              <Pressable onPress={() => setDate(new Date())} hitSlop={8} style={{ marginRight: 10 }}>
                <T v="caption" color={c.income}>
                  Сегодня
                </T>
              </Pressable>
            ) : null}
            <View style={[styles.fieldIcon, { backgroundColor: c.accent }]}>
              <Ionicons name="calendar-outline" size={16} color="#093030" />
            </View>
          </Pressable>
        </Field>
        {open === 'date' ? (
          <Calendar
            value={date}
            onChange={(d) => {
              setDate(d);
              setOpen(null);
            }}
          />
        ) : null}

        <Field label="Категория">
          <Pressable style={styles.fieldPress} onPress={() => toggle('category')}>
            {selected ? (
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <IconBubble icon={selected.icon} color={selected.color} size={28} />
                <T v="body">{selected.name}</T>
              </View>
            ) : (
              <T v="body" faint style={{ flex: 1 }}>
                Выберите категорию
              </T>
            )}
            <Ionicons name={open === 'category' ? 'chevron-up' : 'chevron-down'} size={18} color={c.income} />
          </Pressable>
        </Field>
        {open === 'category' ? (
          <View style={styles.cats}>
            {cats.map((cat) => {
              const active = cat.id === selected?.id;
              return (
                <Tap
                  key={cat.id}
                  onPress={() => {
                    setCategoryId(cat.id);
                    setOpen(null);
                  }}
                  containerStyle={styles.catBox}
                  style={[styles.cat, active && { backgroundColor: c.surface }]}
                >
                  <IconBubble icon={cat.icon} color={cat.color} size={50} />
                  <T v="caption" numberOfLines={1}>
                    {cat.name}
                  </T>
                </Tap>
              );
            })}
            <Tap
              onPress={() => router.push({ pathname: '/category/manage', params: { type } })}
              containerStyle={styles.catBox}
              style={styles.cat}
            >
              <IconBubble icon="add" color={c.blueLight} size={50} />
              <T v="caption">Своя</T>
            </Tap>
          </View>
        ) : null}

        <Field label="Счёт" style={{ gap: 8 }}>
          <View style={styles.accounts}>
            {accounts.map((a) => {
              const active = a.id === accountId;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => {
                    haptic('select');
                    setAccountId(a.id);
                  }}
                  style={[styles.account, active && { backgroundColor: c.accent }]}
                >
                  <Ionicons name={a.icon as any} size={16} color={active ? '#093030' : a.color} />
                  <T v="label" color={active ? '#093030' : c.text}>
                    {a.name}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </Field>

        <View style={{ gap: 8 }}>
          <T v="h3" style={{ marginLeft: 6 }}>
            Заметка
          </T>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Например: ужин с друзьями"
            placeholderTextColor={c.income}
            multiline
            maxLength={120}
            style={[styles.note, { backgroundColor: c.surface, color: c.text }]}
          />
        </View>

        <Button title="Сохранить" onPress={onSave} disabled={!valid} style={{ alignSelf: 'center', minWidth: 180, marginTop: 6 }} />
      </View>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 18 },
  amountInput: {
    fontFamily: font.semibold,
    fontSize: 44,
    maxWidth: 280,
    textAlign: 'center',
    padding: 0,
    outlineStyle: 'none',
  } as any,
  fieldPress: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  fieldIcon: { width: 28, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  cats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: -6 },
  catBox: { width: '25%' },
  cat: { alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 20 },
  accounts: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 6 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, height: 34, paddingHorizontal: 14 },
  note: {
    minHeight: 110,
    borderRadius: 22,
    padding: 16,
    paddingTop: 14,
    fontFamily: font.medium,
    fontSize: 14,
    textAlignVertical: 'top',
    outlineStyle: 'none',
  } as any,
});
