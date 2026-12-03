import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatMoney } from '@/lib/format';
import { accountBalance } from '@/lib/stats';
import { useStore, type Transfer } from '@/store';
import { useTheme } from '@/theme';
import { AccountChips, DateField, HeaderAmount, Input, amountToInput, parseAmount } from './forms';
import { confirm } from './TransactionEditor';
import { Button, HeaderButton, Segmented, SheetScreen, T, Tap, goBack, haptic } from './ui';

/** Move money between own accounts — balances change, income/expense stats don't. */
export function TransferEditor({ existing }: { existing?: Transfer }) {
  const { c } = useTheme();
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);
  const transfers = useStore((s) => s.transfers);
  const currency = useStore((s) => s.settings.currency);
  const save = useStore((s) => s.saveTransfer);
  const remove = useStore((s) => s.deleteTransfer);

  const [amount, setAmount] = useState(amountToInput(existing?.amount));
  const [fromId, setFromId] = useState<string | undefined>(existing?.fromId ?? accounts[0]?.id);
  const [toId, setToId] = useState(existing?.toId ?? accounts.find((a) => a.id !== accounts[0]?.id)?.id);
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(() => (existing ? new Date(existing.date) : new Date()));

  const value = parseAmount(amount);
  const valid = value > 0 && !!fromId && !!toId && fromId !== toId;
  const balanceOf = (id?: string) => {
    const a = accounts.find((x) => x.id === id);
    // Exclude the transfer being edited so the hint shows the balance before it.
    return a ? accountBalance(a, transactions, transfers.filter((t) => t.id !== existing?.id)) : 0;
  };

  const onSave = () => {
    if (!valid) return;
    save({ id: existing?.id, fromId: fromId!, toId: toId!, amount: Math.round(value * 100) / 100, note: note.trim(), date: date.toISOString() });
    haptic('medium');
    goBack();
  };

  const swap = () => {
    haptic('select');
    setFromId(toId);
    setToId(fromId);
  };

  if (accounts.length < 2) {
    return (
      <SheetScreen back title="Перевод" bottomSpace={40}>
        <View style={{ alignItems: 'center', gap: 14, paddingVertical: 30 }}>
          <T v="h3" style={{ textAlign: 'center' }}>
            Нужно хотя бы два счёта
          </T>
          <T muted style={{ textAlign: 'center' }}>
            Добавьте, например, «Наличные» и «Карта», чтобы переводить деньги между ними.
          </T>
          <Button title="Добавить счёт" icon="add" onPress={() => router.replace('/accounts')} />
        </View>
      </SheetScreen>
    );
  }

  return (
    <SheetScreen
      back
      title={existing ? 'Перевод' : 'Новый перевод'}
      bottomSpace={40}
      right={
        existing ? (
          <HeaderButton
            icon="trash-outline"
            label="Удалить"
            onPress={() =>
              confirm('Удалить перевод?', 'Балансы счетов пересчитаются.', () => {
                remove(existing.id);
                goBack();
              })
            }
          />
        ) : undefined
      }
      header={
        <View style={{ marginTop: 22 }}>
          {!existing ? (
            <Segmented
              value="transfer"
              onChange={(k) => k !== 'transfer' && router.replace({ pathname: '/transaction/new', params: { type: k } })}
              options={[
                { key: 'expense', label: 'Расход' },
                { key: 'income', label: 'Доход' },
                { key: 'transfer', label: 'Перевод' },
              ]}
              style={{ backgroundColor: c.bg }}
            />
          ) : null}
          <HeaderAmount value={amount} onChange={setAmount} autoFocus={!existing} />
        </View>
      }
    >
      <View style={{ gap: 18 }}>
        <View style={{ gap: 8 }}>
          <View style={styles.labelRow}>
            <T v="h3">Откуда</T>
            <T v="caption" muted>
              {formatMoney(balanceOf(fromId), currency)}
            </T>
          </View>
          <AccountChips
            value={fromId}
            onChange={(id) => {
              if (id === toId) setToId(fromId);
              setFromId(id);
            }}
          />
        </View>

        <Tap onPress={swap} style={[styles.swap, { backgroundColor: c.surface }]} containerStyle={{ alignSelf: 'center' }}>
          <Ionicons name="swap-vertical" size={20} color={c.income} />
        </Tap>

        <View style={{ gap: 8 }}>
          <View style={styles.labelRow}>
            <T v="h3">Куда</T>
            <T v="caption" muted>
              {formatMoney(balanceOf(toId), currency)}
            </T>
          </View>
          <AccountChips
            value={toId}
            onChange={(id) => {
              if (id === fromId) setFromId(toId);
              setToId(id);
            }}
          />
        </View>

        <DateField value={date} onChange={setDate} />
        <Input label="Комментарий" value={note} onChange={setNote} placeholder="Например: снял наличные" />

        <T v="caption" muted style={{ textAlign: 'center' }}>
          Перевод меняет остатки счетов, но не считается доходом или расходом.
        </T>
        <Button title="Сохранить" onPress={onSave} disabled={!valid} style={{ alignSelf: 'center', minWidth: 180 }} />
      </View>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginHorizontal: 6 },
  swap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginVertical: -6 },
});
