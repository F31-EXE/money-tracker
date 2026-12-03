import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ring } from '@/components/charts';
import { Input, parseAmount } from '@/components/forms';
import { Button, Card, HeaderButton, SheetScreen, T, haptic } from '@/components/ui';
import { dayTitle } from '@/lib/dates';
import { formatMoney, plural } from '@/lib/format';
import { useStore } from '@/store';
import { font, useTheme } from '@/theme';

function monthsLeft(deadline: Date) {
  const now = new Date();
  return Math.max(0, (deadline.getFullYear() - now.getFullYear()) * 12 + deadline.getMonth() - now.getMonth());
}

export default function GoalDetail() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const goal = useStore((s) => s.goals.find((g) => g.id === id));
  const currency = useStore((s) => s.settings.currency);
  const homeGoalId = useStore((s) => s.settings.homeGoalId);
  const goals = useStore((s) => s.goals);
  const contribute = useStore((s) => s.contributeGoal);
  const updateSettings = useStore((s) => s.updateSettings);
  const [amount, setAmount] = useState('');

  if (!goal) return null;
  const p = goal.target ? goal.saved / goal.target : 0;
  const left = Math.max(0, goal.target - goal.saved);
  const deadline = goal.deadline ? new Date(goal.deadline) : null;
  const months = deadline ? monthsLeft(deadline) : 0;
  const isHome = (goals.find((g) => g.id === homeGoalId) ?? goals[0])?.id === goal.id;
  const value = parseAmount(amount);

  const apply = (sign: 1 | -1) => {
    if (!value) return;
    contribute(goal.id, sign * value);
    setAmount('');
    haptic('medium');
  };

  return (
    <SheetScreen
      back
      title={goal.name}
      bottomSpace={40}
      right={<HeaderButton icon="create-outline" label="Изменить" onPress={() => router.push({ pathname: '/goals/edit', params: { id: goal.id } })} />}
      header={
        <View style={styles.hero}>
          <Ring value={p} size={150} stroke={9} color={c.spark} track={c.trackFill}>
            <T v="display" color={c.headerText} style={{ fontSize: 32 }}>
              {Math.round(p * 100)}%
            </T>
            <T v="caption" color={c.headerMuted}>
              {p >= 1 ? 'Цель достигнута!' : 'накоплено'}
            </T>
          </Ring>
          <T v="h2" color={c.headerText} style={{ marginTop: 14 }}>
            {formatMoney(goal.saved, currency)}
          </T>
          <T v="caption" color={c.headerMuted}>
            из {formatMoney(goal.target, currency)}
          </T>
        </View>
      }
    >
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Card style={styles.stat}>
            <T v="caption" muted>
              Осталось
            </T>
            <T v="h3" style={{ fontFamily: font.semibold }}>
              {formatMoney(left, currency)}
            </T>
          </Card>
          <Card style={styles.stat}>
            <T v="caption" muted>
              {deadline ? `К ${dayTitle(deadline).toLowerCase()}` : 'Срок'}
            </T>
            <T v="h3" style={{ fontFamily: font.semibold }}>
              {!deadline
                ? 'Без срока'
                : left === 0
                  ? 'Готово'
                  : months > 0
                    ? `${formatMoney(Math.ceil(left / months), currency)}/мес`
                    : 'Срок вышел'}
            </T>
            {deadline && months > 0 && left > 0 ? (
              <T v="caption" muted>
                ещё {months} {plural(months, ['месяц', 'месяца', 'месяцев'])}
              </T>
            ) : null}
          </Card>
        </View>

        <View style={{ gap: 10 }}>
          <Input label="Сумма" value={amount} onChange={setAmount} numeric placeholder="0" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Снять" kind="ghost" icon="remove" style={{ flex: 1 }} disabled={!value} onPress={() => apply(-1)} />
            <Button title="Пополнить" icon="add" style={{ flex: 1 }} disabled={!value} onPress={() => apply(1)} />
          </View>
        </View>

        {!isHome ? (
          <Button title="Показывать на главной" kind="ghost" icon="home-outline" onPress={() => updateSettings({ homeGoalId: goal.id })} />
        ) : (
          <T v="caption" muted style={{ textAlign: 'center' }}>
            Эта цель показывается в кольце на главной.
          </T>
        )}
      </View>
    </SheetScreen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 20 },
  stat: { flex: 1, padding: 16, gap: 4 },
});
