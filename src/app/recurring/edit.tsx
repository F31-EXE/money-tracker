import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { AccountChips, Chips, DateField, HeaderAmount, Input, Toggle, amountToInput, parseAmount } from '@/components/forms';
import { confirm } from '@/components/TransactionEditor';
import { Button, HeaderButton, Segmented, SheetScreen, T, goBack, haptic } from '@/components/ui';
import { startOfDay } from '@/lib/dates';
import { ensureReminderPermission, remindersSupported } from '@/lib/reminders';
import { useStore, type Frequency, type TxType } from '@/store';
import { useTheme } from '@/theme';

const remindOptions = [
  { key: '-1', label: 'Не напоминать' },
  { key: '0', label: 'В день списания' },
  { key: '1', label: 'За день' },
  { key: '3', label: 'За 3 дня' },
];

export default function RecurringEdit() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useStore((s) => s.recurring.find((r) => r.id === id));
  const categories = useStore((s) => s.categories);
  const accounts = useStore((s) => s.accounts);
  const save = useStore((s) => s.saveRecurring);
  const remove = useStore((s) => s.deleteRecurring);

  const [type, setType] = useState<TxType>(existing?.type ?? 'expense');
  const [amount, setAmount] = useState(amountToInput(existing?.amount));
  const [note, setNote] = useState(existing?.note ?? '');
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? (type === 'expense' ? 'subs' : 'salary'));
  const [accountId, setAccountId] = useState(existing?.accountId ?? accounts[0]?.id);
  const [frequency, setFrequency] = useState<Frequency>(existing?.frequency ?? 'month');
  const [start, setStart] = useState(() => (existing ? new Date(existing.start) : startOfDay(new Date())));
  const [remind, setRemind] = useState(String(existing?.remindDays ?? 1));
  const [active, setActive] = useState(existing?.active ?? true);

  const cats = useMemo(() => categories.filter((x) => x.type === type), [categories, type]);
  const value = parseAmount(amount);
  const valid = value > 0 && cats.some((x) => x.id === categoryId) && !!accountId;
  const past = startOfDay(start) < startOfDay(new Date()) && !existing;

  const onSave = async () => {
    if (!valid) return;
    const remindDays = Number(remind);
    save({
      id: existing?.id,
      type,
      amount: Math.round(value * 100) / 100,
      note: note.trim(),
      categoryId,
      accountId: accountId!,
      frequency,
      start: startOfDay(start).toISOString(),
      remindDays,
      active,
      // Resuming from pause shouldn't backfill the charges that were skipped.
      skipBefore: existing && !existing.active && active ? startOfDay(new Date()).toISOString() : existing?.skipBefore,
    });
    haptic('medium');
    goBack();
    if (remindDays >= 0 && active) await ensureReminderPermission();
  };

  return (
    <SheetScreen
      back
      title={existing ? 'Платёж' : 'Новый платёж'}
      bottomSpace={40}
      right={
        existing ? (
          <HeaderButton
            icon="trash-outline"
            label="Удалить"
            onPress={() =>
              confirm('Удалить платёж?', 'Уже записанные операции останутся в истории.', () => {
                remove(existing.id);
                goBack();
              })
            }
          />
        ) : undefined
      }
      header={
        <View style={{ marginTop: 22 }}>
          <Segmented
            value={type}
            onChange={(t) => {
              setType(t);
              setCategoryId(t === 'expense' ? 'subs' : 'salary');
            }}
            options={[
              { key: 'expense', label: 'Списание' },
              { key: 'income', label: 'Поступление' },
            ]}
            style={{ backgroundColor: c.bg }}
          />
          <HeaderAmount value={amount} onChange={setAmount} sign={type === 'income' ? '+' : '−'} autoFocus={!existing} />
        </View>
      }
    >
      <View style={{ gap: 18 }}>
        <Input label="Название" value={note} onChange={setNote} placeholder="Аренда, связь, Яндекс Плюс…" />

        <View style={{ gap: 8 }}>
          <T v="h3" style={{ marginLeft: 6 }}>
            Категория
          </T>
          <Chips value={categoryId} onChange={setCategoryId} options={cats.map((x) => ({ key: x.id, label: x.name, icon: x.icon, color: x.color }))} />
        </View>

        <View style={{ gap: 8 }}>
          <T v="h3" style={{ marginLeft: 6 }}>
            Повтор
          </T>
          <Chips
            value={frequency}
            onChange={setFrequency}
            options={[
              { key: 'week', label: 'Раз в неделю' },
              { key: 'month', label: 'Раз в месяц' },
              { key: 'year', label: 'Раз в год' },
            ]}
          />
        </View>

        <DateField label="Первое списание" value={start} onChange={setStart} allowFuture />
        {past ? (
          <T v="caption" muted style={{ marginTop: -10, marginLeft: 6 }}>
            Списания с этой даты по сегодня тоже будут записаны.
          </T>
        ) : null}

        <View style={{ gap: 8 }}>
          <T v="h3" style={{ marginLeft: 6 }}>
            Счёт
          </T>
          <AccountChips value={accountId} onChange={setAccountId} />
        </View>

        <View style={{ gap: 8 }}>
          <T v="h3" style={{ marginLeft: 6 }}>
            Напоминание
          </T>
          <Chips value={remind} onChange={setRemind} options={remindOptions} />
          {!remindersSupported ? (
            <T v="caption" muted style={{ marginLeft: 6 }}>
              Уведомления приходят в мобильном приложении.
            </T>
          ) : null}
        </View>

        {existing ? (
          <Toggle title="Активен" text="На паузе платёж не записывается и не напоминает" value={active} onChange={setActive} />
        ) : null}

        <Button title="Сохранить" onPress={onSave} disabled={!valid} style={{ alignSelf: 'center', minWidth: 180, marginTop: 6 }} />
      </View>
    </SheetScreen>
  );
}
